import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api';
import { AlertBanner, StatCard } from '../../components/common/Toast';
import { DashboardHeroBanner, SectionCard } from '../../components/common/DashboardPrimitives';
import { StatusBadge } from '../../components/common/StatusBadge';
import { DataTable } from '../../components/common/DataTable';
import { ConfirmDialog, Modal } from '../../components/common/Modal';
import { CertificatePreview } from '../../components/certificates/CertificatePreview';
import {
  FailureDistributionChart,
  IssuanceTrendChart,
  VerificationActivityChart,
} from '../../components/charts/Charts';
import { IconAlert, IconCertificate, IconDocumentCheck, IconNetwork, IconTrash, IconUsers } from '../../components/common/Icons';

export function AdminDashboard() {
  const [range, setRange] = useState(30);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [selectedCert, setSelectedCert] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [busy, setBusy] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/dashboard/admin?range=${range}`);
      setData(res.data);
    } catch (err) {
      setError(err.message || 'Unable to load admin dashboard.');
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleViewCert = async (id) => {
    try {
      const res = await api.get(`/credentials/${id}`);
      setSelectedCert(res.data.credential);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    setError('');
    try {
      await api.delete(`/credentials/${deleteTarget.id}`);
      const deletedId = deleteTarget.id;
      const identifier = deleteTarget.credential_identifier;
      setData((prev) => prev ? {
        ...prev,
        recentCertificates: (prev.recentCertificates || []).filter((item) => item.id !== deletedId),
      } : prev);
      setSuccess(`Certificate ${identifier} was deleted.`);
      setDeleteTarget(null);
      await loadDashboard();
    } catch (err) {
      setError(err.message || 'Unable to delete certificate.');
    } finally {
      setBusy(false);
    }
  };

  const stats = data?.stats || {};
  const network = data?.networkStatus || {};

  return (
    <div className="space-y-[18px]">
      {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}
      {success && <AlertBanner type="success" message={success} onDismiss={() => setSuccess('')} />}

      <DashboardHeroBanner
        badge="BCovrin Test Network • Hyperledger Indy Infrastructure"
        title="Welcome back, Admin"
        description="Manage users, monitor academic credentials and maintain secure verification operations across the institution."
        actions={
          <>
            <Link to="/admin/users" className="pc-btn pc-btn-coral px-5 py-2.5 text-sm inline-flex items-center">
              Manage Users
            </Link>
            <Link
              to="/admin/verification-logs"
              className="pc-btn px-5 py-2.5 text-sm bg-[#145457] text-[#CFE9E2] border border-[#7FD8C4]/30 hover:bg-[#196669] inline-flex items-center"
            >
              View Verification Logs
            </Link>
          </>
        }
      />

      {/* Four Summary Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-[18px]">
        <StatCard
          index={0}
          title="Total Certificates"
          value={stats.total_certificates}
          subtitle="Issued & tracked records"
          icon={<IconCertificate className="w-5 h-5" />}
          accent="teal"
        />
        <StatCard
          index={1}
          title="Verified Certificates"
          value={stats.verified_certificates}
          subtitle="Successful cryptographic checks"
          icon={<IconDocumentCheck className="w-5 h-5" />}
          accent="green"
        />
        <StatCard
          index={2}
          title="Failed Verifications"
          value={stats.failed_verifications}
          subtitle="Logged anomalies & failures"
          icon={<IconAlert className="w-5 h-5" />}
          accent="coral"
        />
        <StatCard
          index={3}
          title="Total Users"
          value={stats.total_users}
          subtitle="Enrolled accounts across roles"
          icon={<IconUsers className="w-5 h-5" />}
          accent="mint"
        />
      </div>

      {/* Analytics + BCovrin Network Status */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-[18px]">
        <SectionCard
          className="xl:col-span-2 space-y-5"
          title="Verification & Issuance Analytics"
          subtitle="Real-time activity across BCovrin credential operations"
          action={
            <div className="inline-flex rounded-[12px] border border-[#D6E5E0] p-1 bg-[#EEF5F2]">
              {[7, 30, 90].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setRange(d)}
                  className={`px-3 py-1 text-xs font-bold rounded-[9px] transition-all duration-200 ${
                    range === d ? 'bg-[#0D3B3D] text-white shadow-sm' : 'text-[#5F7A78] hover:text-[#0D2B2C]'
                  }`}
                >
                  {d}d
                </button>
              ))}
            </div>
          }
        >
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div>
              <h4 className="font-display text-sm font-bold text-[#0D2B2C] mb-2">Verification Activity</h4>
              <VerificationActivityChart data={data?.verificationActivity || []} />
            </div>
            <div>
              <h4 className="font-display text-sm font-bold text-[#0D2B2C] mb-2">Credential Issuance Trend</h4>
              <IssuanceTrendChart data={data?.issuanceTrend || []} />
            </div>
          </div>

          <div className="pt-4 border-t border-[#D6E5E0]">
            <h4 className="font-display text-sm font-bold text-[#0D2B2C] mb-3">
              Verification Failure Distribution ({range}d)
            </h4>
            <FailureDistributionChart data={data?.failureDistribution || []} />
          </div>
        </SectionCard>

        {/* BCovrin Network Status Card */}
        <SectionCard className="flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-[14px] bg-[#DCF5EE] text-[#0B7A60] flex items-center justify-center shrink-0">
                  <IconNetwork className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-display text-[17px] font-bold text-[#0D2B2C]">BCovrin Network</h3>
                  <p className="text-xs text-[#5F7A78] truncate">{network.networkName || 'BCovrin Test Network'}</p>
                </div>
              </div>
              <StatusBadge
                value={network.connected ? 'ACTIVE' : network.simulated ? 'SIMULATED' : 'UNAVAILABLE'}
                label={network.statusLabel || 'Checking...'}
              />
            </div>

            <div className="space-y-2.5 text-xs bg-[#EEF5F2] border border-[#D6E5E0] rounded-[16px] p-4">
              <div className="flex justify-between gap-2">
                <span className="text-[#5F7A78]">Integration Mode</span>
                <span className="font-bold text-[#0D2B2C]">{network.integrationMode || 'real'}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#5F7A78]">IDS Infrastructure</span>
                <span className="font-bold text-[#0D2B2C]">
                  {network.infrastructureAvailable ? 'Available' : 'Unavailable'}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#5F7A78]">Last Connectivity Check</span>
                <span className="font-mono text-[#0D2B2C]">
                  {network.lastCheckedAt ? new Date(network.lastCheckedAt).toLocaleTimeString() : '—'}
                </span>
              </div>
              <div className="pt-2 border-t border-[#D6E5E0]">
                <span className="text-[#5F7A78] block mb-1">Last Ledger Operation Reference</span>
                <span className="font-mono text-[11px] text-[#0D2B2C] break-all">
                  {network.latestLedgerOperation?.ledger_reference || 'No ledger operations recorded yet'}
                </span>
              </div>
            </div>

            {network.notice && (
              <p className="text-xs text-[#C2401F] bg-[#FFE6DF] border border-[#FF6B4A]/35 rounded-[12px] p-3 font-medium">
                {network.notice}
              </p>
            )}
          </div>

          <Link
            to="/admin/network"
            className="pc-btn pc-btn-secondary w-full text-center py-2.5 text-sm inline-flex items-center justify-center"
          >
            Inspect Network & Ledger Records
          </Link>
        </SectionCard>
      </div>

      {/* Recent Certificates Table */}
      <div className="card-surface overflow-hidden">
        <div className="px-6 py-5 border-b border-[#D6E5E0] flex items-center justify-between">
          <div>
            <h3 className="font-display text-[17px] font-bold text-[#0D2B2C]">Recent Provisional Certificates</h3>
            <p className="text-xs text-[#5F7A78]">Latest credential issuance activity monitored by administration</p>
          </div>
          <Link to="/admin/certificates" className="text-sm font-bold text-[#0B7A60] hover:underline">
            View All
          </Link>
        </div>
        <DataTable
          loading={loading}
          rows={data?.recentCertificates || []}
          emptyTitle="No certificates issued yet"
          emptyDescription="Once examination cell issuers issue provisional certificates, they will appear here."
          columns={[
            {
              key: 'credential_identifier',
              label: 'Certificate ID',
              render: (r) => <span className="font-mono text-xs font-semibold">{r.credential_identifier}</span>,
            },
            { key: 'student_name', label: 'Student Name' },
            { key: 'degree', label: 'Degree' },
            { key: 'issuer_name', label: 'Issuer' },
            {
              key: 'issued_at',
              label: 'Issuance Date',
              render: (r) => (r.issued_at ? new Date(r.issued_at).toLocaleDateString() : '—'),
            },
            {
              key: 'credential_status',
              label: 'Status',
              render: (r) => <StatusBadge value={r.credential_status} />,
            },
            {
              key: 'actions',
              label: 'Actions',
              render: (r) => (
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => handleViewCert(r.id)}
                    className="text-xs font-bold text-[#0D3B3D] hover:text-[#0B7A60] hover:underline"
                  >
                    Inspect
                  </button>
                  <Link
                    to={`/admin/certificates/${r.id}`}
                    className="text-xs font-semibold text-[#5F7A78] hover:text-[#0D2B2C]"
                  >
                    Full View
                  </Link>
                  <button
                    type="button"
                    title="Delete certificate"
                    aria-label={`Delete ${r.credential_identifier}`}
                    onClick={() => setDeleteTarget(r)}
                    className="text-[#C2401F] hover:text-[#9E3017] p-1 rounded-md"
                  >
                    <IconTrash className="w-4 h-4" />
                  </button>
                </div>
              ),
            },
          ]}
        />
      </div>

      <Modal
        open={Boolean(selectedCert)}
        onClose={() => setSelectedCert(null)}
        title={`Certificate ${selectedCert?.credential_identifier || ''}`}
        maxWidth="max-w-3xl"
      >
        {selectedCert && (
          <CertificatePreview
            config={selectedCert.template_snapshot || {}}
            student={{
              ...(selectedCert.credential_claims || {}),
              issueDate: selectedCert.issued_at ? new Date(selectedCert.issued_at).toISOString().slice(0, 10) : '',
            }}
            credentialIdentifier={selectedCert.credential_identifier}
          />
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={busy}
        danger
        title="Delete Certificate"
        message={`Delete ${deleteTarget?.credential_identifier || 'this certificate'}? It will be removed and will no longer be displayed.`}
        confirmLabel="Delete"
      />
    </div>
  );
}
