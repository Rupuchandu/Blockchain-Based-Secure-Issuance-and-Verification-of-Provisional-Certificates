import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api';
import { Modal } from '../common/Modal';
import { StatusBadge } from '../common/StatusBadge';
import { AlertBanner } from '../common/Toast';
import { CertificatePreview } from './CertificatePreview';

export function TemplatePreviewModal({ template, onClose }) {
  const [viewMode, setViewMode] = useState('layout'); // layout | pdf
  const [institution, setInstitution] = useState(null);
  const [pdfBlobUrl, setPdfBlobUrl] = useState('');
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState('');

  const clearPdfUrl = useCallback(() => {
    setPdfBlobUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return '';
    });
  }, []);

  useEffect(() => {
    if (!template) {
      setViewMode('layout');
      setPdfError('');
      clearPdfUrl();
      return;
    }
    api
      .get('/users/institution')
      .then((res) => setInstitution(res.data?.institution || null))
      .catch(() => {});
  }, [template, clearPdfUrl]);

  useEffect(() => () => clearPdfUrl(), [clearPdfUrl]);

  const loadPdfPreview = async () => {
    if (!template) return;
    setViewMode('pdf');
    if (pdfBlobUrl) return;
    setPdfLoading(true);
    setPdfError('');
    try {
      const cfg = template.template_configuration || {};
      const blob = await api.post(`/templates/${template.id}/preview`, {
        studentName: 'Sample Student Name',
        fatherName: 'Sample Father Name',
        motherName: 'Sample Mother Name',
        gender: 'UNSPECIFIED',
        rollNumber: 'SAMPLE-HT-0001',
        registrationNumber: 'SAMPLE-REG-0001',
        degree: 'B.TECH',
        branch: 'Computer Science & Engineering',
        examMonth: 'July',
        examYear: 2026,
        classDivision: 'First Class',
        mediumOfInstruction: 'English',
        cgpa: 8.5,
        pcNumber: 'PREVIEW',
        issueDate: new Date().toISOString().slice(0, 10),
        validityMonths: cfg.validityMonths ?? 12,
      });
      setPdfBlobUrl(URL.createObjectURL(blob));
    } catch (err) {
      setPdfError(err.message || 'Unable to render PDF preview.');
    } finally {
      setPdfLoading(false);
    }
  };

  if (!template) return null;

  const cfg = template.template_configuration || {};
  const mergedConfig = {
    ...cfg,
    institutionName: cfg.institutionName || institution?.institution_name || '',
    autonomousStatus: cfg.autonomousStatus ?? institution?.autonomous_status ?? '(AUTONOMOUS)',
    accreditationInfo: cfg.accreditationInfo || institution?.accreditation_info || '',
    affiliatedUniversity: cfg.affiliatedUniversity || institution?.affiliated_university || '',
    institutionAddress: cfg.institutionAddress || institution?.address || '',
    pincode: cfg.pincode || institution?.pincode || '',
    institutionLogo: cfg.institutionLogo || institution?.logo_reference || '',
    institutionEmblem: cfg.institutionEmblem || institution?.emblem_reference || '',
    controllerSignature: cfg.controllerSignature || institution?.controller_signature_reference || '',
    principalSignature: cfg.principalSignature || institution?.principal_signature_reference || '',
    officialSealLeft: cfg.officialSealLeft || institution?.official_seal_left_reference || '',
    officialSealRight: cfg.officialSealRight || institution?.official_seal_right_reference || '',
  };

  return (
    <Modal
      open={Boolean(template)}
      onClose={onClose}
      title={`Template — ${template.template_name}`}
      maxWidth="max-w-4xl"
    >
      <div className="space-y-4">
        {/* View Switcher & Status */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-[12px] border border-[#D6E5E0] p-1 bg-[#EEF5F2]">
            <button
              type="button"
              onClick={() => setViewMode('layout')}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-[9px] transition ${
                viewMode === 'layout' ? 'bg-[#0D3B3D] text-white shadow-sm' : 'text-[#5F7A78] hover:text-[#0D2B2C]'
              }`}
            >
              Certificate Layout
            </button>
            <button
              type="button"
              onClick={loadPdfPreview}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-[9px] transition ${
                viewMode === 'pdf' ? 'bg-[#0D3B3D] text-white shadow-sm' : 'text-[#5F7A78] hover:text-[#0D2B2C]'
              }`}
            >
              Official PDF View
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-mono font-semibold text-[#5F7A78]">v{template.version}</span>
            <StatusBadge value={template.status} />
          </div>
        </div>

        {pdfError && <AlertBanner type="error" message={pdfError} onDismiss={() => setPdfError('')} />}

        {viewMode === 'layout' ? (
          <>
            <CertificatePreview config={mergedConfig} />
            <div className="bg-[#EEF5F2] border border-[#D6E5E0] rounded-[14px] p-4 text-xs grid grid-cols-1 sm:grid-cols-3 gap-3 text-[#0D2B2C]">
              <div>
                <span className="text-[#5F7A78] block">Template Name</span>
                <span className="font-semibold">{template.template_name}</span>
              </div>
              <div>
                <span className="text-[#5F7A78] block">Validity Period</span>
                <span className="font-semibold">
                  {Number(cfg.validityMonths ?? 12) > 0 ? `${cfg.validityMonths ?? 12} Months` : 'No Expiration'}
                </span>
              </div>
              <div>
                <span className="text-[#5F7A78] block">Signatory</span>
                <span className="font-semibold">
                  {cfg.issuerName || '—'} ({cfg.issuerDesignation || 'Controller of Examinations'})
                </span>
              </div>
            </div>
          </>
        ) : pdfLoading ? (
          <div className="h-[65vh] flex items-center justify-center bg-[#EEF5F2] rounded-[14px] text-sm text-[#5F7A78]">
            Rendering official PDF preview...
          </div>
        ) : pdfBlobUrl ? (
          <iframe
            src={pdfBlobUrl}
            title={`Template PDF ${template.template_name}`}
            className="w-full h-[68vh] rounded-[14px] border border-[#D6E5E0] bg-white"
          />
        ) : null}

        <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
          {template.status === 'ACTIVE' && (
            <Link to="/issuer/issue" onClick={onClose} className="pc-btn pc-btn-secondary px-4 py-2 text-xs">
              Issue Certificate
            </Link>
          )}
          <Link
            to={`/issuer/templates/${template.id}/edit`}
            onClick={onClose}
            className="pc-btn pc-btn-teal px-4 py-2 text-xs"
          >
            Edit Template
          </Link>
          <button type="button" onClick={onClose} className="pc-btn pc-btn-coral px-4 py-2 text-xs">
            Close
          </button>
        </div>
      </div>
    </Modal>
  );
}
