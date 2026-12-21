const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const PDFDocument = require('pdfkit');
const QRCode = require('qrcode');
const { drawCode128Barcode } = require('../../utils/barcode');

const STORAGE_DIR = path.resolve(__dirname, '../../../storage/certificates');

function ensureStorageDir() {
  fs.mkdirSync(STORAGE_DIR, { recursive: true });
}

function resolveSafePdfPath(storageRef) {
  const safeName = path.basename(String(storageRef || ''));
  if (!safeName || !safeName.endsWith('.pdf')) {
    throw new Error('Invalid PDF storage reference.');
  }
  const fullPath = path.resolve(STORAGE_DIR, safeName);
  if (!fullPath.startsWith(STORAGE_DIR + path.sep)) {
    throw new Error('Path traversal rejected.');
  }
  return fullPath;
}

function saveCertificatePdfFile(credentialIdentifier, pdfBuffer) {
  ensureStorageDir();
  const safeId = String(credentialIdentifier || 'certificate').replace(/[^A-Za-z0-9_-]/g, '_');
  const fileName = `${safeId}.pdf`;
  const fullPath = resolveSafePdfPath(fileName);
  fs.writeFileSync(fullPath, pdfBuffer);
  const sha256Hash = crypto.createHash('sha256').update(pdfBuffer).digest('hex');
  return {
    storageReference: fileName,
    pdfSha256Hash: sha256Hash,
    fileSize: pdfBuffer.length,
  };
}

function readCertificatePdfFile(storageRef) {
  if (!storageRef) return null;
  try {
    const fullPath = resolveSafePdfPath(storageRef);
    if (!fs.existsSync(fullPath)) return null;
    return fs.readFileSync(fullPath);
  } catch {
    return null;
  }
}

/**
 * Safely decodes an image reference (base64 data URL or local file inside storage/assets)
 * into a Buffer suitable for PDFKit doc.image(). Returns null if unavailable/invalid.
 */
function resolveImageBuffer(reference) {
  if (!reference || typeof reference !== 'string') return null;
  const trimmed = reference.trim();
  if (!trimmed) return null;

  const dataUrlMatch = trimmed.match(/^data:image\/(png|jpeg|jpg);base64,(.+)$/i);
  if (dataUrlMatch) {
    try {
      const buf = Buffer.from(dataUrlMatch[2], 'base64');
      return buf.length > 0 && buf.length <= 4 * 1024 * 1024 ? buf : null;
    } catch {
      return null;
    }
  }

  return null;
}

function maskAadhaar(rawValue) {
  if (!rawValue) return '';
  const digits = String(rawValue).replace(/\D/g, '');
  if (digits.length === 0) return '';
  if (digits.length >= 4) {
    return `XXXX-XXXX-${digits.slice(-4)}`;
  }
  return 'XXXX-XXXX-XXXX';
}

