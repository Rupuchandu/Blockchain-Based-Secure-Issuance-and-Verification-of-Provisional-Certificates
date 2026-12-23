/**
 * Pure browser CSV & XLSX parser for bulk importing Issuers and Holders.
 * Supports:
 *  - .csv (UTF-8 BOM, quoted fields, escaped quotes, CRLF/LF)
 *  - .xlsx (Office Open XML ZIP via native DecompressionStream + DOMParser)
 */

function normalizeHeader(header) {
  return String(header || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

const HEADER_MAP = {
  fullname: 'fullName',
  name: 'fullName',
  studentname: 'fullName',
  issuername: 'fullName',
  email: 'email',
  emailaddress: 'email',
  role: 'roleName',
  rolename: 'roleName',
  usertype: 'roleName',
  did: 'did',
  rollnumber: 'rollNumber',
  rollno: 'rollNumber',
  hallticketnumber: 'rollNumber',
  hallticketno: 'rollNumber',
  registrationnumber: 'registrationNumber',
  regnumber: 'registrationNumber',
  regno: 'registrationNumber',
  degree: 'degree',
  branch: 'branch',
  department: 'branch',
  academicyear: 'academicYear',
  graduationyear: 'graduationYear',
  cgpa: 'cgpa',
  fathername: 'fatherName',
  fathersname: 'fatherName',
  mothername: 'motherName',
  mothersname: 'motherName',
  gender: 'gender',
  aadhaarnumber: 'aadhaarNumber',
  aadhaar: 'aadhaarNumber',
  mediumofinstruction: 'mediumOfInstruction',
  exammonth: 'examMonth',
  examyear: 'examYear',
  classdivision: 'classDivision',
};

function parseCsvMatrix(text) {
  const clean = text.replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    const next = clean[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell.trim());
      rows.push(row);
      row = [];
      cell = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell.trim());
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    rows.push(row);
  }

  return rows.filter((r) => r.some((c) => c !== ''));
}

async function inflateRaw(compressedBytes) {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('This browser does not support native XLSX decompression. Please upload a CSV file.');
  }
  const ds = new DecompressionStream('deflate-raw');
  const stream = new Blob([compressedBytes]).stream().pipeThrough(ds);
  const buffer = await new Response(stream).arrayBuffer();
  return new TextDecoder('utf-8').decode(buffer);
}

function readZipEntries(buffer) {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const decoder = new TextDecoder('utf-8');
  const entries = new Map();

  // Locate End of Central Directory (0x06054b50)
  let eocdOffset = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i -= 1) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) {
    throw new Error('Invalid XLSX archive (missing ZIP directory).');
  }

  const cdOffset = view.getUint32(eocdOffset + 16, true);
  const totalEntries = view.getUint16(eocdOffset + 10, true);
  let ptr = cdOffset;

  for (let idx = 0; idx < totalEntries; idx += 1) {
    if (view.getUint32(ptr, true) !== 0x02014b50) break;
    const compressionMethod = view.getUint16(ptr + 10, true);
    const compressedSize = view.getUint32(ptr + 20, true);
    const fileNameLen = view.getUint16(ptr + 28, true);
    const extraLen = view.getUint16(ptr + 30, true);
    const commentLen = view.getUint16(ptr + 32, true);
    const localHeaderOffset = view.getUint32(ptr + 42, true);

    const fileName = decoder.decode(bytes.subarray(ptr + 46, ptr + 46 + fileNameLen));
    ptr += 46 + fileNameLen + extraLen + commentLen;

    const lfhNameLen = view.getUint16(localHeaderOffset + 26, true);
    const lfhExtraLen = view.getUint16(localHeaderOffset + 28, true);
    const dataStart = localHeaderOffset + 30 + lfhNameLen + lfhExtraLen;
    const compressedData = bytes.subarray(dataStart, dataStart + compressedSize);

    entries.set(fileName, { compressionMethod, compressedData });
  }

  return entries;
}

async function readZipText(entries, name) {
  const entry = entries.get(name);
  if (!entry) return null;
  if (entry.compressionMethod === 0) {
    return new TextDecoder('utf-8').decode(entry.compressedData);
  }
  if (entry.compressionMethod === 8) {
    return inflateRaw(entry.compressedData);
  }
  throw new Error(`Unsupported compression method (${entry.compressionMethod}) in XLSX.`);
}

