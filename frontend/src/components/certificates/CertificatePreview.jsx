import React from 'react';

<<<<<<< HEAD
const CERTIFICATE_FIELDS = [
  { key: 'rollNumber', label: 'Roll Number' },
  { key: 'registrationNumber', label: 'Registration Number' },
  { key: 'degree', label: 'Degree' },
  { key: 'branch', label: 'Specialization' },
  { key: 'academicYear', label: 'Academic Year' },
  { key: 'graduationYear', label: 'Year of Completion' },
  { key: 'cgpa', label: 'Final CGPA' },
  { key: 'issueDate', label: 'Date of Issue' },
  { key: 'validityPeriod', label: 'Validity' },
];

const EXTRA_DETAIL_FIELDS = [
  { key: 'fatherName', label: "Father's Name" },
  { key: 'motherName', label: "Mother's Name" },
  { key: 'hallTicketNumber', label: 'Hall Ticket No.' },
  { key: 'examMonthYear', label: 'Exam Month & Year' },
  { key: 'classification', label: 'Classification' },
];

const SAMPLE_VALUES = {
  studentName: 'Sample Student',
  rollNumber: 'SAMPLE-ROLL-001',
  registrationNumber: 'SAMPLE-REG-001',
  degree: 'Bachelor of Technology',
  branch: 'Engineering',
  academicYear: '2022–2026',
  graduationYear: '2026',
  cgpa: '—',
  issueDate: 'DD/MM/YYYY',
  validityPeriod: 'As specified by institution',
};

function CertificateImage({ src, alt, className }) {
  const isDataUrl = /^data:image\/(png|jpeg);base64,/.test(src || '');
  if (!isDataUrl) return null;
  return <img src={src} alt={alt} className={className} />;
}

