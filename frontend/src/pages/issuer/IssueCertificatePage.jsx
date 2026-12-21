import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../services/api';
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
    rollNumber: '',
    registrationNumber: '',
    degree: 'Bachelor of Technology',
    branch: 'Computer Science & Engineering',
    academicYear: '2022-2026',
    graduationYear: 2026,
    cgpa: '9.00',
    issueDate: new Date().toISOString().slice(0, 10),
    validityMonths: 12,
    issuerName: '',
    issuerDesignation: 'Controller of Examinations',
    remarks: '',
  });
  const [idempotencyKey] = useState(() => `issue-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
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
            rollNumber: h.roll_number || '',
            registrationNumber: h.registration_number || '',
            degree: h.degree || prev.degree,
            branch: h.branch || prev.branch,
            academicYear: h.academic_year || prev.academicYear,
            graduationYear: h.graduation_year || prev.graduationYear,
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
        rollNumber: h.roll_number || '',
        registrationNumber: h.registration_number || '',
        degree: h.degree || prev.degree,
        branch: h.branch || prev.branch,
        academicYear: h.academic_year || prev.academicYear,
        graduationYear: h.graduation_year || prev.graduationYear,
        cgpa: h.cgpa || prev.cgpa,
      }));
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

          <button
            type="submit"
            disabled={submitting || !templateId || !holderId}
            className="pc-btn pc-btn-coral w-full py-3 text-sm disabled:opacity-60"
          >
            {submitting ? 'Signing & Issuing Credential...' : 'Issue Signed Verifiable Credential'}
          </button>
        </div>

        <div className="space-y-3 xl:sticky xl:top-24">
          <span className="font-display text-sm font-bold text-[#0D2B2C] block px-1">
            Certificate Issuance Preview
          </span>
          <CertificatePreview
            config={{
              ...(selectedTemplate?.template_configuration || {}),
              validityMonths: form.validityMonths,
              issuerName: form.issuerName || selectedTemplate?.template_configuration?.issuerName,
              issuerDesignation: form.issuerDesignation || selectedTemplate?.template_configuration?.issuerDesignation,
            }}
            student={form}
          />
        </div>
      </form>
    </div>
  );
}
