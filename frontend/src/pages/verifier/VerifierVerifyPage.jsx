import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import jsQR from 'jsqr';
import QRCode from 'qrcode';
import { api } from '../../services/api';
import { AlertBanner } from '../../components/common/Toast';
import { StatusBadge } from '../../components/common/StatusBadge';
import { PageHeader, SectionCard } from '../../components/common/DashboardPrimitives';

const DEFAULT_STEPS = [
  { key: 'resolving_credential', label: 'Resolving credential', status: 'pending' },
  { key: 'checking_issuer', label: 'Checking issuer identity', status: 'pending' },
  { key: 'validating_proof', label: 'Validating cryptographic proof', status: 'pending' },
  { key: 'checking_integrity', label: 'Checking credential integrity', status: 'pending' },
  { key: 'checking_expiration', label: 'Checking expiration', status: 'pending' },
  { key: 'checking_revocation', label: 'Checking revocation status', status: 'pending' },
];

async function applyVerificationOutcome(data, setResult, setProofRequest, setProofQr) {
  if (!data.walletProofRequest) {
    setResult(data);
    return;
  }
  setResult(null);
  setProofRequest(data.walletProofRequest);
  const qr = await QRCode.toDataURL(data.walletProofRequest.shortUrl, { width: 240, margin: 1 });
  setProofQr(qr);
}