export function CertificatePreview({
  config = {},
  student = {},
  credentialIdentifier = 'SAMPLE-CERTIFICATE',
}) {
  const accent = config.accentColor || '#164E63';
  const safeStudent = student || {};
  const visibleFields = CERTIFICATE_FIELDS.filter(
    ({ key }) =>
      !Array.isArray(config.fields) ||
      config.fields.includes(key) ||
      (key === 'issueDate' && config.fields.includes('issuanceDate'))
  );
  const optionalExtras = EXTRA_DETAIL_FIELDS.filter(({ key }) =>
    Boolean(String(safeStudent[key] || '').trim())
  );
  const allDetailFields = [...visibleFields, ...optionalExtras];

  const values = {
    ...SAMPLE_VALUES,
    ...safeStudent,
    validityPeriod:
      Number(config.validityMonths ?? 12) > 0
        ? `${config.validityMonths ?? 12} months`
        : 'No expiration',
  };

  return (
    <article
      className="relative mx-auto w-full max-w-[640px] min-h-[780px] overflow-hidden bg-white text-slate-900 shadow-card"
      style={{ border: `5px double ${accent}`, fontFamily: 'Georgia, "Times New Roman", serif' }}
    >
      <div className="absolute inset-[8px] border pointer-events-none" style={{ borderColor: `${accent}88` }} aria-hidden="true" />
      <div className="relative flex min-h-[770px] flex-col px-[8%] py-[7%]">
        {/* Header: Logo, Institution Details, Seal */}
        <header className="grid grid-cols-[18%_1fr_18%] items-center gap-3 text-center">
          <div className="flex h-16 items-center justify-center">
            <CertificateImage
              src={config.institutionLogo}
              alt={`${config.institutionName || 'Institution'} logo`}
              className="max-h-16 max-w-full object-contain"
            />
          </div>
          <div className="min-w-0">
            <p className="text-[clamp(10px,1.9vw,16px)] font-bold uppercase tracking-[0.07em] leading-snug" style={{ color: accent }}>
              {config.institutionName || 'Institution Name'}
            </p>
            {config.institutionSubtitle && (
              <p className="mt-1 text-[clamp(7px,1.1vw,10px)] font-semibold uppercase tracking-wide text-slate-700">
                {config.institutionSubtitle}
              </p>
            )}
            {config.institutionAddress && (
              <p className="mt-1.5 text-[clamp(7px,1.05vw,10px)] leading-snug text-slate-600">
                {config.institutionAddress}
              </p>
            )}
          </div>
          <div className="flex h-16 items-center justify-center">
            <CertificateImage
              src={config.sealImage}
              alt="Institutional seal"
              className="max-h-16 max-w-full rounded-full object-contain"
            />
          </div>
        </header>

        {/* Title Band */}
        <div className="mt-6 border-y py-3.5 text-center" style={{ borderColor: accent }}>
          <h1 className="text-[clamp(13px,2.4vw,21px)] font-bold uppercase tracking-[0.08em]" style={{ color: accent }}>
            {config.certificateTitle || 'Provisional Degree Certificate'}
          </h1>
          <p className="mt-1.5 font-sans text-[clamp(7px,1.05vw,10px)] text-slate-500">
            Certificate No. {credentialIdentifier}
          </p>
        </div>

        {/* Declaration Content */}
        <section className="mt-8 space-y-5">
          <p className="text-[clamp(10px,1.5vw,13px)] leading-[1.8] text-slate-800 text-justify">
            {config.description ||
              'This document certifies that the named candidate has fulfilled the academic requirements of the institution for the award shown below.'}
          </p>
          <p className="text-[clamp(10px,1.5vw,13px)] leading-[1.8] text-slate-900">
            This is to certify that
            <span className="mx-1.5 font-bold underline decoration-dotted underline-offset-4">
              {values.studentName || 'Sample Student'}
            </span>
            has completed the prescribed course of study.
          </p>
        </section>

        {/* Student & Certificate Details — positioned cleanly below the content with generous whitespace */}
        <section className="mt-8 pt-6 pb-5 px-5 rounded-md border border-slate-200 bg-slate-50/70">
          <p className="font-sans text-[clamp(7px,1vw,9px)] font-bold uppercase tracking-[0.12em] text-slate-500 mb-4">
            Candidate &amp; Credential Details
          </p>
          <div className="grid grid-cols-2 gap-x-6 gap-y-4">
            {allDetailFields.map(({ key, label }) => (
              <div key={key} className="min-w-0 border-b border-slate-200/80 pb-2">
                <p className="font-sans text-[clamp(6px,0.95vw,9px)] uppercase tracking-wide text-slate-500">
                  {label}
                </p>
                <p className="mt-1 break-words text-[clamp(9px,1.3vw,12px)] font-semibold text-slate-900">
                  {values[key] || '—'}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Closing Text */}
        <p className="mt-7 text-[clamp(8px,1.25vw,11px)] leading-[1.7] text-slate-700 text-justify">
          {config.closingText ||
            "The certificate is issued subject to the institution's records and is verifiable using the associated digital credential."}
        </p>

        {/* Footer pushed neatly to bottom with breathing room */}
        <footer className="mt-auto pt-12 grid grid-cols-[1fr_1.3fr_1fr] items-end gap-4 text-center">
          <div className="font-sans text-[clamp(7px,1vw,10px)] text-slate-600">
            <p className="font-medium text-slate-800">{safeStudent.issueDate || 'DD/MM/YYYY'}</p>
            <p className="mt-2 border-t border-slate-500 pt-1.5">Date of Issue</p>
          </div>
          <div className="font-sans text-[clamp(7px,1vw,10px)]">
            {config.signatureImage ? (
              <CertificateImage
                src={config.signatureImage}
                alt="Authorized signature"
                className="mx-auto mb-1.5 max-h-11 max-w-full object-contain"
              />
            ) : (
              <div className="mb-2 h-9" />
            )}
            <p className="border-t border-slate-700 pt-1.5 font-bold text-slate-900">
              {config.issuerName || 'Authorized Signatory'}
            </p>
            <p className="mt-0.5 text-slate-600">
              {config.signatureLabel || config.issuerDesignation || 'Authorized Signatory'}
            </p>
          </div>
          <div className="font-sans text-[clamp(7px,1vw,10px)] text-slate-600">
            <p className="font-medium text-slate-800">{config.issuerDesignation || 'Institution Officer'}</p>
            <p className="mt-2 border-t border-slate-500 pt-1.5">Issuing Authority</p>
          </div>
        </footer>
=======
function getPronouns(gender) {
  const g = String(gender || '').toUpperCase();
  if (g === 'MALE') return { title: 'Mr.', relation: 'Son of Sri.', subject: 'he', subjectCap: 'He', verbPassed: 'was', verbSatisfy: 'has' };
  if (g === 'FEMALE') return { title: 'Ms.', relation: 'Daughter of Sri.', subject: 'she', subjectCap: 'She', verbPassed: 'was', verbSatisfy: 'has' };
  return { title: 'Mr./Ms.', relation: 'Son/Daughter of Sri.', subject: 'they', subjectCap: 'They', verbPassed: 'were', verbSatisfy: 'have' };
}

function formatDateDMY(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return String(dateStr);
  return `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}`;
}

export function CertificatePreview({ config = {}, student = {}, credentialIdentifier = 'PC-PREVIEW-001' }) {
  const p = getPronouns(student.gender);
  const instName = (config.institutionName || 'Institution Name').toUpperCase();
  const autonomous = config.autonomousStatus || '(AUTONOMOUS)';
  const accreditation = config.accreditationInfo || '';
  const address = [config.institutionAddress, config.pincode && !String(config.institutionAddress || '').includes(config.pincode) ? `Pincode:- ${config.pincode}` : ''].filter(Boolean).join(', ');
  const degree = (student.degree || 'B.TECH').toUpperCase();
  const branch = (student.branch || '').toUpperCase();
  const examPeriod = [student.examMonth, student.examYear || student.graduationYear].filter(Boolean).join(' ') || '—';
  const university = config.affiliatedUniversity || 'Affiliated University';
  const classDivision = student.classDivision || 'First Class';
  const pcNumber = student.pcNumber || 'PENDING';

  return (
    <div className="bg-white text-black shadow-card p-2 border-2 border-neutral-800 font-serif">
      <div className="border border-neutral-700 p-4 sm:p-5 space-y-4">
        {/* Institution Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="w-14 h-14 shrink-0 flex items-center justify-center border border-dashed border-neutral-400 text-[8px] text-neutral-500 text-center overflow-hidden">
            {config.institutionLogo ? (
              <img src={config.institutionLogo} alt="Institution logo" className="w-full h-full object-contain" />
            ) : (
              <span>College Logo</span>
            )}
          </div>

          <div className="flex-1 text-center leading-tight">
            <h3 className="font-sans font-extrabold text-sm sm:text-base tracking-wide text-black">{instName}</h3>
            {autonomous && <p className="font-sans font-bold text-[10px] text-neutral-900 mt-0.5">{autonomous}</p>}
            {accreditation && <p className="font-sans font-semibold text-[8px] text-neutral-800 mt-0.5">{accreditation}</p>}
            {address && <p className="text-[9.5px] text-neutral-800 mt-0.5">{address}</p>}
          </div>

          <div className="w-14 h-14 shrink-0 flex items-center justify-center rounded-full border border-dashed border-neutral-400 text-[8px] text-neutral-500 text-center overflow-hidden">
            {config.institutionEmblem ? (
              <img src={config.institutionEmblem} alt="University emblem" className="w-full h-full object-contain" />
            ) : (
              <span>Emblem</span>
            )}
          </div>
        </div>

        {/* Ref No & Title */}
        <div className="pt-1 space-y-1">
          <p className="font-mono text-[9.5px] font-bold text-neutral-900">Ref: {credentialIdentifier}</p>
          <h4 className="text-center text-sm sm:text-base tracking-[0.14em] uppercase font-normal text-black">
            {config.certificateTitle || 'PROVISIONAL CERTIFICATE'}
          </h4>
        </div>

        {/* PC No + Barcode & Student Photo */}
        <div className="flex items-start justify-between gap-4 pt-2">
          <div className="space-y-2 text-[11px] font-sans">
            <p className="font-bold">PC No. : <span className="ml-2">{pcNumber}</span></p>
            <div className="h-6 w-36 bg-[repeating-linear-gradient(90deg,#111_0px,#111_2px,#fff_2px,#fff_4px,#111_4px,#111_5px,#fff_5px,#fff_8px)] border border-neutral-200" aria-label="Code 128 barcode preview" />
            <div className="pt-1 space-y-0.5">
              <p><span className="font-bold">Hall Ticket No. :</span> <span className="font-serif font-bold">{student.rollNumber || '—'}</span></p>
              {student.aadhaarMasked && (
                <p><span className="font-bold">Aadhaar No. :</span> <span className="font-serif font-bold">{student.aadhaarMasked}</span></p>
              )}
            </div>
          </div>

          <div className="w-[72px] h-[88px] shrink-0 border border-black flex items-center justify-center text-[8px] text-neutral-500 text-center overflow-hidden bg-neutral-50">
            {student.photoReference ? (
              <img src={student.photoReference} alt="Student" className="w-full h-full object-cover" />
            ) : (
              <span>Student Photo</span>
            )}
          </div>
        </div>

        {/* Academic Narrative */}
        <div className="font-sans text-[11px] leading-[1.9] text-neutral-900 space-y-0.5 pt-1">
          <p>
            This is to certify that {p.title}{' '}
            <strong className="ml-3 text-black uppercase">{student.studentName || 'STUDENT NAME'}</strong>
          </p>
          <p>
            {p.relation}{' '}
            <strong className="ml-3 text-black uppercase">{student.fatherName || '—'}</strong>
          </p>
          <p className="flex justify-between gap-2">
            <span>&amp; Smt. <strong className="ml-2 text-black uppercase">{student.motherName || '—'}</strong></span>
            <span>passed the</span>
          </p>
          <p className="text-center font-bold text-black uppercase tracking-wide py-0.5">
            {branch ? `${degree} (${branch})` : degree}
          </p>
          <p>
            Degree examination of this Autonomous Institution held in the month of{' '}
            <strong className="text-black">{examPeriod}</strong>
          </p>
          <p className="flex justify-between gap-2">
            <span>and that {p.subject} {p.verbPassed} placed in</span>
            <strong className="text-black">**** {classDivision} ****</strong>
          </p>
          <p className="flex justify-between gap-2">
            <span>{p.subjectCap} {p.verbSatisfy} satisfied all the requirements for the award of the</span>
            <strong className="text-black">{degree}</strong>
          </p>
          <p>Degree of the {config.institutionName || 'Institution'} {autonomous} affiliated to {university}.</p>
          {student.cgpa && (
            <p className="text-[10px] text-neutral-700 pt-1">
              Cumulative Grade Point Average (CGPA): <strong className="text-black">{Number(student.cgpa).toFixed(2)}</strong>
            </p>
          )}
        </div>

        {/* Footer */}
        <div className="pt-4 space-y-3 text-[10px] font-sans">
          <div className="space-y-0.5 font-bold text-neutral-900">
            <p>Medium of instruction : {student.mediumOfInstruction || 'English'}</p>
            <p>Date of Issue : {formatDateDMY(student.issueDate)}</p>
          </div>

          <div className="grid grid-cols-4 items-end gap-2 pt-2 text-center">
            <div className="w-12 h-12 mx-auto rounded-full border border-dashed border-neutral-400 flex items-center justify-center text-[7px] text-neutral-500 overflow-hidden">
              {config.officialSealLeft ? (
                <img src={config.officialSealLeft} alt="Official seal" className="w-full h-full object-contain" />
              ) : (
                <span>Seal</span>
              )}
            </div>
            <div>
              {config.controllerSignature && (
                <img src={config.controllerSignature} alt="Controller signature" className="h-7 mx-auto object-contain mb-0.5" />
              )}
              <div className="border-t border-black pt-1 text-[8px] font-bold">CONTROLLER OF EXAMINATIONS</div>
            </div>
            <div>
              {config.principalSignature && (
                <img src={config.principalSignature} alt="Principal signature" className="h-7 mx-auto object-contain mb-0.5" />
              )}
              <div className="border-t border-black pt-1 text-[8px] font-bold">PRINCIPAL</div>
            </div>
            <div className="w-12 h-12 mx-auto rounded-full border border-dashed border-neutral-400 flex items-center justify-center text-[7px] text-neutral-500 overflow-hidden">
              {config.officialSealRight ? (
                <img src={config.officialSealRight} alt="Controller stamp" className="w-full h-full object-contain" />
              ) : (
                <span>CoE Stamp</span>
              )}
            </div>
          </div>
        </div>
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
      </div>
    </article>
  );
}
