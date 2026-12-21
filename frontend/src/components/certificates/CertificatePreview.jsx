import React from 'react';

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
      </div>
    </div>
  );
}
