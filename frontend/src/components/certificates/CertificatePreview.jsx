import React from 'react';

export function CertificatePreview({ config = {}, student = {}, credentialIdentifier = 'CERT-PREVIEW-001' }) {
  const accent = config.accentColor && config.accentColor !== '#2563EB' ? config.accentColor : '#0D3B3D';
  return (
    <div className="bg-white border-2 rounded-[22px] overflow-hidden shadow-card" style={{ borderColor: accent }}>
      <div className="px-6 py-5 text-white text-center" style={{ backgroundColor: accent }}>
        <p className="text-[11px] uppercase tracking-widest text-[#CFE9E2] font-semibold">
          Hyperledger Indy / BCovrin Verifiable Credential
        </p>
        <h3 className="font-display text-xl font-bold mt-1 text-white">
          {config.institutionName || 'Institution Name'}
        </h3>
        {config.institutionAddress && <p className="text-xs text-[#CFE9E2] mt-0.5">{config.institutionAddress}</p>}
      </div>

      <div className="p-6 space-y-5">
        <div className="text-center border-b border-[#D6E5E0] pb-4">
          <h4 className="font-display text-lg font-bold text-[#0D2B2C] tracking-[-0.02em]">
            {config.certificateTitle || 'Provisional Degree Certificate'}
          </h4>
          <p className="text-xs text-[#5F7A78] mt-1 font-mono">{credentialIdentifier}</p>
        </div>

        <p className="text-sm text-[#0D2B2C] leading-relaxed">
          {config.description ||
            'This is to certify that the candidate named below has fulfilled all academic requirements for the provisional award of the degree.'}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 bg-[#EEF5F2] border border-[#D6E5E0] rounded-[16px] p-4 text-sm">
          <div>
            <span className="text-xs text-[#5F7A78] block">Student Name</span>
            <span className="font-semibold text-[#0D2B2C]">{student.studentName || 'Aarav Patel'}</span>
          </div>
          <div>
            <span className="text-xs text-[#5F7A78] block">Roll Number</span>
            <span className="font-semibold text-[#0D2B2C]">{student.rollNumber || '2022CS1042'}</span>
          </div>
          <div>
            <span className="text-xs text-[#5F7A78] block">Registration No.</span>
            <span className="font-semibold text-[#0D2B2C]">{student.registrationNumber || 'REG-2022-88410'}</span>
          </div>
          <div>
            <span className="text-xs text-[#5F7A78] block">Degree & Branch</span>
            <span className="font-semibold text-[#0D2B2C]">
              {student.degree || 'B.Tech'} — {student.branch || 'Computer Science & Engineering'}
            </span>
          </div>
          <div>
            <span className="text-xs text-[#5F7A78] block">Academic / Graduation Year</span>
            <span className="font-semibold text-[#0D2B2C]">
              {student.academicYear || '2022-2026'} ({student.graduationYear || '2026'})
            </span>
          </div>
          <div>
            <span className="text-xs text-[#5F7A78] block">CGPA</span>
            <span className="font-semibold text-[#0D2B2C]">{student.cgpa || '9.18'}</span>
          </div>
          <div>
            <span className="text-xs text-[#5F7A78] block">Issuance Date</span>
            <span className="font-semibold text-[#0D2B2C]">
              {student.issueDate || new Date().toISOString().slice(0, 10)}
            </span>
          </div>
          <div>
            <span className="text-xs text-[#5F7A78] block">Validity Period</span>
            <span className="font-semibold text-[#0D2B2C]">
              {Number(config.validityMonths ?? 12) > 0 ? `${config.validityMonths ?? 12} Months` : 'No Expiration'}
            </span>
          </div>
        </div>

        <div className="flex items-end justify-between pt-3 border-t border-[#D6E5E0]">
          <div className="text-xs text-[#5F7A78]">
            <p className="font-semibold text-[#0D2B2C]">Cryptographic Verification Enabled</p>
            <p>QR & Deep Link Proof Validation</p>
          </div>
          <div className="text-right">
            <div className="w-40 border-b border-[#0D2B2C] mb-1 ml-auto" />
            <p className="text-sm font-semibold text-[#0D2B2C]">{config.issuerName || 'Authorized Issuer'}</p>
            <p className="text-xs text-[#5F7A78]">{config.issuerDesignation || 'Controller of Examinations'}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