function colRefToIndex(ref) {
  const match = /^([A-Z]+)/i.exec(ref || '');
  if (!match) return 0;
  const letters = match[1].toUpperCase();
  let col = 0;
  for (let i = 0; i < letters.length; i += 1) {
    col = col * 26 + (letters.charCodeAt(i) - 64);
  }
  return col - 1;
}

async function parseXlsxMatrix(buffer) {
  const entries = readZipEntries(buffer);
  const parser = new DOMParser();

  const sharedStrings = [];
  const ssXml = await readZipText(entries, 'xl/sharedStrings.xml');
  if (ssXml) {
    const doc = parser.parseFromString(ssXml, 'application/xml');
    const siList = doc.getElementsByTagName('si');
    for (let i = 0; i < siList.length; i += 1) {
      const tNodes = siList[i].getElementsByTagName('t');
      let text = '';
      for (let j = 0; j < tNodes.length; j += 1) {
        text += tNodes[j].textContent || '';
      }
      sharedStrings.push(text.trim());
    }
  }

  const sheetXml =
    (await readZipText(entries, 'xl/worksheets/sheet1.xml')) ||
    Array.from(entries.keys()).find((k) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(k));

  const resolvedSheetXml =
    typeof sheetXml === 'string' && sheetXml.startsWith('xl/')
      ? await readZipText(entries, sheetXml)
      : sheetXml;

  if (!resolvedSheetXml) {
    throw new Error('Could not locate worksheet data in the uploaded Excel file.');
  }

  const sheetDoc = parser.parseFromString(resolvedSheetXml, 'application/xml');
  const rowNodes = sheetDoc.getElementsByTagName('row');
  const matrix = [];

  for (let r = 0; r < rowNodes.length; r += 1) {
    const cells = rowNodes[r].getElementsByTagName('c');
    const rowArr = [];
    for (let c = 0; c < cells.length; c += 1) {
      const cellEl = cells[c];
      const ref = cellEl.getAttribute('r');
      const colIdx = ref ? colRefToIndex(ref) : c;
      const type = cellEl.getAttribute('t');

      let value = '';
      if (type === 'inlineStr') {
        const isNode = cellEl.getElementsByTagName('t')[0];
        value = isNode?.textContent || '';
      } else {
        const vNode = cellEl.getElementsByTagName('v')[0];
        const raw = vNode?.textContent ?? '';
        if (type === 's') {
          value = sharedStrings[Number(raw)] ?? '';
        } else {
          value = raw;
        }
      }

      while (rowArr.length <= colIdx) rowArr.push('');
      rowArr[colIdx] = String(value).trim();
    }
    if (rowArr.some((v) => v !== '')) {
      matrix.push(rowArr);
    }
  }

  return matrix;
}

export const MAX_BULK_IMPORT_ROWS = 1000;

