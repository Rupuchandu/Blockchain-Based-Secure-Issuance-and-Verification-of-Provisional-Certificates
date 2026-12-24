import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../../services/api';
import { DataTable } from '../../components/common/DataTable';
import { StatusBadge } from '../../components/common/StatusBadge';
import { AlertBanner } from '../../components/common/Toast';
import { ConfirmDialog } from '../../components/common/Modal';
import { PageHeader, SectionCard } from '../../components/common/DashboardPrimitives';
import { FailureDistributionChart, IssuanceTrendChart, VerificationActivityChart } from '../../components/charts/Charts';
import { IconTrash } from '../../components/common/Icons';

export function AdminAnalyticsPage() {
  const [dash, setDash] = useState(null);
  const [audit, setAudit] = useState({ items: [], total: 0, page: 1, limit: 15 });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
<<<<<<< HEAD
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [busy, setBusy] = useState(false);
=======
  const [confirmClearAudit, setConfirmClearAudit] = useState(false);
  const [clearingAudit, setClearingAudit] = useState(false);
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5

  const loadAnalytics = useCallback(() => {
    setLoading(true);
    Promise.all([api.get('/dashboard/admin?range=90'), api.get(`/logs/audit?page=${page}&limit=15`)])
      .then(([dRes, aRes]) => {
        setDash(dRes.data);
        setAudit(aRes.data);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [page]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

<<<<<<< HEAD
  const handleDeleteAudit = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    setError('');
    try {
      await api.delete(`/logs/audit/${deleteTarget.id}`);
      const deletedId = deleteTarget.id;
      setAudit((prev) => ({
        ...prev,
        items: prev.items.filter((item) => item.id !== deletedId),
        total: Math.max(0, prev.total - 1),
      }));
      setSuccess('Audit log entry deleted.');
      setDeleteTarget(null);
      loadAnalytics();
    } catch (err) {
      setError(err.message || 'Unable to delete audit log entry.');
    } finally {
      setBusy(false);
=======
  const handleClearAuditLogs = async () => {
    setClearingAudit(true);
    setError('');
    setSuccess('');
    try {
      const res = await api.delete('/logs/audit');
      setSuccess(`Removed ${res.data?.deletedCount ?? 0} security audit log record(s).`);
      setConfirmClearAudit(false);
      setPage(1);
      loadAnalytics();
    } catch (err) {
      setError(err.message);
    } finally {
      setClearingAudit(false);
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
    }
  };

  return (
    <div className="space-y-[18px]">
      <PageHeader
        title="Reports, Analytics & Audit Trail"
        description="90-day credential analytics and immutable security audit log."
      />

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}
      {success && <AlertBanner type="success" message={success} onDismiss={() => setSuccess('')} />}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-[18px]">
        <SectionCard title="Verification Outcomes (90d)">
          <VerificationActivityChart data={dash?.verificationActivity || []} />
        </SectionCard>
        <SectionCard title="Issuance Volume (90d)">
          <IssuanceTrendChart data={dash?.issuanceTrend || []} />
        </SectionCard>
      </div>

      <SectionCard title="Failure Category Breakdown">
        <FailureDistributionChart data={dash?.failureDistribution || []} />
      </SectionCard>

      <div className="card-surface overflow-hidden">
        <div className="px-6 py-5 border-b border-[#D6E5E0] flex items-center justify-between gap-3 flex-wrap">
          <h3 className="font-display text-[17px] font-bold text-[#0D2B2C]">Immutable Security Audit Log</h3>
          <button
            type="button"
            disabled={audit.total === 0}
            onClick={() => setConfirmClearAudit(true)}
            className="pc-btn px-4 py-2 text-xs bg-[#FFE6DF] text-[#C2401F] border border-[#FF6B4A]/40 hover:bg-[#FFD4C8] disabled:opacity-50"
          >
            Remove All Audit Logs
          </button>
        </div>
        <DataTable
          loading={loading}
          rows={audit.items}
          pagination={{ page: audit.page, limit: audit.limit, total: audit.total }}
          onPageChange={setPage}
          columns={[
            {
              key: 'action',
              label: 'Action',
              render: (r) => <span className="font-mono text-xs font-semibold">{r.action}</span>,
            },
            { key: 'email', label: 'Actor', render: (r) => r.email || 'System' },
            { key: 'resource_type', label: 'Resource' },
            { key: 'result', label: 'Result', render: (r) => <StatusBadge value={r.result} /> },
            {
              key: 'created_at',
              label: 'Timestamp (UTC)',
              render: (r) => new Date(r.created_at).toLocaleString(),
            },
            {
              key: 'actions',
              label: 'Actions',
              render: (r) => (
                <button
                  type="button"
                  title="Delete entry"
                  aria-label={`Delete audit log ${r.action}`}
                  onClick={() => setDeleteTarget(r)}
                  className="text-[#C2401F] hover:text-[#9E3017] p-1 rounded-md"
                >
                  <IconTrash className="w-4 h-4" />
                </button>
              ),
            },
          ]}
        />
      </div>

      <ConfirmDialog
<<<<<<< HEAD
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteAudit}
        loading={busy}
        danger
        title="Delete Audit Log Entry"
        message={`Delete this audit log entry (${deleteTarget?.action || ''})? It will no longer be displayed.`}
        confirmLabel="Delete"
=======
        open={confirmClearAudit}
        onClose={() => setConfirmClearAudit(false)}
        onConfirm={handleClearAuditLogs}
        loading={clearingAudit}
        danger
        title="Remove All Security Audit Logs"
        message={`This will permanently remove all ${audit.total} security audit log records. Continue?`}
        confirmLabel="Remove All"
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
      />
    </div>
  );
}

export function AdminSettingsPage() {
  const [institution, setInstitution] = useState(null);
  const [profile, setProfile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    Promise.all([api.get('/users/institution'), api.get('/auth/profile')])
      .then(([iRes, pRes]) => {
        setInstitution(iRes.data.institution);
        setProfile(pRes.data.profile);
      })
      .catch((err) => setError(err.message));
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const res = await api.patch('/users/institution', {
        institutionName: institution.institution_name,
        autonomousStatus: institution.autonomous_status,
        accreditationInfo: institution.accreditation_info,
        affiliatedUniversity: institution.affiliated_university,
        address: institution.address,
        pincode: institution.pincode,
        logoReference: institution.logo_reference,
        emblemReference: institution.emblem_reference,
        controllerSignatureReference: institution.controller_signature_reference,
        principalSignatureReference: institution.principal_signature_reference,
        officialSealLeftReference: institution.official_seal_left_reference,
        officialSealRightReference: institution.official_seal_right_reference,
        issuerDid: institution.issuer_did,
        status: institution.status,
      });
      setInstitution(res.data.institution);
      setSuccess('Institutional settings updated.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-[18px] max-w-4xl">
      <PageHeader
        title="Institutional Settings & Admin Profile"
        description="Configure institutional identity metadata and inspect your enrolled DID."
      />

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}
      {success && <AlertBanner type="success" message={success} onDismiss={() => setSuccess('')} />}

      {institution && (
        <form onSubmit={handleSave} className="card-surface p-6 space-y-4">
          <h3 className="font-display text-[17px] font-bold text-[#0D2B2C]">Institution Metadata</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block mb-1.5">Institution Name</label>
              <input
                required
                value={institution.institution_name || ''}
                onChange={(e) => setInstitution({ ...institution, institution_name: e.target.value })}
                className="pc-input w-full px-3.5 py-2"
              />
            </div>
            <div>
              <label className="block mb-1.5">Institution Code</label>
              <input
                disabled
                value={institution.institution_code || ''}
                className="pc-input w-full px-3.5 py-2 bg-[#EEF5F2] text-[#5F7A78]"
              />
            </div>
          </div>
          <div>
            <label className="block mb-1.5">Institution Address</label>
            <input
              value={institution.address || ''}
              onChange={(e) => setInstitution({ ...institution, address: e.target.value })}
              className="pc-input w-full px-3.5 py-2"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block mb-1.5">Autonomous Status</label>
              <input
                value={institution.autonomous_status || ''}
                onChange={(e) => setInstitution({ ...institution, autonomous_status: e.target.value })}
                placeholder="(AUTONOMOUS)"
                className="pc-input w-full px-3.5 py-2"
              />
            </div>
            <div>
              <label className="block mb-1.5">Pincode</label>
              <input
                value={institution.pincode || ''}
                onChange={(e) => setInstitution({ ...institution, pincode: e.target.value })}
                placeholder="524004"
                className="pc-input w-full px-3.5 py-2"
              />
            </div>
            <div>
              <label className="block mb-1.5">Affiliated University</label>
              <input
                value={institution.affiliated_university || ''}
                onChange={(e) => setInstitution({ ...institution, affiliated_university: e.target.value })}
                placeholder="JNTUA, Ananthapuramu"
                className="pc-input w-full px-3.5 py-2"
              />
            </div>
          </div>
          <div>
            <label className="block mb-1.5">Accreditation / Approval Line</label>
            <input
              value={institution.accreditation_info || ''}
              onChange={(e) => setInstitution({ ...institution, accreditation_info: e.target.value })}
              placeholder="(Approved by AICTE, Accredited by NAAC...)"
              className="pc-input w-full px-3.5 py-2"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
            {[
              ['logo_reference', 'College Logo (PNG/JPG)'],
              ['emblem_reference', 'University Emblem (PNG/JPG)'],
              ['controller_signature_reference', 'CoE Signature (PNG/JPG)'],
              ['principal_signature_reference', 'Principal Signature (PNG/JPG)'],
              ['official_seal_left_reference', 'Official Seal Left (PNG/JPG)'],
              ['official_seal_right_reference', 'CoE Stamp Right (PNG/JPG)'],
            ].map(([field, label]) => (
              <div key={field} className="space-y-1">
                <label className="block text-xs">{label}</label>
                <input
                  type="file"
                  accept="image/png,image/jpeg"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    if (file.size > 1024 * 1024) {
                      setError(`${label} must be smaller than 1 MB.`);
                      return;
                    }
                    const reader = new FileReader();
                    reader.onload = () => setInstitution((prev) => ({ ...prev, [field]: String(reader.result || '') }));
                    reader.readAsDataURL(file);
                  }}
                  className="pc-input w-full px-2 py-1.5 text-[11px]"
                />
                {institution[field] && (
                  <span className="text-[10px] font-semibold text-[#0B7A60] block">Asset loaded</span>
                )}
              </div>
            ))}
          </div>
          <div>
            <label className="block mb-1.5">Institutional Issuer DID</label>
            <input
              value={institution.issuer_did || ''}
              onChange={(e) => setInstitution({ ...institution, issuer_did: e.target.value })}
              className="pc-input w-full px-3.5 py-2 font-mono"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="pc-btn pc-btn-coral px-5 py-2.5 text-sm disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save Institutional Settings'}
          </button>
        </form>
      )}

      {profile && (
        <SectionCard title="Administrator Identity Profile">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div className="p-3.5 rounded-[14px] bg-[#EEF5F2] border border-[#D6E5E0]">
              <span className="text-xs text-[#5F7A78] block">Name</span>
              <span className="font-semibold text-[#0D2B2C]">{profile.full_name}</span>
            </div>
            <div className="p-3.5 rounded-[14px] bg-[#EEF5F2] border border-[#D6E5E0]">
              <span className="text-xs text-[#5F7A78] block">Email</span>
              <span className="font-semibold text-[#0D2B2C]">{profile.email}</span>
            </div>
            <div className="p-3.5 rounded-[14px] bg-[#EEF5F2] border border-[#D6E5E0]">
              <span className="text-xs text-[#5F7A78] block">Role</span>
              <span className="font-semibold text-[#0D2B2C]">{profile.role_name}</span>
            </div>
            <div className="p-3.5 rounded-[14px] bg-[#EEF5F2] border border-[#D6E5E0]">
              <span className="text-xs text-[#5F7A78] block">DID</span>
              <span className="font-mono text-xs text-[#0D2B2C] break-all">{profile.did}</span>
            </div>
          </div>
        </SectionCard>
      )}
    </div>
  );
}
