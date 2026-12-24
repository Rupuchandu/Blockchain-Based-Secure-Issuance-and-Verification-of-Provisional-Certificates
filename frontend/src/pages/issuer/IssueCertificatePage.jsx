import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../services/api';
import { CertificatePreview } from '../../components/certificates/CertificatePreview';
import { AlertBanner } from '../../components/common/Toast';
import { PageHeader } from '../../components/common/DashboardPrimitives';
import { BulkIssuePanel } from './BulkIssuePanel';

const EMPTY_FORM = {
  studentName: '',
  fatherName: '',
  motherName: '',
  gender: '',
  aadhaarNumber: '',
  photoReference: '',
  rollNumber: '',
  registrationNumber: '',
  degree: '',
  branch: '',
  academicYear: '',
  graduationYear: '',
  classDivision: '',
  mediumOfInstruction: '',
  cgpa: '',
  issueDate: '',
  validityMonths: '',
  issuerName: '',
  issuerDesignation: '',
  remarks: '',
};

export function IssueCertificatePage() {
  const navigate = useNavigate();
  const [templates, setTemplates] = useState([]);
  const [holders, setHolders] = useState([]);
  const [templateId, setTemplateId] = useState('');
  const [holderId, setHolderId] = useState('');
<<<<<<< HEAD
  const [issuanceMode, setIssuanceMode] = useState('manual');
  const [form, setForm] = useState({
    studentName: '',
    fatherName: '',
    motherName: '',
    rollNumber: '',
    hallTicketNumber: '',
    aadhaarLastFour: '',
    registrationNumber: '',
    degree: '',
    branch: '',
    academicYear: '',
    graduationYear: '',
    cgpa: '',
    examMonthYear: '',
    classification: '',
    issueDate: new Date().toISOString().slice(0, 10),
    validityMonths: 12,
    issuerName: '',
    issuerDesignation: 'Controller of Examinations',
    remarks: '',
  });
=======
  const [form, setForm] = useState(EMPTY_FORM);
  const [institution, setInstitution] = useState(null);
  const [idempotencyKey] = useState(() => `issue-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
  const [submitting, setSubmitting] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
<<<<<<< HEAD
    Promise.all([api.get('/templates?status=ACTIVE'), api.get('/users/holders')])
      .then(([tRes, hRes]) => {
        const tList = tRes.data.items || [];
        const hList = hRes.data.items || [];
        setTemplates(tList);
        setHolders(hList);
        if (tList.length > 0) {
          setTemplateId(tList[0].id);
          const cfg = tList[0].template_configuration || {};
          setForm((prev) => ({
            ...prev,
            validityMonths: cfg.validityMonths ?? 12,
            issuerName: cfg.issuerName || prev.issuerName,
            issuerDesignation: cfg.issuerDesignation || prev.issuerDesignation,
          }));
        }
        if (hList.length > 0) {
          const h = hList[0];
          setHolderId(h.id);
          setForm((prev) => ({
            ...prev,
            studentName: h.full_name || '',
            fatherName: '',
            motherName: '',
            rollNumber: h.roll_number || '',
            hallTicketNumber: h.roll_number || '',
            aadhaarLastFour: '',
            registrationNumber: h.registration_number || '',
            degree: h.degree || prev.degree,
            branch: h.branch || prev.branch,
            academicYear: h.academic_year || prev.academicYear,
            graduationYear: h.graduation_year || prev.graduationYear,
            cgpa: h.cgpa || prev.cgpa,
            examMonthYear: '',
            classification: '',
          }));
        }
=======
    Promise.all([api.get('/templates?status=ACTIVE'), api.get('/users/holders'), api.get('/users/institution')])
      .then(([tRes, hRes, iRes]) => {
        setTemplates(tRes.data.items || []);
        setHolders(hRes.data.items || []);
        setInstitution(iRes.data?.institution || null);
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
      })
      .catch((err) => setError(err.message));
  }, []);

  const selectedTemplate = templates.find((t) => t.id === templateId);

<<<<<<< HEAD
  const handleTemplateChange = (nextId) => {
    setTemplateId(nextId);
    const config = templates.find((item) => item.id === nextId)?.template_configuration || {};
    setForm((prev) => ({
      ...prev,
      validityMonths: config.validityMonths ?? prev.validityMonths,
      issuerName: config.issuerName || prev.issuerName,
      issuerDesignation: config.issuerDesignation || prev.issuerDesignation,
    }));
  };

  const handleHolderChange = (nextId) => {
    setHolderId(nextId);
    const h = holders.find((item) => item.id === nextId);
    if (h) {
      setForm((prev) => ({
        ...prev,
        studentName: h.full_name || '',
        fatherName: '',
        motherName: '',
        rollNumber: h.roll_number || '',
        hallTicketNumber: h.roll_number || '',
        aadhaarLastFour: '',
        registrationNumber: h.registration_number || '',
        degree: h.degree || prev.degree,
        branch: h.branch || prev.branch,
        academicYear: h.academic_year || prev.academicYear,
        graduationYear: h.graduation_year || prev.graduationYear,
        cgpa: h.cgpa || prev.cgpa,
        examMonthYear: '',
        classification: '',
      }));
=======
  const handlePhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg'].includes(file.type)) {
      setError('Student photo must be a PNG or JPEG image.');
      return;
    }
    if (file.size > 1024 * 1024) {
      setError('Student photo must be smaller than 1 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setForm((prev) => ({ ...prev, photoReference: String(reader.result || '') }));
    reader.readAsDataURL(file);
  };

  const handleAadhaarChange = (e) => {
    const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, 12);
    setForm((prev) => ({ ...prev, aadhaarNumber: digitsOnly }));
  };

  const handlePreviewPdf = async () => {
    if (!templateId) {
      setError('Please select a certificate template first.');
      return;
    }
    if (form.aadhaarNumber && form.aadhaarNumber.length !== 12) {
      setError('Aadhaar number must be exactly 12 digits.');
      return;
    }
    setPreviewing(true);
    setError('');
    try {
      const aadhaarMasked = form.aadhaarNumber.length === 12
        ? `XXXX-XXXX-${form.aadhaarNumber.slice(-4)}`
        : '';
      const blob = await api.post(`/templates/${templateId}/preview`, {
        ...form,
        gender: form.gender || 'UNSPECIFIED',
        aadhaarMasked,
        graduationYear: form.graduationYear ? Number(form.graduationYear) : undefined,
        examYear: form.graduationYear ? Number(form.graduationYear) : undefined,
        cgpa: form.cgpa ? Number(form.cgpa) : undefined,
      });
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank', 'noopener,noreferrer');
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (err) {
      setError(err.message || 'Unable to generate preview PDF.');
    } finally {
      setPreviewing(false);
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.aadhaarNumber && form.aadhaarNumber.length !== 12) {
      setError('Aadhaar number must be exactly 12 digits.');
      return;
    }
    setSubmitting(true);
    setError('');
    setSuccess('');
    try {
      const res = await api.post('/credentials/issue', {
        templateId,
        holderId,
        ...form,
        gender: form.gender || 'UNSPECIFIED',
        graduationYear: Number(form.graduationYear),
        examYear: Number(form.graduationYear),
        cgpa: Number(form.cgpa),
<<<<<<< HEAD
        validityMonths: Number(form.validityMonths),
        idempotencyKey: `issue-${globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`}`,
=======
        validityMonths: form.validityMonths !== '' ? Number(form.validityMonths) : undefined,
        mediumOfInstruction: form.mediumOfInstruction || undefined,
        classDivision: form.classDivision || undefined,
        issueDate: form.issueDate || undefined,
        idempotencyKey,
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
      });
      setSuccess(
        `Provisional Certificate ${res.data.credential.credential_identifier} issued${
          res.data.simulated ? ' (Development Simulated Adapter)' : ''
        }!`
      );
      setTimeout(() => navigate('/issuer/credentials'), 1200);
    } catch (err) {
      const detailText = Array.isArray(err.details) && err.details.length > 0
        ? err.details.map((d) => (d.path ? `${d.path}: ${d.message}` : d.message)).join('; ')
        : '';
      setError(detailText ? `${err.message}: ${detailText}` : err.message || 'Credential issuance failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-[18px]">
      <PageHeader
        title="Issue Provisional Certificate"
        description="Compute canonical SHA-256 hash, sign via Hyperledger Indy IDS infrastructure, and deliver to student holder."
      />

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}
      {success && <AlertBanner type="success" message={success} />}

      <div className="flex flex-wrap gap-2">
        {[
          ['manual', 'Manual Issuance'],
          ['bulk', 'Bulk Issuance'],
        ].map(([mode, label]) => (
          <button
            key={mode}
            type="button"
            onClick={() => setIssuanceMode(mode)}
            className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
              issuanceMode === mode ? 'bg-[#0D3B3D] text-white' : 'bg-white text-[#0D2B2C] border border-[#D6E5E0]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {issuanceMode === 'bulk' ? (
        <BulkIssuePanel
          templates={templates}
          holders={holders}
          selectedTemplateId={templateId}
          onTemplateChange={handleTemplateChange}
        />
      ) : (
      <form onSubmit={handleSubmit} className="grid grid-cols-1 xl:grid-cols-2 gap-[18px] items-start">
        <div className="card-surface p-6 space-y-4">
          <div>
            <label className="block mb-1.5">Active Certificate Template</label>
            <select
              required
              value={templateId}
              onChange={(e) => handleTemplateChange(e.target.value)}
              className="pc-input w-full px-3.5 py-2"
            >
              <option value="">Select template</option>
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.template_name} (v{t.version})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block mb-1.5">Registered Student (Holder)</label>
            <select
              required
              value={holderId}
              onChange={(e) => setHolderId(e.target.value)}
              className="pc-input w-full px-3.5 py-2"
            >
<<<<<<< HEAD
              {holders.length === 0 && <option value="">No registered holders available</option>}
=======
              <option value="">Select student</option>
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
              {holders.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.full_name} ({h.email}){h.roll_number ? ` — ${h.roll_number}` : ''}{h.account_status !== 'ACTIVE' ? ` [${h.account_status}]` : ''}
                </option>
              ))}
            </select>
            {holders.find((h) => h.id === holderId)?.account_status && holders.find((h) => h.id === holderId)?.account_status !== 'ACTIVE' && (
              <p className="mt-1 text-xs text-[#C2401F]">
                This holder account is currently inactive. Ask an administrator to activate it before issuing.
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block mb-1.5">Student Name</label>
              <input
                required
                value={form.studentName}
                onChange={(e) => setForm({ ...form, studentName: e.target.value })}
                className="pc-input w-full px-3.5 py-2"
              />
            </div>
            <div>
              <label className="block mb-1.5">Father&apos;s Name</label>
              <input
                value={form.fatherName}
                onChange={(e) => setForm({ ...form, fatherName: e.target.value })}
                placeholder="Sri. Father's Name"
                className="pc-input w-full px-3.5 py-2"
              />
            </div>
            <div>
              <label className="block mb-1.5">Mother&apos;s Name</label>
              <input
                value={form.motherName}
                onChange={(e) => setForm({ ...form, motherName: e.target.value })}
                placeholder="Smt. Mother's Name"
                className="pc-input w-full px-3.5 py-2"
              />
            </div>
            <div>
              <label className="block mb-1.5">Hall Ticket No.</label>
              <input
                value={form.hallTicketNumber}
                onChange={(e) => setForm({ ...form, hallTicketNumber: e.target.value })}
                placeholder="e.g. 22X51A0501"
                className="pc-input w-full px-3.5 py-2"
              />
            </div>
            <div>
              <label className="block mb-1.5">Aadhaar Last 4 Digits</label>
              <input
                maxLength={4}
                pattern="\d{4}"
                value={form.aadhaarLastFour}
                onChange={(e) => setForm({ ...form, aadhaarLastFour: e.target.value.replace(/\D/g, '').slice(0, 4) })}
                placeholder="1234"
                className="pc-input w-full px-3.5 py-2"
              />
            </div>
            <div>
              <label className="block mb-1.5">Exam Month &amp; Year</label>
              <input
                value={form.examMonthYear}
                onChange={(e) => setForm({ ...form, examMonthYear: e.target.value })}
                placeholder="e.g. May, 2026"
                className="pc-input w-full px-3.5 py-2"
              />
            </div>
            <div>
              <label className="block mb-1.5">Classification</label>
              <input
                value={form.classification}
                onChange={(e) => setForm({ ...form, classification: e.target.value })}
                placeholder="e.g. First Class with Distinction"
                className="pc-input w-full px-3.5 py-2"
              />
            </div>
            <div>
              <label className="block mb-1.5">Roll Number</label>
              <input
                required
                value={form.rollNumber}
                onChange={(e) => setForm({ ...form, rollNumber: e.target.value })}
                className="pc-input w-full px-3.5 py-2"
              />
            </div>
            <div>
              <label className="block mb-1.5">Registration Number</label>
              <input
                required
                value={form.registrationNumber}
                onChange={(e) => setForm({ ...form, registrationNumber: e.target.value })}
                className="pc-input w-full px-3.5 py-2"
              />
            </div>
            <div>
              <label className="block mb-1.5">Degree</label>
              <input
                required
                value={form.degree}
                onChange={(e) => setForm({ ...form, degree: e.target.value })}
                className="pc-input w-full px-3.5 py-2"
              />
            </div>
            <div>
              <label className="block mb-1.5">Branch</label>
              <input
                required
                value={form.branch}
                onChange={(e) => setForm({ ...form, branch: e.target.value })}
                className="pc-input w-full px-3.5 py-2"
              />
            </div>
            <div>
              <label className="block mb-1.5">Academic Year</label>
              <input
                required
                value={form.academicYear}
                onChange={(e) => setForm({ ...form, academicYear: e.target.value })}
                className="pc-input w-full px-3.5 py-2"
              />
            </div>
            <div>
              <label className="block mb-1.5">Graduation Year</label>
              <input
                required
                type="number"
                value={form.graduationYear}
                onChange={(e) => setForm({ ...form, graduationYear: e.target.value })}
                className="pc-input w-full px-3.5 py-2"
              />
            </div>
            <div>
              <label className="block mb-1.5">CGPA</label>
              <input
                required
                type="number"
                step="0.01"
                min="0"
                max="10"
                value={form.cgpa}
                onChange={(e) => setForm({ ...form, cgpa: e.target.value })}
                className="pc-input w-full px-3.5 py-2"
              />
            </div>
            <div>
              <label className="block mb-1.5">Issue Date</label>
              <input
                type="date"
                required
                value={form.issueDate}
                onChange={(e) => setForm({ ...form, issueDate: e.target.value })}
                className="pc-input w-full px-3.5 py-2"
              />
            </div>
            <div>
              <label className="block mb-1.5">Validity (Months)</label>
              <input
                type="number"
                min="0"
                max="120"
                value={form.validityMonths}
                onChange={(e) => setForm({ ...form, validityMonths: e.target.value })}
                className="pc-input w-full px-3.5 py-2"
              />
            </div>
            <div>
              <label className="block mb-1.5">Father's Name</label>
              <input
                value={form.fatherName}
                onChange={(e) => setForm({ ...form, fatherName: e.target.value })}
                className="pc-input w-full px-3.5 py-2"
              />
            </div>
            <div>
              <label className="block mb-1.5">Mother's Name</label>
              <input
                value={form.motherName}
                onChange={(e) => setForm({ ...form, motherName: e.target.value })}
                className="pc-input w-full px-3.5 py-2"
              />
            </div>
            <div>
              <label className="block mb-1.5">Gender / Pronouns</label>
              <select
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value })}
                className="pc-input w-full px-3.5 py-2"
              >
                <option value="">Select gender</option>
                <option value="UNSPECIFIED">Neutral (Mr./Ms. — they)</option>
                <option value="MALE">Male (Mr. / Son / he)</option>
                <option value="FEMALE">Female (Ms. / Daughter / she)</option>
                <option value="OTHER">Other (Neutral)</option>
              </select>
            </div>
            <div>
              <label className="block mb-1.5">Class / Division</label>
              <input
                value={form.classDivision}
                onChange={(e) => setForm({ ...form, classDivision: e.target.value })}
                className="pc-input w-full px-3.5 py-2"
              />
            </div>
            <div>
              <label className="block mb-1.5">Medium of Instruction</label>
              <input
                value={form.mediumOfInstruction}
                onChange={(e) => setForm({ ...form, mediumOfInstruction: e.target.value })}
                className="pc-input w-full px-3.5 py-2"
              />
            </div>
            <div>
              <label className="block mb-1.5">Aadhaar (12 Digits, Stored Masked)</label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={12}
                pattern="\d{12}"
                title="Aadhaar number must be exactly 12 digits"
                value={form.aadhaarNumber}
                onChange={handleAadhaarChange}
                className="pc-input w-full px-3.5 py-2"
              />
            </div>
          </div>

          <div>
            <label className="block mb-1.5">Student Photograph (PNG/JPEG, max 1 MB)</label>
            <input
              type="file"
              accept="image/png,image/jpeg"
              onChange={handlePhotoUpload}
              className="pc-input w-full px-3.5 py-2 text-xs"
            />
          </div>

          <div>
            <label className="block mb-1.5">Remarks (Optional)</label>
            <input
              value={form.remarks}
              onChange={(e) => setForm({ ...form, remarks: e.target.value })}
              className="pc-input w-full px-3.5 py-2"
            />
          </div>