export function validateUserPayload(payload, expectedRole = null) {
  const errors = [];
  const fullName = String(payload.fullName || '').trim();
  const email = String(payload.email || '').trim();
  const did = payload.did ? String(payload.did).trim() : '';
  const roleName = String(payload.roleName || expectedRole || '').toUpperCase();

  if (fullName.length < 2) errors.push('Full Name (min 2 chars)');
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.push('Valid Email');
  if (did && did.length < 8) errors.push('DID must be >= 8 chars or empty');
  if (expectedRole && roleName !== expectedRole) {
    errors.push(`Role must be ${expectedRole}`);
  } else if (!['ISSUER', 'HOLDER'].includes(roleName)) {
    errors.push('Role must be ISSUER or HOLDER');
  }

  let normalizedProfile = null;
  if (roleName === 'HOLDER') {
    const sp = payload.studentProfile || {};
    const rollNumber = String(sp.rollNumber || '').trim();
    const registrationNumber = String(sp.registrationNumber || '').trim();
    const degree = String(sp.degree || '').trim();
    const branch = String(sp.branch || '').trim();
    const academicYear = String(sp.academicYear || '').trim();
    const gradRaw = String(sp.graduationYear ?? '').trim();
    const gradYear = Number(gradRaw);
    const cgpaRaw = String(sp.cgpa ?? '').trim();
    const cgpaNum = Number(cgpaRaw);
    const aadhaarDigits = String(sp.aadhaarNumber || '').replace(/\s+/g, '').trim();
    const examYearRaw = sp.examYear !== null && sp.examYear !== undefined ? String(sp.examYear).trim() : '';
    const examYearNum = examYearRaw ? Number(examYearRaw) : null;

    if (rollNumber.length < 2 || rollNumber.length > 64) errors.push('Roll Number (2-64 chars)');
    if (registrationNumber.length < 2 || registrationNumber.length > 64) errors.push('Registration Number (2-64 chars)');
    if (degree.length < 2 || degree.length > 128) errors.push('Degree (2-128 chars)');
    if (branch.length < 2 || branch.length > 128) errors.push('Branch (2-128 chars)');
    if (academicYear.length < 4 || academicYear.length > 32) errors.push('Academic Year (4-32 chars)');
    if (!gradRaw || Number.isNaN(gradYear) || !Number.isInteger(gradYear) || gradYear < 1950 || gradYear > 2100) {
      errors.push('Graduation Year (1950-2100)');
    }
    if (!cgpaRaw || Number.isNaN(cgpaNum) || cgpaNum < 0 || cgpaNum > 10) {
      errors.push('CGPA (0-10)');
    }
    if (aadhaarDigits && !/^\d{12}$/.test(aadhaarDigits)) {
      errors.push('Aadhaar (12 digits or empty)');
    }
    if (examYearRaw && (Number.isNaN(examYearNum) || !Number.isInteger(examYearNum) || examYearNum < 1950 || examYearNum > 2100)) {
      errors.push('Exam Year (1950-2100)');
    }

    normalizedProfile = {
      rollNumber,
      registrationNumber,
      degree,
      branch,
      academicYear,
      graduationYear: !Number.isNaN(gradYear) && gradRaw ? gradYear : '',
      cgpa: !Number.isNaN(cgpaNum) && cgpaRaw !== '' ? Number(cgpaNum.toFixed(2)) : '',
      fatherName: String(sp.fatherName || '').trim().slice(0, 255),
      motherName: String(sp.motherName || '').trim().slice(0, 255),
      gender: ['MALE', 'FEMALE', 'OTHER', 'UNSPECIFIED'].includes(String(sp.gender || '').toUpperCase())
        ? String(sp.gender).toUpperCase()
        : 'UNSPECIFIED',
      aadhaarNumber: aadhaarDigits,
      mediumOfInstruction: (String(sp.mediumOfInstruction || 'English').trim() || 'English').slice(0, 64),
      examMonth: String(sp.examMonth || '').trim().slice(0, 32),
      examYear: examYearNum,
      classDivision: String(sp.classDivision || '').trim().slice(0, 64),
    };
  }

  return {
    valid: errors.length === 0,
    errors,
    payload: {
      fullName,
      email,
      did: did || null,
      roleName,
      studentProfile: roleName === 'HOLDER' ? normalizedProfile : null,
    },
  };
}

