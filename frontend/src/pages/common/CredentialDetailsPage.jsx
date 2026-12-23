import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, getApiBaseUrl } from '../../services/api';
import { AlertBanner } from '../../components/common/Toast';
import { PageHeader, SectionCard } from '../../components/common/DashboardPrimitives';
import { StatusBadge } from '../../components/common/StatusBadge';
import { CertificatePreview } from '../../components/certificates/CertificatePreview';
import { IconDownload } from '../../components/common/Icons';

export function CredentialDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [credential, setCredential] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    api
      .get(`/credentials/${id}`)
      .then((res) => setCredential(res.data.credential))
      .catch((err) => setError(err.message || 'Unable to load credential details.'))
      .finally(() => setLoading(false));
  }, [id]);

  return (
    <div className="space-y-[18px]">
      <PageHeader
        title={credential ? `Credential ${credential.credential_identifier}` : 'Credential Details'}
        description="Cryptographic metadata, SHA-256 integrity digest, and visual certificate layout."
        actions={
          <div className="flex items-center gap-3">
            {credential && (
              <a
                href={`${getApiBaseUrl()}/credentials/${credential.id}/download`}
                className="pc-btn pc-btn-coral px-4 py-2.5 text-sm inline-flex items-center gap-2"
              >
                <IconDownload className="w-4 h-4" /> Download PDF
              </a>
            )}
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="pc-btn pc-btn-secondary px-4 py-2.5 text-sm"
            >
              ← Back
            </button>
          </div>
        }
      />

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}

      {credential?.credential_status === 'REVOKED' && (
        <div className="rounded-[16px] bg-[#FFE6DF] border border-[#FF6B4A]/40 px-4 py-3 text-sm font-semibold text-[#C2401F]">
          This provisional certificate has been revoked by the issuing authority or administrator and is no longer valid.
        </div>
      )}

      {loading ? (
        <div className="card-surface p-8 text-sm text-[#5F7A78]">Loading credential details...</div>
      ) : (
        credential && (
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-[18px] items-start">
            <div className="xl:col-span-2">
              <CertificatePreview
                config={credential.template_snapshot || {}}
                student={{
                  ...(credential.credential_claims || {}),
                  issueDate: credential.issued_at
                    ? new Date(credential.issued_at).toISOString().slice(0, 10)
                    : '',
                }}
                credentialIdentifier={credential.credential_identifier}
              />
            </div>

            <SectionCard title="Cryptographic Trust Anchors" subtitle="Hyperledger Indy / BCovrin references">
              <div className="space-y-3.5 text-xs">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#D6E5E0]">
                  <span className="text-[#5F7A78] font-semibold">Credential Status</span>
                  <StatusBadge value={credential.credential_status} />
                </div>
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#D6E5E0]">
                  <span className="text-[#5F7A78] font-semibold">Delivery Status</span>
                  <StatusBadge value={credential.delivery_status} />
                </div>
                <div className="p-3 rounded-[12px] bg-[#EEF5F2] border border-[#D6E5E0]">
                  <span className="text-[#5F7A78] font-semibold block">Issuer DID</span>
                  <span className="font-mono text-[#0D2B2C] break-all mt-1 block">
                    {credential.issuer_did || '—'}
                  </span>
                </div>
                <div className="p-3 rounded-[12px] bg-[#EEF5F2] border border-[#D6E5E0]">
                  <span className="text-[#5F7A78] font-semibold block">Schema Reference</span>
                  <span className="font-mono text-[#0D2B2C] break-all mt-1 block">
                    {credential.schema_reference || '—'}
                  </span>
                </div>
                <div className="p-3 rounded-[12px] bg-[#EEF5F2] border border-[#D6E5E0]">
                  <span className="text-[#5F7A78] font-semibold block">Credential Definition Ref</span>
                  <span className="font-mono text-[#0D2B2C] break-all mt-1 block">
                    {credential.credential_definition_reference || '—'}
                  </span>
                </div>
                <div className="p-3 rounded-[12px] bg-[#EEF5F2] border border-[#D6E5E0]">
                  <span className="text-[#5F7A78] font-semibold block">Canonical SHA-256 Digest</span>
                  <span className="font-mono text-[#0D2B2C] break-all mt-1 block">
                    {credential.credential_hash || '—'}
                  </span>
                </div>
              </div>
            </SectionCard>
          </div>
        )
      )}
    </div>
  );
}
