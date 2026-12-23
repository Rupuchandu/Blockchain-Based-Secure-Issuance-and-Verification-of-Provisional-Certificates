import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { DataTable } from '../../components/common/DataTable';
import { StatusBadge } from '../../components/common/StatusBadge';
import { AlertBanner } from '../../components/common/Toast';
import { ConfirmDialog } from '../../components/common/Modal';
import { PageHeader, SectionCard } from '../../components/common/DashboardPrimitives';
import { IconTrash } from '../../components/common/Icons';

export function AdminNetworkPage() {
  const [status, setStatus] = useState(null);
  const [records, setRecords] = useState({ items: [], total: 0, page: 1, limit: 20 });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = async (targetPage = page) => {
    setLoading(true);
    try {
      const [sRes, rRes] = await Promise.all([
        api.get('/blockchain/status'),
        api.get(`/blockchain/records?page=${targetPage}&limit=15`),
      ]);
      setStatus(sRes.data);
      setRecords(rRes.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(page);
  }, [page]);

  const handleDeleteRecord = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    setError('');
    try {
      await api.delete(`/blockchain/records/${deleteTarget.id}`);
      const deletedId = deleteTarget.id;
      setRecords((prev) => ({
        ...prev,
        items: prev.items.filter((item) => item.id !== deletedId),
        total: Math.max(0, prev.total - 1),
      }));
      setSuccess('Ledger record deleted.');
      setDeleteTarget(null);
      await load(page);
    } catch (err) {
      setError(err.message || 'Unable to delete ledger record.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-[18px]">
      <PageHeader
        title="BCovrin & Hyperledger Indy Status"
        description="Live connectivity diagnostics and ledger operation references."
        actions={
          <button type="button" onClick={() => load(page)} className="pc-btn pc-btn-coral px-5 py-2.5 text-sm">
            Refresh Connectivity
          </button>
        }
      />

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}
      {success && <AlertBanner type="success" message={success} onDismiss={() => setSuccess('')} />}

      {status && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-[18px]">
          <SectionCard>
            <p className="text-xs font-semibold text-[#5F7A78] uppercase tracking-wider">Network & Mode</p>
            <p className="font-display text-lg font-bold text-[#0D2B2C] mt-1.5">{status.networkName}</p>
            <p className="text-xs text-[#5F7A78] mt-1">Mode: {status.integrationMode}</p>
          </SectionCard>
          <SectionCard>
            <p className="text-xs font-semibold text-[#5F7A78] uppercase tracking-wider">Connection Status</p>
            <div className="mt-2">
              <StatusBadge
                value={status.connected ? 'ACTIVE' : status.simulated ? 'SIMULATED' : 'UNAVAILABLE'}
                label={status.statusLabel}
              />
            </div>
            <p className="text-xs text-[#5F7A78] mt-2">
              Revocation Supported: {status.revocationSupported ? 'Yes' : 'No'}
            </p>
          </SectionCard>
          <SectionCard>
            <p className="text-xs font-semibold text-[#5F7A78] uppercase tracking-wider">Ledger Endpoint</p>
            <p className="text-xs font-mono text-[#0D2B2C] mt-1.5 break-all">{status.ledgerUrl}</p>
            <p className="text-xs text-[#5F7A78] mt-2">
              Checked: {status.lastCheckedAt ? new Date(status.lastCheckedAt).toLocaleString() : '—'}
            </p>
          </SectionCard>
        </div>
      )}

      <div className="card-surface overflow-hidden">
        <div className="px-6 py-5 border-b border-[#D6E5E0]">
          <h3 className="font-display text-[17px] font-bold text-[#0D2B2C]">Ledger Operation References</h3>
        </div>
        <DataTable
          loading={loading}
          rows={records.items}
          pagination={{ page: records.page, limit: records.limit, total: records.total }}
          onPageChange={setPage}
          columns={[
            { key: 'operation_type', label: 'Operation' },
            {
              key: 'credential_identifier',
              label: 'Credential',
              render: (r) => <span className="font-mono text-xs">{r.credential_identifier || '—'}</span>,
            },
            { key: 'network_name', label: 'Network' },
            {
              key: 'ledger_reference',
              label: 'Ledger Reference',
              render: (r) => <span className="font-mono text-xs break-all">{r.ledger_reference}</span>,
            },
            {
              key: 'operation_status',
              label: 'Status',
              render: (r) => <StatusBadge value={r.operation_status} />,
            },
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
                  title="Delete record"
                  aria-label={`Delete ledger record ${r.ledger_reference}`}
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
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteRecord}
        loading={busy}
        danger
        title="Delete Ledger Record"
        message={`Delete this ledger operation record (${deleteTarget?.operation_type || ''})? It will no longer be displayed.`}
        confirmLabel="Delete"
      />
    </div>
  );
}