<<<<<<< HEAD
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block mb-1.5">Issuer Name</label>
              <input
                required
                value={form.issuerName}
                onChange={(e) => setForm({ ...form, issuerName: e.target.value })}
                className="pc-input w-full px-3.5 py-2"
              />
            </div>
            <div>
              <label className="block mb-1.5">Issuer Designation</label>
              <input
                required
                value={form.issuerDesignation}
                onChange={(e) => setForm({ ...form, issuerDesignation: e.target.value })}
                className="pc-input w-full px-3.5 py-2"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || !templateId || !holderId}
            className="pc-btn pc-btn-coral w-full py-3 text-sm disabled:opacity-60"
          >
            {submitting ? 'Signing & Issuing Credential...' : 'Issue Certificate'}
          </button>
=======
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={previewing || !templateId}
              onClick={handlePreviewPdf}
              className="pc-btn pc-btn-secondary flex-1 py-3 text-sm disabled:opacity-60"
            >
              {previewing ? 'Generating Preview PDF...' : 'Preview Official PDF'}
            </button>
            <button
              type="submit"
              disabled={submitting || !templateId || !holderId}
              className="pc-btn pc-btn-coral flex-1 py-3 text-sm disabled:opacity-60"
            >
              {submitting ? 'Signing & Issuing Credential...' : 'Issue Signed Verifiable Credential'}
            </button>
          </div>
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
        </div>

        <div className="space-y-3 xl:sticky xl:top-24">
          <span className="font-display text-sm font-bold text-[#0D2B2C] block px-1">
            Certificate Issuance Preview
          </span>
          <CertificatePreview
            config={{
              ...(selectedTemplate?.template_configuration || {}),
              institutionName: selectedTemplate?.template_configuration?.institutionName || institution?.institution_name,
              autonomousStatus: selectedTemplate?.template_configuration?.autonomousStatus || institution?.autonomous_status,
              accreditationInfo: selectedTemplate?.template_configuration?.accreditationInfo || institution?.accreditation_info,
              affiliatedUniversity: selectedTemplate?.template_configuration?.affiliatedUniversity || institution?.affiliated_university,
              institutionAddress: selectedTemplate?.template_configuration?.institutionAddress || institution?.address,
              pincode: selectedTemplate?.template_configuration?.pincode || institution?.pincode,
              institutionLogo: selectedTemplate?.template_configuration?.institutionLogo || institution?.logo_reference,
              institutionEmblem: selectedTemplate?.template_configuration?.institutionEmblem || institution?.emblem_reference,
              controllerSignature: selectedTemplate?.template_configuration?.controllerSignature || institution?.controller_signature_reference,
              principalSignature: selectedTemplate?.template_configuration?.principalSignature || institution?.principal_signature_reference,
              officialSealLeft: selectedTemplate?.template_configuration?.officialSealLeft || institution?.official_seal_left_reference,
              officialSealRight: selectedTemplate?.template_configuration?.officialSealRight || institution?.official_seal_right_reference,
              validityMonths: form.validityMonths,
              issuerName: form.issuerName || selectedTemplate?.template_configuration?.issuerName,
              issuerDesignation: form.issuerDesignation || selectedTemplate?.template_configuration?.issuerDesignation,
            }}
            student={{
              ...form,
              aadhaarMasked: form.aadhaarNumber.length === 12
                ? `XXXX-XXXX-${form.aadhaarNumber.slice(-4)}`
                : '',
            }}
          />
        </div>
      </form>
      )}
    </div>
  );
}
