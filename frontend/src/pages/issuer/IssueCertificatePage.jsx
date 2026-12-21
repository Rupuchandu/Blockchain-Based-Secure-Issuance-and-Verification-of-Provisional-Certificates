import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, getApiBaseUrl } from '../../services/api';
import { CertificatePreview } from '../../components/certificates/CertificatePreview';
import { AlertBanner } from '../../components/common/Toast';
import { PageHeader } from '../../components/common/DashboardPrimitives';

export function IssueCertificatePage() {
  const navigate = useNavigate();
  const [templates, setTemplates] = useState([]);
  const [holders, setHolders] = useState([]);
  const [templateId, setTemplateId] = useState('');
  const [holderId, setHolderId] = useState('');
  const [form, setForm] = useState({
    studentName: '',
    fatherName: '',
    motherName: '',
    gender: 'UNSPECIFIED',
    aadhaarNumber: '',
    photoReference: '',
    rollNumber: '',
    registrationNumber: '',
    degree: 'B.TECH',
    branch: 'Computer Science & Engineering',
    academicYear: '2022-2026',
    graduationYear: 2026,
    examMonth: 'July',
    examYear: 2026,
    classDivision: 'First Class',
    mediumOfInstruction: 'English',
    cgpa: '9.00',
    issueDate: new Date().toISOString().slice(0, 10),
    validityMonths: 12,
    issuerName: '',
    issuerDesignation: 'Controller of Examinations',
    remarks: '',
  });
  const [institution, setInstitution] = useState(null);
  const [idempotencyKey] = useState(() => `issue-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);
  const [submitting, setSubmitting] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    Promise.all([api.get('/templates?status=ACTIVE'), api.get('/users/holders'), api.get('/users/institution')])
      .then(([tRes, hRes, iRes]) => {
        const tList = tRes.data.items || [];
        const hList = hRes.data.items || [];
        setTemplates(tList);
        setHolders(hList);
        setInstitution(iRes.data?.institution || null);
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
            fatherName: h.father_name || '',
            motherName: h.mother_name || '',
            gender: h.gender || 'UNSPECIFIED',
            photoReference: h.photo_reference || '',
            rollNumber: h.roll_number || '',
            registrationNumber: h.registration_number || '',
            degree: h.degree || prev.degree,
            branch: h.branch || prev.branch,
            academicYear: h.academic_year || prev.academicYear,
            graduationYear: h.graduation_year || prev.graduationYear,
            examMonth: h.exam_month || prev.examMonth,
            examYear: h.exam_year || h.graduation_year || prev.examYear,
            classDivision: h.class_division || prev.classDivision,
            mediumOfInstruction: h.medium_of_instruction || prev.mediumOfInstruction,
            cgpa: h.cgpa || prev.cgpa,
          }));
        }
      })
      .catch((err) => setError(err.message));
  }, []);

  const selectedTemplate = templates.find((t) => t.id === templateId);

  const handleHolderChange = (nextId) => {
    setHolderId(nextId);
    const h = holders.find((item) => item.id === nextId);
    if (h) {
      setForm((prev) => ({
        ...prev,
        studentName: h.full_name || '',
        fatherName: h.father_name || '',
        motherName: h.mother_name || '',
        gender: h.gender || 'UNSPECIFIED',
        photoReference: h.photo_reference || '',
        rollNumber: h.roll_number || '',
        registrationNumber: h.registration_number || '',
        degree: h.degree || prev.degree,
        branch: h.branch || prev.branch,
        academicYear: h.academic_year || prev.academicYear,
        graduationYear: h.graduation_year || prev.graduationYear,
        examMonth: h.exam_month || prev.examMonth,
        examYear: h.exam_year || h.graduation_year || prev.examYear,
        classDivision: h.class_division || prev.classDivision,
        mediumOfInstruction: h.medium_of_instruction || prev.mediumOfInstruction,
        cgpa: h.cgpa || prev.cgpa,
      }));
    }
  };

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

  const handlePreviewPdf = async () => {
    if (!templateId) return;
    setPreviewing(true);
    setError('');
    try {
      const digits = String(form.aadhaarNumber || '').replace(/\D/g, '');
      const aadhaarMasked = digits.length >= 4 ? `XXXX-XXXX-${digits.slice(-4)}` : '';
      const blob = await api.post(`/templates/${templateId}/preview`, {
        ...form,
        aadhaarMasked,
        graduationYear: Number(form.graduationYear),
        examYear: Number(form.examYear || form.graduationYear),
        cgpa: Number(form.cgpa),
      });
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank', 'noopener,noreferrer');
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (err) {
      setError(err.message || 'Unable to generate preview PDF.');
    } finally {
      setPreviewing(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setSuccess('');
    try {
      const res = await api.post('/credentials/issue', {
        templateId,
        holderId,
        ...form,
        graduationYear: Number(form.graduationYear),
        examYear: Number(form.examYear || form.graduationYear),
        cgpa: Number(form.cgpa),
        validityMonths: Number(form.validityMonths),
        idempotencyKey,
      });
      setSuccess(
        `Provisional Certificate ${res.data.credential.credential_identifier} issued${
          res.data.simulated ? ' (Development Simulated Adapter)' : ''
        }!`
      );
      setTimeout(() => navigate('/issuer/credentials'), 1200);
    } catch (err) {
      setError(err.message || 'Credential issuance failed.');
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

      <form onSubmit={handleSubmit} className="grid grid-cols-1 xl:grid-cols-2 gap-[18px] items-start">
        <div className="card-surface p-6 space-y-4">
          <div>
            <label className="block mb-1.5">Active Certificate Template</label>
            <select
              required
              value={templateId}
              onChange={(e) => setTemplateId(e.target.value)}
              className="pc-input w-full px-3.5 py-2"
            >
              {templates.length === 0 && <option value="">No active templates available</option>}
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.template_name} (v{t.version})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block mb-1.5">Enrolled Student (Holder DID)</label>
            <select
              required
              value={holderId}
              onChange={(e) => handleHolderChange(e.target.value)}
              className="pc-input w-full px-3.5 py-2"
            >
              {holders.length === 0 && <option value="">No enrolled holders available</option>}
              {holders.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.full_name} ({h.email})
                </option>
              ))}
            </select>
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
                placeholder="Parent / Guardian"
                className="pc-input w-full px-3.5 py-2"
              />
            </div>
            <div>
              <label className="block mb-1.5">Mother's Name</label>
              <input
                value={form.motherName}
                onChange={(e) => setForm({ ...form, motherName: e.target.value })}
                placeholder="Parent / Guardian"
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
                placeholder="First Class with Distinction"
                className="pc-input w-full px-3.5 py-2"
              />
            </div>
            <div>
              <label className="block mb-1.5">Examination Month</label>
              <input
                value={form.examMonth}
                onChange={(e) => setForm({ ...form, examMonth: e.target.value })}
                placeholder="July"
                className="pc-input w-full px-3.5 py-2"
              />
            </div>
            <div>
              <label className="block mb-1.5">Examination Year</label>
              <input
                type="number"
                value={form.examYear}
                onChange={(e) => setForm({ ...form, examYear: e.target.value })}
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
              <label className="block mb-1.5">Aadhaar (Optional, Stored Masked)</label>
              <input
                value={form.aadhaarNumber}
                onChange={(e) => setForm({ ...form, aadhaarNumber: e.target.value })}
                placeholder="Masked to XXXX-XXXX-1234"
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
              placeholder="First Class with Distinction"
              className="pc-input w-full px-3.5 py-2"
            />
          </div>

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
              aadhaarMasked: String(form.aadhaarNumber || '').replace(/\D/g, '').length >= 4
                ? `XXXX-XXXX-${String(form.aadhaarNumber).replace(/\D/g, '').slice(-4)}`
                : '',
            }}
          />
        </div>
      </form>
    </div>
  );
}