export function VerifierVerifyPage({ defaultTab = 'qr' }) {
  const [searchParams] = useSearchParams();
  const [tab, setTab] = useState(defaultTab);
  const [qrPayload, setQrPayload] = useState('');
  const [deepLinkInput, setDeepLinkInput] = useState(searchParams.get('token') || '');
  const [credentialIdInput, setCredentialIdInput] = useState(searchParams.get('id') || '');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [result, setResult] = useState(null);
  const [proofRequest, setProofRequest] = useState(null);
  const [proofQr, setProofQr] = useState('');
  const [error, setError] = useState('');

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);

  const stopCamera = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => () => stopCamera(), [stopCamera]);

  const executeQrVerification = useCallback(async (payloadValue) => {
    setVerifying(true);
    setError('');
    setResult(null);
    setProofRequest(null);
    setProofQr('');
    try {
      const res = await api.post('/verification/qr', { qrPayload: payloadValue });
      await applyVerificationOutcome(res.data, setResult, setProofRequest, setProofQr);
    } catch (err) {
      setError(err.message || 'Verification failed.');
    } finally {
      setVerifying(false);
    }
  }, []);

  const executeDeepLinkVerification = useCallback(async (rawInput) => {
    let token = rawInput.trim();
    if (token.includes('token=')) {
      const match = token.match(/token=([^&\s]+)/);
      if (match) token = decodeURIComponent(match[1]);
    }
    if (!token) {
      setError('Please enter a valid deep link URL or sharing token.');
      return;
    }
    setVerifying(true);
    setError('');
    setResult(null);
    setProofRequest(null);
    setProofQr('');
    try {
      const res = await api.post('/verification/link', { token });
      await applyVerificationOutcome(res.data, setResult, setProofRequest, setProofQr);
    } catch (err) {
      setError(err.message || 'Deep link verification failed.');
    } finally {
      setVerifying(false);
    }
  }, []);

  useEffect(() => {
    const tokenParam = searchParams.get('token');
    const idParam = searchParams.get('id');
    if (tokenParam) {
      setTab('link');
      setDeepLinkInput(tokenParam);
      executeDeepLinkVerification(tokenParam);
    } else if (idParam) {
      setTab('presentation');
      setCredentialIdInput(idParam);
    }
  }, [searchParams, executeDeepLinkVerification]);

  const startCamera = async () => {
    setCameraError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera access is not supported in this browser. Upload a QR image or paste payload instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
          scanFrame();
        }
      }, 100);
    } catch (err) {
      setCameraError(`Camera permission denied or unavailable: ${err.message}`);
    }
  };

  const scanFrame = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !streamRef.current) return;
    if (video.readyState === video.HAVE_ENOUGH_DATA) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const code = jsQR(imageData.data, imageData.width, imageData.height);
      if (code?.data) {
        setQrPayload(code.data);
        stopCamera();
        executeQrVerification(code.data);
        return;
      }
    }
    rafRef.current = requestAnimationFrame(scanFrame);
  };

  const handleQrImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const code = jsQR(imageData.data, imageData.width, imageData.height);
      URL.revokeObjectURL(url);
      if (code?.data) {
        setQrPayload(code.data);
        executeQrVerification(code.data);
      } else {
        setError('Could not decode a valid QR code from the uploaded image.');
      }
    };
    img.src = url;
  };

  const handlePresentationSubmit = async (e) => {
    e.preventDefault();
    setVerifying(true);
    setError('');
    setResult(null);
    setProofRequest(null);
    setProofQr('');
    try {
      const res = await api.post('/verification/proof-requests', {
        credentialIdentifier: credentialIdInput.trim(),
      });
      if (res.data.completed) {
        setResult(res.data.result);
      } else {
        setProofRequest(res.data.request);
        const qr = await QRCode.toDataURL(res.data.request.shortUrl, { width: 240, margin: 1 });
        setProofQr(qr);
      }
    } catch (err) {
      setError(err.message || 'Unable to create the e-IDStack wallet proof request.');
    } finally {
      setVerifying(false);
    }
  };

  useEffect(() => {
    if (!proofRequest?.id || ['VALID', 'INVALID', 'EXPIRED'].includes(proofRequest.status)) return undefined;

    let active = true;
    let timer;
    const pollStatus = async () => {
      try {
        const res = await api.get(`/verification/proof-requests/${proofRequest.id}/status`);
        if (!active) return;
        const status = res.data.status;
        setProofRequest((current) => ({ ...current, ...res.data }));
        if (status === 'VALID' || status === 'INVALID') {
          const isValid = status === 'VALID' && res.data.verified === true && res.data.issuerTrusted === true;
          const verificationStatus =
            res.data.verificationStatus ||
            (isValid
              ? 'VALID'
              : res.data.issuerTrusted === false
              ? 'INVALID_UNTRUSTED_ISSUER'
              : 'INVALID_INVALID_PROOF');
          setResult({
            verificationStatus,
            signatureStatus: res.data.verified === true ? 'VALID' : 'INVALID',
            integrityStatus: res.data.integrityStatus || 'UNCHECKED',
            expirationStatus: res.data.expirationStatus || 'UNCHECKED',
            revocationStatus: res.data.revocationStatus || 'UNSUPPORTED',
            failureReason:
              res.data.failureReason ||
              (isValid
                ? null
                : res.data.issuerTrusted === false
                ? 'The presented credential was not issued by a trusted issuer.'
                : 'The presented credential proof did not verify.'),
            verifiedAt: new Date().toISOString(),
            credential: res.data.credential || null,
            steps: [
              { key: 'resolving_credential', label: 'Resolving credential', status: 'done' },
              {
                key: 'checking_issuer',
                label: 'Checking issuer identity',
                status: res.data.issuerTrusted === true ? 'done' : 'failed',
              },
              {
                key: 'validating_proof',
                label: 'Validating cryptographic proof',
                status: res.data.verified === true ? 'done' : 'failed',
              },
              {
                key: 'checking_integrity',
                label: 'Checking credential integrity',
                status: res.data.integrityStatus === 'VALID' ? 'done' : 'failed',
              },
              {
                key: 'checking_expiration',
                label: 'Checking expiration',
                status: res.data.expirationStatus === 'EXPIRED' ? 'failed' : 'done',
              },
              {
                key: 'checking_revocation',
                label: 'Checking revocation status',
                status: res.data.revocationStatus === 'REVOKED' ? 'failed' : 'unsupported',
              },
            ],
          });
          return;
        }
        if (status !== 'EXPIRED') timer = setTimeout(pollStatus, 3000);
      } catch (err) {
        if (active) setError(err.message || 'Unable to retrieve the e-IDStack proof status.');
      }
    };

    timer = setTimeout(pollStatus, 1800);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [proofRequest?.id, proofRequest?.status]);

  const steps = result?.steps || DEFAULT_STEPS;
  const resultTone = !result
    ? null
    : result.verificationStatus === 'VALID'
    ? { bg: 'bg-[#DCF5EE] border-[#7FD8C4]', text: 'text-[#0B7A60]', title: 'Valid Credential' }
    : result.verificationStatus === 'VERIFICATION_UNAVAILABLE'
    ? { bg: 'bg-[#FFE6DF] border-[#FF6B4A]', text: 'text-[#C2401F]', title: 'Verification Unavailable' }
    : {
        bg: 'bg-[#FFE6DF] border-[#FF6B4A]',
        text: 'text-[#C2401F]',
        title:
          result.verificationStatus === 'INVALID_INVALID_PROOF'
            ? 'Invalid Proof'
            : result.verificationStatus.replace(/_/g, ' '),
      };

  return (
    <div className="space-y-[18px]">
      <PageHeader
        title="Certificate Verification"
        description="Validate issuer DID, digital signature, SHA-256 integrity, expiration, and revocation status."
      />

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}

      {/* Method Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { key: 'qr', label: 'Scan / Upload QR Code' },
          { key: 'link', label: 'Deep Link Verification' },
          { key: 'presentation', label: 'Verify by Credential ID' },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => {
              stopCamera();
              setTab(t.key);
            }}
            className={`px-4 py-2.5 rounded-[12px] text-sm font-bold transition-all duration-300 ease-[cubic-bezier(.22,.8,.24,1)] ${
              tab === t.key
                ? 'bg-[#0D3B3D] text-white shadow-card'
                : 'bg-white border border-[#D6E5E0] text-[#0D2B2C] hover:bg-[#DCF5EE]/50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-[18px] items-start">
        <div className="xl:col-span-2 card-surface p-6 space-y-5">
          {tab === 'qr' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                {!cameraActive ? (
                  <button type="button" onClick={startCamera} className="pc-btn pc-btn-coral px-4 py-2.5 text-sm">
                    Start Camera Scanner
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="pc-btn px-4 py-2.5 text-sm bg-[#FFE6DF] text-[#C2401F] border border-[#FF6B4A]/40"
                  >
                    Stop Camera
                  </button>
                )}
                <label className="pc-btn pc-btn-secondary px-4 py-2.5 text-sm cursor-pointer mb-0">
                  Upload QR Image
                  <input type="file" accept="image/*" onChange={handleQrImageUpload} className="hidden" />
                </label>
              </div>

              {cameraError && <AlertBanner type="warning" message={cameraError} />}

              {cameraActive && (
                <div className="rounded-[16px] overflow-hidden border border-[#D6E5E0] bg-[#0D2B2C] max-w-md">
                  <video ref={videoRef} className="w-full" muted playsInline />
                  <canvas ref={canvasRef} className="hidden" />
                </div>
              )}

              <div className="space-y-2">
                <label className="block">Or Paste QR Code Payload / Verification URL</label>
                <textarea
                  rows={3}
                  value={qrPayload}
                  onChange={(e) => setQrPayload(e.target.value)}
                  placeholder="Paste scanned QR JSON, deep link URL, or token..."
                  className="pc-input w-full px-3.5 py-2.5 font-mono"
                />
                <button
                  type="button"
                  disabled={verifying || !qrPayload.trim()}
                  onClick={() => executeQrVerification(qrPayload)}
                  className="pc-btn pc-btn-coral px-5 py-2.5 text-sm disabled:opacity-60"
                >
                  {verifying ? 'Verifying...' : 'Verify QR Payload'}
                </button>
              </div>
            </div>
          )}

          {tab === 'link' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                executeDeepLinkVerification(deepLinkInput);
              }}
              className="space-y-4"
            >
              <div>
                <label className="block mb-1.5">Certificate Deep Link URL or Sharing Token</label>
                <input
                  required
                  value={deepLinkInput}
                  onChange={(e) => setDeepLinkInput(e.target.value)}
                  placeholder="https://.../verify/deep-link?token=..."
                  className="pc-input w-full px-3.5 py-2.5 font-mono"
                />
              </div>
              <button
                type="submit"
                disabled={verifying}
                className="pc-btn pc-btn-coral px-5 py-2.5 text-sm disabled:opacity-60"
              >
                {verifying ? 'Verifying Deep Link...' : 'Run Cryptographic Verification'}
              </button>
            </form>
          )}

          {tab === 'presentation' && (
            <form onSubmit={handlePresentationSubmit} className="space-y-4">
              <div>
                <label className="block mb-1.5">Credential Identifier</label>
                <input
                  required
                  value={credentialIdInput}
                  onChange={(e) => setCredentialIdInput(e.target.value)}
                  placeholder="e.g. CERT-2026-A1B2C3D4"
                  className="pc-input w-full px-3.5 py-2.5 font-mono"
                />
              </div>
              <button
                type="submit"
                disabled={verifying}
                className="pc-btn pc-btn-coral px-5 py-2.5 text-sm disabled:opacity-60"
              >
                {verifying ? 'Verifying Credential...' : 'Verify Credential Presentation'}
              </button>
            </form>
          )}

          {proofRequest && (
            <div className="flex items-center gap-4 rounded-[16px] border border-[#D6E5E0] bg-white p-4">
              {proofQr && <img src={proofQr} alt="e-IDStack wallet proof request QR" className="h-32 w-32" />}
              <div className="space-y-1 text-sm">
                <p className="font-bold text-[#0D2B2C]">Scan with the credential holder's wallet</p>
                <p className="text-[#5F7A78]">
                  The result is accepted only when e-IDStack reports both a valid proof and a trusted issuer.
                </p>
                <p className="font-semibold text-[#0B7A60]">Status: {proofRequest.status}</p>
                <p className="text-xs text-[#5F7A78]">
                  Expires {new Date(proofRequest.expiresAt).toLocaleTimeString()}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Right: 6-Step Progress Indicator */}
        <SectionCard title="Verification Pipeline">
          <ol className="space-y-3">
            {steps.map((s, idx) => {
              const badge =
                s.status === 'done'
                  ? 'bg-[#DCF5EE] text-[#0B7A60]'
                  : s.status === 'failed'
                  ? 'bg-[#FFE6DF] text-[#C2401F]'
                  : s.status === 'unavailable' || s.status === 'unsupported'
                  ? 'bg-[#FFE6DF] text-[#C2401F]'
                  : 'bg-[#EEF5F2] text-[#5F7A78]';
              return (
                <li key={s.key} className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#0D2B2C]">
                    {idx + 1}. {s.label}
                  </span>
                  <span className={`px-2.5 py-0.5 rounded-full font-bold uppercase ${badge}`}>{s.status}</span>
                </li>
              );
            })}
          </ol>
        </SectionCard>
      </div>

      {/* Verification Result Display */}
      {result && resultTone && (
        <div className={`animate-toast rounded-[22px] border-2 p-6 space-y-5 ${resultTone.bg}`}>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#5F7A78]">Verification Outcome</span>
              <h3 className={`font-display text-2xl font-bold mt-0.5 ${resultTone.text}`}>{resultTone.title}</h3>
              {result.failureReason && <p className="text-sm text-[#0D2B2C] mt-1 font-medium">{result.failureReason}</p>}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {result.simulated && <StatusBadge value="SIMULATED" label="Simulated Dev Adapter" />}
              <StatusBadge value={result.verificationStatus} />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-white rounded-[16px] p-4 border border-[#D6E5E0] text-xs">
            <div>
              <span className="text-[#5F7A78] block mb-1">Digital Signature</span>
              <StatusBadge value={result.signatureStatus} />
            </div>
            <div>
              <span className="text-[#5F7A78] block mb-1">Credential Integrity</span>
              <StatusBadge value={result.integrityStatus} />
            </div>
            <div>
              <span className="text-[#5F7A78] block mb-1">Expiration Status</span>
              <StatusBadge value={result.expirationStatus} />
            </div>
            <div>
              <span className="text-[#5F7A78] block mb-1">Revocation Status</span>
              <StatusBadge value={result.revocationStatus} />
            </div>
          </div>

          {result.credential && (
            <div className="bg-white rounded-[16px] p-5 border border-[#D6E5E0] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
              <div>
                <span className="text-xs text-[#5F7A78] block">Credential ID</span>
                <span className="font-mono font-bold text-[#0D2B2C]">{result.credential.credentialIdentifier}</span>
              </div>
              <div>
                <span className="text-xs text-[#5F7A78] block">Student Name</span>
                <span className="font-bold text-[#0D2B2C]">{result.credential.studentName}</span>
              </div>
              <div>
                <span className="text-xs text-[#5F7A78] block">Institution</span>
                <span className="font-bold text-[#0D2B2C]">{result.credential.institutionName}</span>
              </div>
              <div>
                <span className="text-xs text-[#5F7A78] block">Degree & Branch</span>
                <span className="text-[#0D2B2C]">
                  {result.credential.degree} — {result.credential.branch}
                </span>
              </div>
              <div>
                <span className="text-xs text-[#5F7A78] block">Issued / Expires (UTC)</span>
                <span className="text-[#0D2B2C]">
                  {result.credential.issuedAt ? new Date(result.credential.issuedAt).toLocaleDateString() : '—'} /{' '}
                  {result.credential.expiresAt ? new Date(result.credential.expiresAt).toLocaleDateString() : 'None'}
                </span>
              </div>
              <div>
                <span className="text-xs text-[#5F7A78] block">Verification Timestamp</span>
                <span className="text-[#0D2B2C]">{new Date(result.verifiedAt).toLocaleString()}</span>
              </div>
              <div className="sm:col-span-2 lg:col-span-3 font-mono text-xs text-[#5F7A78] break-all pt-2 border-t border-[#D6E5E0]">
                Issuer DID: {result.credential.issuerDid} • Schema: {result.credential.schemaReference}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