function formatDateDMY(dateInput) {
  if (!dateInput) return '-';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return String(dateInput);
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const yyyy = d.getUTCFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function getPronouns(gender) {
  const g = String(gender || '').toUpperCase();
  if (g === 'MALE') {
    return { title: 'Mr.', relation: 'Son of Sri.', subjectLower: 'he', subjectCap: 'He' };
  }
  if (g === 'FEMALE') {
    return { title: 'Ms.', relation: 'Daughter of Sri.', subjectLower: 'she', subjectCap: 'She' };
  }
  return { title: 'Mr./Ms.', relation: 'Son/Daughter of Sri.', subjectLower: 'they', subjectCap: 'They' };
}

function drawPlaceholderBox(doc, x, y, w, h, label, circular = false) {
  doc.save();
  doc.strokeColor('#888888').lineWidth(0.7).dash(3, { space: 2 });
  if (circular) {
    doc.circle(x + w / 2, y + h / 2, Math.min(w, h) / 2).stroke();
  } else {
    doc.rect(x, y, w, h).stroke();
  }
  doc.undash();
  doc.fillColor('#666666')
    .font('Helvetica')
    .fontSize(6.5)
    .text(label, x + 4, y + h / 2 - 8, { width: w - 8, align: 'center', lineGap: 1 });
  doc.restore();
}

function drawFormalBorder(doc) {
  const W = doc.page.width;
  const H = doc.page.height;

  // Outer formal grayscale frame closely mirroring PC-Sample.pdf
  doc.save();
  doc.rect(24, 24, W - 48, H - 48).lineWidth(2.2).strokeColor('#1F1F1F').stroke();
  doc.rect(28, 28, W - 56, H - 56).lineWidth(0.6).strokeColor('#4A4A4A').stroke();
  doc.rect(31.5, 31.5, W - 63, H - 63).lineWidth(1.2).strokeColor('#1F1F1F').stroke();

  // Subtle geometric corner accents echoing formal printed certificate borders
  const corners = [
    [24, 24],
    [W - 36, 24],
    [24, H - 36],
    [W - 36, H - 36],
  ];
  doc.fillColor('#1F1F1F');
  for (const [cx, cy] of corners) {
    doc.rect(cx, cy, 12, 12).lineWidth(0.9).strokeColor('#1F1F1F').stroke();
  }
  doc.restore();
}

function drawInstitutionHeader(doc, institution) {
  const W = doc.page.width;
  const headerTop = 44;

  // Left: College Logo
  const logoBuf = resolveImageBuffer(institution.logoReference);
  if (logoBuf) {
    try {
      doc.image(logoBuf, 44, headerTop, { fit: [64, 68], align: 'center', valign: 'center' });
    } catch {
      drawPlaceholderBox(doc, 44, headerTop, 62, 64, 'College Logo\n(Upload Required)');
    }
  } else {
    drawPlaceholderBox(doc, 44, headerTop, 62, 64, 'College Logo\n(Upload Required)');
  }

  // Right: University / Institution Emblem
  const emblemBuf = resolveImageBuffer(institution.emblemReference);
  if (emblemBuf) {
    try {
      doc.image(emblemBuf, W - 108, headerTop, { fit: [64, 68], align: 'center', valign: 'center' });
    } catch {
      drawPlaceholderBox(doc, W - 108, headerTop, 62, 64, 'University Emblem\n(Upload Required)', true);
    }
  } else {
    drawPlaceholderBox(doc, W - 108, headerTop, 62, 64, 'University Emblem\n(Upload Required)', true);
  }

  // Center institutional heading (shrink font slightly for long uppercase names so it stays on one crisp line)
  const textX = 114;
  const textW = W - 228;
  const instTitle = String(institution.name || 'INSTITUTION NAME').toUpperCase();
  const titleFontSize = instTitle.length > 34 ? 12.2 : instTitle.length > 26 ? 13.5 : 15;

  doc.fillColor('#000000')
    .font('Helvetica-Bold')
    .fontSize(titleFontSize)
    .text(instTitle, textX, headerTop + 2, {
      width: textW,
      align: 'center',
      characterSpacing: 0.2,
    });

  let y = doc.y + 1;
  if (institution.autonomousStatus) {
    doc.font('Helvetica-Bold')
      .fontSize(9.5)
      .fillColor('#111111')
      .text(String(institution.autonomousStatus).toUpperCase(), textX, y, {
        width: textW,
        align: 'center',
      });
    y = doc.y + 1;
  }

  if (institution.accreditationInfo) {
    doc.font('Helvetica-Bold')
      .fontSize(6.8)
      .fillColor('#222222')
      .text(institution.accreditationInfo, textX - 4, y, {
        width: textW + 8,
        align: 'center',
      });
    y = doc.y + 2;
  }

  const fullAddress = [
    institution.address,
    institution.pincode && !String(institution.address || '').includes(institution.pincode)
      ? `Pincode:- ${institution.pincode}`
      : '',
  ]
    .filter(Boolean)
    .join(', ');

  if (fullAddress) {
    doc.font('Times-Roman')
      .fontSize(9.2)
      .fillColor('#1A1A1A')
      .text(fullAddress, textX, y, {
        width: textW,
        align: 'center',
        lineGap: 1.5,
      });
  }
}

function drawAcademicNarrative(doc, claims, institution, startY) {
  const left = 52;
  const right = doc.page.width - 52;
  const contentW = right - left;
  const pronouns = getPronouns(claims.gender);
  const verbPassed = pronouns.subjectLower === 'they' ? 'were' : 'was';
  const studentName = String(claims.studentName || '-').toUpperCase();
  const fatherName = String(claims.fatherName || '—').toUpperCase();
  const motherName = String(claims.motherName || '—').toUpperCase();
  const degree = String(claims.degree || 'DEGREE').toUpperCase();
  const branch = String(claims.branch || '').toUpperCase();
  const degreeBranch = branch ? `${degree} (${branch})` : degree;
  const examPeriod = [claims.examMonth, claims.examYear || claims.graduationYear].filter(Boolean).join(' ') || '—';
  const classDivision = claims.classDivision || 'First Class';
  const universityName = institution.affiliatedUniversity || 'Affiliated University';
  const instDisplayName = institution.name || 'this Institution';

  let y = startY;
  const lineH = 27;

  // Row 1: This is to certify that Mr./Ms.   [NAME]
  doc.font('Helvetica').fontSize(11).fillColor('#111111')
    .text(`This is to certify that ${pronouns.title}`, left, y, { continued: false });
  doc.font('Helvetica-Bold').fontSize(11.5).fillColor('#000000')
    .text(studentName, left + 165, y, { width: contentW - 165 });
  y += lineH;

  // Row 2: Son/Daughter of Sri.   [FATHER NAME]
  doc.font('Helvetica').fontSize(11).fillColor('#111111')
    .text(pronouns.relation, left, y);
  doc.font('Helvetica-Bold').fontSize(11.2).fillColor('#000000')
    .text(fatherName, left + 135, y, { width: contentW - 135 });
  y += lineH;

  // Row 3: & Smt.   [MOTHER NAME]   ...   passed the
  doc.font('Helvetica').fontSize(11).fillColor('#111111')
    .text('& Smt.', left, y);
  doc.font('Helvetica-Bold').fontSize(11.2).fillColor('#000000')
    .text(motherName, left + 52, y, { width: contentW - 140 });
  doc.font('Helvetica').fontSize(11).fillColor('#111111')
    .text('passed the', right - 72, y, { width: 72, align: 'right' });
  y += lineH + 4;

  // Row 4: Centered bold [DEGREE (BRANCH)]
  doc.font('Helvetica-Bold').fontSize(11.5).fillColor('#000000')
    .text(degreeBranch, left, y, { width: contentW, align: 'center' });
  y += lineH + 2;

  // Row 5: Degree examination of this Autonomous Institution held in the month of [MONTH YEAR]
  doc.font('Helvetica').fontSize(10.8).fillColor('#111111')
    .text('Degree examination of this Autonomous Institution held in the month of ', left, y, { continued: true })
    .font('Helvetica-Bold').fillColor('#000000')
    .text(examPeriod);
  y += lineH;

  // Row 6: and that [he/she/they] was placed in     **** [CLASS] ****
  doc.font('Helvetica').fontSize(10.8).fillColor('#111111')
    .text(`and that ${pronouns.subjectLower} ${verbPassed} placed in`, left, y);
  doc.font('Helvetica-Bold').fontSize(11).fillColor('#000000')
    .text(`****  ${classDivision}  ****`, left + 195, y, { width: contentW - 195, align: 'center' });
  y += lineH;

  // Row 7: [He/She/They] has satisfied all the requirements for the award of the   [DEGREE]
  const satisfyVerb = pronouns.subjectCap === 'They' ? 'have' : 'has';
  doc.font('Helvetica').fontSize(10.8).fillColor('#111111')
    .text(`${pronouns.subjectCap} ${satisfyVerb} satisfied all the requirements for the award of the`, left, y);
  doc.font('Helvetica-Bold').fontSize(11).fillColor('#000000')
    .text(degree, right - 140, y, { width: 140, align: 'center' });
  y += lineH;

  // Row 8: Degree of the [Institution] affiliated to [University].
  const cleanAutonomous =
    institution.autonomousStatus && !instDisplayName.toUpperCase().includes('AUTONOMOUS')
      ? ` ${institution.autonomousStatus}`
      : '';
  doc.font('Helvetica').fontSize(10.8).fillColor('#111111')
    .text(`Degree of the ${instDisplayName}${cleanAutonomous} affiliated to`, left, y, {
      width: contentW,
      lineGap: 10,
    });
  y = doc.y + 8;

  doc.font('Helvetica').fontSize(10.8).fillColor('#111111')
    .text(`${universityName}.`, left, y, { width: contentW });

  if (claims.cgpa) {
    y = doc.y + 16;
    doc.font('Helvetica').fontSize(9.5).fillColor('#333333')
      .text(`Cumulative Grade Point Average (CGPA): `, left, y, { continued: true })
      .font('Helvetica-Bold').fillColor('#000000')
      .text(Number(claims.cgpa).toFixed(2));
  }

  return doc.y;
}

function drawFooter(doc, credential, claims, institution, qrBuffer, options = {}) {
  const W = doc.page.width;
  const H = doc.page.height;
  const left = 52;
  const footerInfoY = H - 196;

  // Medium of instruction & Date of Issue
  doc.font('Helvetica-Bold').fontSize(9.5).fillColor('#111111')
    .text('Medium of instruction : ', left, footerInfoY, { continued: true })
    .font('Helvetica-Bold').fillColor('#000000')
    .text(claims.mediumOfInstruction || credential.medium_of_instruction || 'English');

  doc.font('Helvetica-Bold').fontSize(9.5).fillColor('#111111')
    .text('Date of Issue : ', left, footerInfoY + 24, { continued: true })
    .font('Helvetica-Bold').fillColor('#000000')
    .text(formatDateDMY(credential.issued_at || claims.issuedAt));

  // Bottom signature & seal row (fits cleanly inside 1 A4 page, zero overlap)
  const rowTop = H - 134;

  // 1. Left Official Seal
  const sealLeftBuf = resolveImageBuffer(institution.officialSealLeftReference);
  if (sealLeftBuf) {
    try {
      doc.image(sealLeftBuf, 48, rowTop, { fit: [64, 64] });
    } catch {
      drawPlaceholderBox(doc, 48, rowTop, 62, 62, 'Official Seal\n(Upload Req.)', true);
    }
  } else {
    drawPlaceholderBox(doc, 48, rowTop, 62, 62, 'Official Seal\n(Upload Req.)', true);
  }

  // 2. Controller of Examinations signature + label
  const coeSigBuf = resolveImageBuffer(institution.controllerSignatureReference);
  if (coeSigBuf) {
    try {
      doc.image(coeSigBuf, 140, rowTop + 6, { fit: [120, 34], align: 'center', valign: 'bottom' });
    } catch {
      drawPlaceholderBox(doc, 146, rowTop + 10, 108, 28, 'Authorized Signature');
    }
  } else {
    drawPlaceholderBox(doc, 146, rowTop + 10, 108, 28, 'CoE Signature (Dev)');
  }
  doc.moveTo(132, rowTop + 44).lineTo(272, rowTop + 44).lineWidth(0.75).strokeColor('#1F1F1F').stroke();
  doc.font('Helvetica-Bold').fontSize(8).fillColor('#000000')
    .text('CONTROLLER OF EXAMINATIONS', 124, rowTop + 48, { width: 156, align: 'center' });

  // 3. Principal signature + label
  const prinSigBuf = resolveImageBuffer(institution.principalSignatureReference);
  if (prinSigBuf) {
    try {
      doc.image(prinSigBuf, 306, rowTop + 6, { fit: [110, 34], align: 'center', valign: 'bottom' });
    } catch {
      drawPlaceholderBox(doc, 310, rowTop + 10, 102, 28, 'Authorized Signature');
    }
  } else {
    drawPlaceholderBox(doc, 310, rowTop + 10, 102, 28, 'Principal Signature (Dev)');
  }
  doc.moveTo(298, rowTop + 44).lineTo(422, rowTop + 44).lineWidth(0.75).strokeColor('#1F1F1F').stroke();
  doc.font('Helvetica-Bold').fontSize(8.2).fillColor('#000000')
    .text('PRINCIPAL', 294, rowTop + 48, { width: 132, align: 'center' });

  // 4. Verification QR Code (top-right of footer block; contains ONLY verification URL, zero PII)
  doc.image(qrBuffer, W - 118, rowTop - 74, { width: 66, height: 66 });
  doc.font('Helvetica').fontSize(6.2).fillColor('#333333')
    .text('Scan to Verify', W - 122, rowTop - 7, { width: 74, align: 'center' });

  // 5. Right Official Seal (Controller stamp)
  const sealRightBuf = resolveImageBuffer(institution.officialSealRightReference);
  if (sealRightBuf) {
    try {
      doc.image(sealRightBuf, W - 118, rowTop + 2, { fit: [64, 64] });
    } catch {
      drawPlaceholderBox(doc, W - 116, rowTop + 2, 62, 62, 'CoE Stamp\n(Upload Req.)', true);
    }
  } else {
    drawPlaceholderBox(doc, W - 116, rowTop + 2, 62, 62, 'CoE Stamp\n(Upload Req.)', true);
  }

  // Bottom cryptographic audit line (tiny, crisp, print-safe)
  const hashPreview = credential.credential_hash ? String(credential.credential_hash).slice(0, 24) : 'pending';
  const modeNote = options.isPreview ? ' • PREVIEW DRAFT (NOT ISSUED)' : '';
  doc.font('Courier')
    .fontSize(6.1)
    .fillColor('#555555')
    .text(
      `Cert ID: ${credential.credential_identifier || 'PREVIEW'} • SHA-256: ${hashPreview}…${modeNote}`,
      42,
      H - 48,
      { width: W - 84, align: 'center' }
    );
}

async function generateCertificatePdfBuffer(credential, verificationUrl, options = {}) {
  const claims = credential.credential_claims || {};
  const templateSnap = credential.template_snapshot || {};

  const institution = {
    name: claims.institutionName || templateSnap.institutionName || credential.institution_name || 'Institution Name',
    autonomousStatus: templateSnap.autonomousStatus ?? credential.autonomous_status ?? '(AUTONOMOUS)',
    accreditationInfo: templateSnap.accreditationInfo ?? credential.accreditation_info ?? '',
    address: templateSnap.institutionAddress ?? credential.institution_address ?? '',
    pincode: templateSnap.pincode ?? credential.pincode ?? '',
    affiliatedUniversity: templateSnap.affiliatedUniversity ?? credential.affiliated_university ?? 'Affiliated University',
    logoReference: templateSnap.institutionLogo || credential.logo_reference || '',
    emblemReference: templateSnap.institutionEmblem || credential.emblem_reference || '',
    controllerSignatureReference: templateSnap.controllerSignature || credential.controller_signature_reference || '',
    principalSignatureReference: templateSnap.principalSignature || credential.principal_signature_reference || '',
    officialSealLeftReference: templateSnap.officialSealLeft || credential.official_seal_left_reference || '',
    officialSealRightReference: templateSnap.officialSealRight || credential.official_seal_right_reference || '',
  };

  // QR code encodes ONLY the public verification deep link (no PII, no Aadhaar, no parent names)
  const safeVerificationUrl =
    verificationUrl ||
    `http://localhost:5173/verify/deep-link?id=${encodeURIComponent(credential.credential_identifier || 'PREVIEW')}`;
  const qrDataUrl = await QRCode.toDataURL(safeVerificationUrl, {
    width: 180,
    margin: 1,
    color: { dark: '#000000', light: '#FFFFFF' },
  });
  const qrBuffer = Buffer.from(qrDataUrl.split(',')[1], 'base64');

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 0,
      autoFirstPage: true,
      info: {
        Title: `Provisional Certificate - ${credential.credential_identifier || 'Preview'}`,
        Author: institution.name,
        Subject: 'Blockchain-Verifiable Provisional Certificate',
      },
    });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // Ensure crisp white background for print fidelity
    doc.rect(0, 0, doc.page.width, doc.page.height).fill('#FFFFFF');

    // A. Formal double-line rectangular border
    drawFormalBorder(doc);

    // Optional faint diagonal watermark for preview drafts
    if (options.isPreview) {
      doc.save();
      doc.translate(doc.page.width / 2, doc.page.height / 2);
      doc.rotate(-35);
      doc.font('Helvetica-Bold')
        .fontSize(54)
        .fillOpacity(0.08)
        .fillColor('#000000')
        .text('PREVIEW ONLY', -200, -25, { width: 400, align: 'center' });
      doc.restore();
    }

    // B. Institution Header (Logo | Name/Autonomous/Accreditation/Address | Emblem)
    drawInstitutionHeader(doc, institution);

    // C. Certificate Reference Number & Title Row (stacked cleanly so long titles never overlap)
    const refY = 128;
    doc.font('Courier-Bold')
      .fontSize(9.5)
      .fillColor('#111111')
      .text(`Ref: ${credential.credential_identifier || 'PC-PREVIEW'}`, 52, refY, { width: 220 });

    doc.font('Times-Roman')
      .fontSize(16.5)
      .fillColor('#000000')
      .text(
        String(templateSnap.certificateTitle || 'PROVISIONAL CERTIFICATE').toUpperCase(),
        52,
        refY + 18,
        { width: doc.page.width - 104, align: 'center', characterSpacing: 0.9 }
      );

    // D. PC Number, Dynamic Code 128B Barcode & Student Photograph
    const pcRowY = 192;
    const pcNumber = credential.pc_number || claims.pcNumber || 'PENDING';
    doc.font('Helvetica-Bold')
      .fontSize(11)
      .fillColor('#000000')
      .text(`PC No. :  ${pcNumber}`, 52, pcRowY);

    const barcodeValue = credential.barcode_value || credential.credential_identifier || 'PC-PREVIEW';
    try {
      drawCode128Barcode(doc, barcodeValue, 52, pcRowY + 24, { width: 156, height: 28, color: '#000000' });
    } catch {
      doc.font('Courier').fontSize(8).fillColor('#444444').text(barcodeValue, 52, pcRowY + 30);
    }

    // Student Photograph (right-hand side, matching PC-Sample.pdf)
    const photoX = doc.page.width - 134;
    const photoY = pcRowY - 6;
    const photoW = 80;
    const photoH = 96;
    doc.rect(photoX - 1, photoY - 1, photoW + 2, photoH + 2).lineWidth(0.9).strokeColor('#000000').stroke();
    const photoBuf = resolveImageBuffer(claims.photoReference || credential.photo_reference);
    if (photoBuf) {
      try {
        doc.image(photoBuf, photoX, photoY, { fit: [photoW, photoH], align: 'center', valign: 'center' });
      } catch {
        drawPlaceholderBox(doc, photoX, photoY, photoW, photoH, 'Student Photo\n(Upload Req.)');
      }
    } else {
      drawPlaceholderBox(doc, photoX, photoY, photoW, photoH, 'Student Photo\n(Passport Size)');
    }

    // E. Student Identifiers Block (Hall Ticket No. & Masked Aadhaar if provided)
    const idY = pcRowY + 70;
    doc.font('Helvetica-Bold')
      .fontSize(10.8)
      .fillColor('#000000')
      .text('Hall Ticket No. :  ', 52, idY, { continued: true })
      .font('Times-Bold')
      .text(claims.rollNumber || '—');

    const maskedAadhaar = claims.aadhaarMasked || (claims.aadhaarNumber ? maskAadhaar(claims.aadhaarNumber) : '');
    if (maskedAadhaar) {
      doc.font('Helvetica-Bold')
        .fontSize(10.8)
        .fillColor('#000000')
        .text('Aadhaar No.     :  ', 52, idY + 22, { continued: true })
        .font('Times-Bold')
        .text(maskedAadhaar);
    }

    // F. Academic Narrative Section
    drawAcademicNarrative(doc, claims, institution, maskedAadhaar ? idY + 62 : idY + 42);

    // G. Footer Section (Medium, Date, Signatures, Seals, Verification QR)
    drawFooter(doc, credential, claims, institution, qrBuffer, options);

    doc.end();
  });
}

module.exports = {
  generateCertificatePdfBuffer,
  saveCertificatePdfFile,
  readCertificatePdfFile,
  maskAadhaar,
  resolveImageBuffer,
};
