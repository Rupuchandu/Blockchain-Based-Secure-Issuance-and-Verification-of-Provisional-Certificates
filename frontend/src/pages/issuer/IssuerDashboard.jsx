import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api';
import { AlertBanner, StatCard } from '../../components/common/Toast';
import { DashboardHeroBanner, SectionCard } from '../../components/common/DashboardPrimitives';
import { DataTable } from '../../components/common/DataTable';
import { StatusBadge } from '../../components/common/StatusBadge';
import { IssuanceTrendChart } from '../../components/charts/Charts';
import { TemplatePreviewModal } from '../../components/certificates/TemplatePreviewModal';
import { IconAlert, IconCertificate, IconDocumentCheck, IconShare } from '../../components/common/Icons';

export function IssuerDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [previewTpl, setPreviewTpl] = useState(null);

  useEffect(() => {
    api
      .get('/dashboard/issuer')
      .then((res) => setData(res.data))
      .catch((err) => setError(err.message || 'Unable to load issuer dashboard.'))
      .finally(() => setLoading(false));
  }, []);

  const stats = data?.stats || {};

  return (
    <div className="space-y-[18px]">
      {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}

      <DashboardHeroBanner
        badge="Examination Cell Issuance Portal • Hyperledger Indy"
        title="Issue & Manage Provisional Certificates"
        description="Author versioned certificate templates, digitally sign student credentials, and track delivery status."
        actions={
          <>
            <Link to="/issuer/issue" className="pc-btn pc-btn-coral px-5 py-2.5 text-sm inline-flex items-center">
              + Issue Certificate
            </Link>
            <Link
              to="/issuer/templates/new"
              className="pc-btn px-5 py-2.5 text-sm bg-[#145457] text-[#CFE9E2] border border-[#7FD8C4]/30 hover:bg-[#196669] inline-flex items-center"
            >
              Create Template
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-[18px]">
        <StatCard
          index={0}
          title="Total Issued"
          value={stats.total_issued}
          subtitle="Authorized credentials issued"
          icon={<IconCertificate className="w-5 h-5" />}
          accent="teal"
        />
        <StatCard
          index={1}
          title="Active Credentials"
          value={stats.active_credentials}
          subtitle="Valid issued & delivered"
          icon={<IconDocumentCheck className="w-5 h-5" />}
          accent="green"
        />
        <StatCard
          index={2}
          title="Pending Delivery"
          value={stats.pending_delivery}
          subtitle="Awaiting holder delivery"
          icon={<IconShare className="w-5 h-5" />}
          accent="coral"
        />
        <StatCard
          index={3}
          title="Expired or Revoked"
          value={stats.expired_or_revoked}
          subtitle="No longer active"
          icon={<IconAlert className="w-5 h-5" />}
          accent="red"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-[18px]">
        <SectionCard className="lg:col-span-2" title="14-Day Issuance Analytics">
          <IssuanceTrendChart data={data?.issuanceTrend || []} />
        </SectionCard>

        <SectionCard
          title="Recent Templates"
          action={
            <Link to="/issuer/templates" className="text-xs font-bold text-[#0B7A60] hover:underline">
              View All
            </Link>
          }
        >
          <div className="space-y-2.5">
            {(data?.recentTemplates || []).length === 0 ? (
              <p className="text-xs text-[#5F7A78]">No templates created yet.</p>
            ) : (
              data.recentTemplates.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => setPreviewTpl(tpl)}
                  className="w-full text-left block p-3.5 rounded-[14px] bg-[#EEF5F2]/60 border border-[#D6E5E0] hover:bg-[#DCF5EE]/50 transition"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-[#0D2B2C] truncate">{tpl.template_name}</p>
                    <StatusBadge value={tpl.status} />
                  </div>
                  <p className="text-xs text-[#5F7A78] mt-1">Version {tpl.version} • Click for Quick View</p>
                </button>
              ))
            )}
          </div>
        </SectionCard>
      </div>

      <div className="card-surface overflow-hidden">
        <div className="px-6 py-5 border-b border-[#D6E5E0] flex items-center justify-between">
          <h3 className="font-display text-[17px] font-bold text-[#0D2B2C]">Recently Issued Certificates</h3>
          <Link to="/issuer/credentials" className="text-sm font-bold text-[#0B7A60] hover:underline">
            Manage All
          </Link>
        </div>
        <DataTable
          loading={loading}
          rows={data?.recentCertificates || []}
          emptyTitle="No issued certificates yet"
          emptyDescription="Use Issue Certificate to sign and deliver your first provisional certificate."
          columns={[
            {
              key: 'credential_identifier',
              label: 'Certificate ID',
              render: (r) => <span className="font-mono text-xs font-semibold">{r.credential_identifier}</span>,
            },
            { key: 'student_name', label: 'Student' },
            { key: 'roll_number', label: 'Roll No' },
            { key: 'degree', label: 'Degree' },
            { key: 'credential_status', label: 'Status', render: (r) => <StatusBadge value={r.credential_status} /> },
            { key: 'delivery_status', label: 'Delivery', render: (r) => <StatusBadge value={r.delivery_status} /> },
          ]}
        />
      </div>

      <TemplatePreviewModal template={previewTpl} onClose={() => setPreviewTpl(null)} />
    </div>
  );
}