function matrixToUserRows(matrix, expectedRole = null) {
  if (!matrix || matrix.length < 2) {
    throw new Error('File must contain a header row and at least one data row.');
  }
  if (matrix.length - 1 > MAX_BULK_IMPORT_ROWS) {
    throw new Error(`Maximum ${MAX_BULK_IMPORT_ROWS} rows can be imported at a time (found ${matrix.length - 1}).`);
  }

  const rawHeaders = matrix[0];
  const mappedHeaders = rawHeaders.map((h) => HEADER_MAP[normalizeHeader(h)] || null);

  if (!mappedHeaders.includes('fullName') || !mappedHeaders.includes('email')) {
    throw new Error('Missing required columns: Full Name and Email.');
  }
  if (!expectedRole && !mappedHeaders.includes('roleName')) {
    throw new Error('Missing required column: Role (ISSUER or HOLDER).');
  }

  const seenEmails = new Set();
  const seenDids = new Set();
  const seenRolls = new Set();
  const seenRegs = new Set();
  const parsedRows = [];
  for (let i = 1; i < matrix.length; i += 1) {
    const row = matrix[i];
    const obj = {};
    mappedHeaders.forEach((key, colIdx) => {
      if (key) {
        obj[key] = String(row[colIdx] ?? '').trim();
      }
    });

    const rawRole = String(obj.roleName || '').toUpperCase();
    const roleName = rawRole || expectedRole || '';
    const check = validateUserPayload(
      {
        fullName: obj.fullName || '',
        email: obj.email || '',
        did: obj.did || null,
        roleName,
        studentProfile:
          roleName === 'HOLDER'
            ? {
                rollNumber: obj.rollNumber || '',
                registrationNumber: obj.registrationNumber || '',
                degree: obj.degree || '',
                branch: obj.branch || '',
                academicYear: obj.academicYear || '',
                graduationYear: obj.graduationYear || '',
                cgpa: obj.cgpa ?? '',
                fatherName: obj.fatherName || '',
                motherName: obj.motherName || '',
                gender: obj.gender || 'UNSPECIFIED',
                aadhaarNumber: obj.aadhaarNumber || '',
                mediumOfInstruction: obj.mediumOfInstruction || 'English',
                examMonth: obj.examMonth || '',
                examYear: obj.examYear || null,
                classDivision: obj.classDivision || '',
              }
            : null,
      },
      expectedRole
    );

    const lowerEmail = (check.payload.email || '').toLowerCase();
    if (lowerEmail) {
      if (seenEmails.has(lowerEmail)) {
        check.valid = false;
        check.errors.push('Duplicate email in file');
      } else {
        seenEmails.add(lowerEmail);
      }
    }

    const didVal = (check.payload.did || '').trim();
    if (didVal) {
      if (seenDids.has(didVal)) {
        check.valid = false;
        check.errors.push('Duplicate DID in file');
      } else {
        seenDids.add(didVal);
      }
    }

    if (check.payload.roleName === 'HOLDER' && check.payload.studentProfile) {
      const roll = (check.payload.studentProfile.rollNumber || '').trim().toUpperCase();
      const reg = (check.payload.studentProfile.registrationNumber || '').trim().toUpperCase();
      if (roll) {
        if (seenRolls.has(roll)) {
          check.valid = false;
          check.errors.push('Duplicate Roll Number in file');
        } else {
          seenRolls.add(roll);
        }
      }
      if (reg) {
        if (seenRegs.has(reg)) {
          check.valid = false;
          check.errors.push('Duplicate Registration Number in file');
        } else {
          seenRegs.add(reg);
        }
      }
    }

    parsedRows.push({
      rowNumber: i + 1,
      valid: check.valid,
      errors: check.errors,
      payload: check.payload,
    });
  }

  return parsedRows;
}

export async function parseUsersSpreadsheet(file, expectedRole = null) {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.csv')) {
    const text = await file.text();
    return matrixToUserRows(parseCsvMatrix(text), expectedRole);
  }
  if (lower.endsWith('.xlsx')) {
    const buffer = await file.arrayBuffer();
    const matrix = await parseXlsxMatrix(buffer);
    return matrixToUserRows(matrix, expectedRole);
  }
  if (lower.endsWith('.xls')) {
    throw new Error('Legacy binary .xls format is not supported in-browser. Please save the Excel workbook as .xlsx or .csv.');
  }
  throw new Error('Unsupported file type. Please select a .xlsx or .csv file.');
}

export const SAMPLE_ISSUERS_CSV = [
  'Full Name,Email,DID',
  'Dr. Sample Issuer,issuer.bulk@nec.edu,',
].join('\n');

export const SAMPLE_HOLDERS_CSV = [
  'Full Name,Email,Roll Number,Registration Number,Degree,Branch,Academic Year,Graduation Year,CGPA,DID',
  'Sample Student One,student1.bulk@nec.edu,21471A0591,REG2021091,Bachelor of Technology,Computer Science & Engineering,2021-2025,2025,8.75,',
].join('\n');

export const SAMPLE_USERS_CSV = [
  'Full Name,Email,Role,DID,Roll Number,Registration Number,Degree,Branch,Academic Year,Graduation Year,CGPA',
  'Dr. Sample Issuer,issuer.bulk@nec.edu,ISSUER,,,,,,,,',
  'Sample Student One,student1.bulk@nec.edu,HOLDER,,21471A0591,REG2021091,Bachelor of Technology,Computer Science & Engineering,2021-2025,2025,8.75',
].join('\n');
