import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../../services/api';
import { CertificatePreview } from '../../components/certificates/CertificatePreview';
import { AlertBanner } from '../../components/common/Toast';
import { Modal } from '../../components/common/Modal';
import { PageHeader } from '../../components/common/DashboardPrimitives';

const DEFAULT_CONFIG = {
  certificateTitle: 'Provisional Degree Certificate',
  institutionName: 'National Institute of Technology',
  institutionAddress: 'Academic Campus, Sector 12, Tech City 560001',
  institutionLogo: '',
  issuerName: 'Prof. Anita Sharma',
  issuerDesignation: 'Controller of Examinations',
  signatureLabel: 'Controller of Examinations',
  validityMonths: 12,
  description:
    'This is to certify that the above-named candidate has fulfilled all academic requirements prescribed by the Senate for the award of the degree pending official convocation.',
  accentColor: '#0D3B3D',
  fields: [
    'studentName',
    'rollNumber',
    'registrationNumber',
    'degree',
    'branch',
    'academicYear',
    'graduationYear',
    'cgpa',
    'issuanceDate',
    'validityPeriod',
  ],
};

export function TemplateEditorPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [templateName, setTemplateName] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState('ACTIVE');
  const [config, setConfig] = useState(DEFAULT_CONFIG);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [previewOpen, setPreviewOpen] = useState(false);

  useEffect(() => {
    if (!isEdit) return;
    api
      .get(`/templates/${id}`)
      .then((res) => {
        const t = res.data.template;
        setTemplateName(t.template_name || '');
        setDescription(t.description || '');
        setStatus(t.status || 'ACTIVE');
        const loadedCfg = t.template_configuration || {};
        setConfig({
          ...DEFAULT_CONFIG,
          ...loadedCfg,
          accentColor:
            loadedCfg.accentColor && loadedCfg.accentColor !== '#2563EB'
              ? loadedCfg.accentColor
              : '#0D3B3D',
        });
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id, isEdit]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = {
        templateName,
        description,
        status,
        templateConfiguration: {
          ...config,
          validityMonths: Number(config.validityMonths),
        },
      };
      if (isEdit) {
        await api.put(`/templates/${id}`, payload);
      } else {
        await api.post('/templates', payload);
      }
      navigate('/issuer/templates');
    } catch (err) {
      setError(err.message || 'Unable to save template.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="card-surface p-8 text-sm text-[#5F7A78]">Loading template editor...</div>;
  }

  return (
    <div className="space-y-[18px]">
      <PageHeader
        title={isEdit ? 'Edit Certificate Template' : 'Create Certificate Template'}
        description="Configure academic fields and branding on the left while inspecting the live certificate preview on the right."
      />

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 xl:grid-cols-2 gap-[18px] items-start">
        <div className="card-surface p-6 space-y-5">
          <div className="space-y-4">
            <h3 className="font-display text-[17px] font-bold text-[#0D2B2C] border-b border-[#D6E5E0] pb-2">
              Template Configuration
            </h3>
            <div>
              <label className="block mb-1.5">Template Name</label>
              <input
                required
                value={templateName}
                onChange={(e) => setTemplateName(e.target.value)}
                placeholder="e.g. B.Tech Provisional Degree Certificate"
                className="pc-input w-full px-3.5 py-2"
              />
            </div>
            <div>
              <label className="block mb-1.5">Template Description</label>
              <input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Internal description for examination cell staff"
                className="pc-input w-full px-3.5 py-2"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block mb-1.5">Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="pc-input w-full px-3.5 py-2"
                >
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="DRAFT">DRAFT</option>
                </select>
              </div>
              <div>
                <label className="block mb-1.5">Validity Period (Months)</label>
                <input
                  type="number"
                  min="0"
                  max="120"
                  value={config.validityMonths}
                  onChange={(e) => setConfig({ ...config, validityMonths: e.target.value })}
                  className="pc-input w-full px-3.5 py-2"
                />
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <h3 className="font-display text-[17px] font-bold text-[#0D2B2C] border-b border-[#D6E5E0] pb-2">
              Branding & Institutional Details
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block mb-1.5">Institution Name</label>
                <input
                  required
                  value={config.institutionName}
                  onChange={(e) => setConfig({ ...config, institutionName: e.target.value })}
                  className="pc-input w-full px-3.5 py-2"
                />
              </div>
              <div>
                <label className="block mb-1.5">Accent Color</label>
                <input
                  type="color"
                  value={config.accentColor}
                  onChange={(e) => setConfig({ ...config, accentColor: e.target.value })}
                  className="pc-input w-full h-10 p-1"
                />
              </div>
            </div>
            <div>
              <label className="block mb-1.5">Institution Address</label>
              <input
                value={config.institutionAddress}
                onChange={(e) => setConfig({ ...config, institutionAddress: e.target.value })}
                className="pc-input w-full px-3.5 py-2"
              />
            </div>
          </div>

          <div className="space-y-4">
            <h3 className="font-display text-[17px] font-bold text-[#0D2B2C] border-b border-[#D6E5E0] pb-2">
              Certificate Content & Signatory
            </h3>
            <div>
              <label className="block mb-1.5">Certificate Title</label>
              <input
                required
                value={config.certificateTitle}
                onChange={(e) => setConfig({ ...config, certificateTitle: e.target.value })}
                className="pc-input w-full px-3.5 py-2"
              />
            </div>
            <div>
              <label className="block mb-1.5">Certificate Declaration Text</label>
              <textarea
                rows={3}
                required
                value={config.description}
                onChange={(e) => setConfig({ ...config, description: e.target.value })}
                className="pc-input w-full px-3.5 py-2"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block mb-1.5">Issuer Name</label>
                <input
                  required
                  value={config.issuerName}
                  onChange={(e) => setConfig({ ...config, issuerName: e.target.value })}
                  className="pc-input w-full px-3.5 py-2"
                />
              </div>
              <div>
                <label className="block mb-1.5">Issuer Designation</label>
                <input
                  required
                  value={config.issuerDesignation}
                  onChange={(e) => setConfig({ ...config, issuerDesignation: e.target.value })}
                  className="pc-input w-full px-3.5 py-2"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="pc-btn pc-btn-coral px-5 py-2.5 text-sm disabled:opacity-60"
            >
              {saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Save Template'}
            </button>
            <button
              type="button"
              onClick={() => setPreviewOpen(true)}
              className="pc-btn pc-btn-secondary px-4 py-2.5 text-sm"
            >
              Preview
            </button>
            <button
              type="button"
              onClick={() => navigate('/issuer/templates')}
              className="px-4 py-2.5 text-sm font-semibold text-[#5F7A78] hover:text-[#0D2B2C]"
            >
              Cancel
            </button>
          </div>
        </div>

        {/* Right: Live Certificate Preview */}
        <div className="space-y-3 xl:sticky xl:top-24">
          <div className="flex items-center justify-between px-1">
            <span className="font-display text-sm font-bold text-[#0D2B2C]">Live Certificate Preview</span>
            <span className="text-xs text-[#5F7A78]">Sample Student Data</span>
          </div>
          <CertificatePreview config={config} />
        </div>
      </form>

      <Modal open={previewOpen} onClose={() => setPreviewOpen(false)} title="Full Certificate Preview" maxWidth="max-w-3xl">
        <CertificatePreview config={config} />
      </Modal>
    </div>
  );
}
