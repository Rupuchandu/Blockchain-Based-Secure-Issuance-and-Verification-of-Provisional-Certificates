import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../../services/api';
import { DataTable } from '../../components/common/DataTable';
import { StatusBadge } from '../../components/common/StatusBadge';
import { AlertBanner } from '../../components/common/Toast';
import { PageHeader } from '../../components/common/DashboardPrimitives';

export function VerifierHistoryPage() {
  const [searchParams] = useSearchParams();
  const [data, setData] = useState({ items: [], total: 0, page: 1, limit: 15 });
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: '15' });
      if (search.trim()) params.set('search', search.trim());
      if (status) params.set('status', status);
      const res = await api.get(`/verification/history?${params}`);
      setData(res.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [page, search, status]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-[18px]">
      <PageHeader
        title="My Verification History"
        description="Authorized verification checks performed by your account."
      />

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}

      <div className="card-surface overflow-hidden">
        <div className="p-5 border-b border-[#D6E5E0] flex flex-wrap gap-3">
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search certificate ID..."
            className="pc-input px-3.5 py-2 w-full sm:w-64"
          />
          <select
            value={status}
            onChange={(e) => {
              setPage(1);
              setStatus(e.target.value);
            }}
            className="pc-input px-3.5 py-2"
          >
            <option value="">All Outcomes</option>
            <option value="VALID">VALID</option>
            <option value="INVALID_TAMPERED">INVALID_TAMPERED</option>
            <option value="INVALID_EXPIRED">INVALID_EXPIRED</option>
            <option value="INVALID_REVOKED">INVALID_REVOKED</option>
            <option value="INVALID_NOT_FOUND">INVALID_NOT_FOUND</option>
            <option value="VERIFICATION_UNAVAILABLE">VERIFICATION_UNAVAILABLE</option>
          </select>
        </div>

        <DataTable
          loading={loading}
          rows={data.items}
          pagination={{ page: data.page, limit: data.limit, total: data.total }}
          onPageChange={setPage}
          columns={[
            {
              key: 'credential_identifier',
              label: 'Certificate ID',
              render: (r) => <span className="font-mono text-xs">{r.credential_identifier || 'UNRESOLVED'}</span>,
            },
            { key: 'student_name', label: 'Student', render: (r) => r.student_name || '—' },
            { key: 'verification_method', label: 'Method' },
            {
              key: 'verification_status',
              label: 'Result',
              render: (r) => <StatusBadge value={r.verification_status} />,
            },
            {
              key: 'revocation_status',
              label: 'Revocation',
              render: (r) => <StatusBadge value={r.revocation_status} />,
            },
            {
              key: 'verified_at',
              label: 'Timestamp (UTC)',
              render: (r) => new Date(r.verified_at).toLocaleString(),
            },
          ]}
        />
      </div>
    </div>
  );
}
