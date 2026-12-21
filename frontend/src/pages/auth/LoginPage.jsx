import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import QRCode from 'qrcode';
import { api } from '../../services/api';
import { ROLE_HOME_ROUTES, useAuth } from '../../context/AuthContext';
import { AlertBanner } from '../../components/common/Toast';
import { IconCheck, IconKey, IconShield } from '../../components/common/Icons';

const ROLE_OPTIONS = [
  { value: 'ADMIN', label: 'Admin', desc: 'Institution admin' },
  { value: 'ISSUER', label: 'Issuer', desc: 'Exam cell issuer' },
  { value: 'HOLDER', label: 'Holder', desc: 'Student wallet' },
  { value: 'VERIFIER', label: 'Verifier', desc: 'Credential verifier' },
];

const DEV_ACCOUNTS = {
  ADMIN: { email: 'admin@nit.edu', label: 'Dr. Rajesh Kumar (Dev Admin)' },
  ISSUER: { email: 'issuer@nit.edu', label: 'Prof. Anita Sharma (Dev Issuer)' },
  HOLDER: { email: 'aarav.patel@nit.edu', label: 'Aarav Patel (Dev Student)' },
  VERIFIER: { email: 'verifier@techcorp.example', label: 'Priya Nair (Dev Verifier)' },
};

const SECURITY_FEATURES = [
  {
    title: 'Zero-Password Cryptographic Login',
    detail: 'Single-use 5-minute random challenges signed by your enrolled Decentralized Identifier.',
  },
  {
    title: 'BCovrin & Hyperledger Indy Trust',
    detail: 'Verifiable Credentials anchored with zero student PII stored on the distributed ledger.',
  },
  {
    title: 'Strict Server-Side RBAC Isolation',
    detail: 'Dedicated portal sessions and CSRF validation for Admin, Issuer, Holder, and Verifier.',
  },
];

export function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { establishSession, isAuthenticated, user, integrationMode } = useAuth();

  const [intendedRole, setIntendedRole] = useState(searchParams.get('role')?.toUpperCase() || 'ADMIN');
  const [step, setStep] = useState('select'); // select | challenge | verifying
  const [challengeData, setChallengeData] = useState(null);
  const [qrUrl, setQrUrl] = useState('');
  const [presentationJson, setPresentationJson] = useState('');
  const [devEmail, setDevEmail] = useState(DEV_ACCOUNTS.ADMIN.email);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const nextUrl = searchParams.get('next');
  const getSafeRedirect = (role) => {
    const fallback = ROLE_HOME_ROUTES[role] || '/';
    if (!nextUrl || !nextUrl.startsWith('/')) return fallback;
    const rolePrefix = `/${String(role || '').toLowerCase()}`;
    return nextUrl.startsWith(rolePrefix) ? nextUrl : fallback;
  };

  useEffect(() => {
    if (isAuthenticated && user) {
      navigate(getSafeRedirect(user.role), { replace: true });
    }
  }, [isAuthenticated, user, navigate, nextUrl]);

  useEffect(() => {
    setDevEmail(DEV_ACCOUNTS[intendedRole]?.email || '');
  }, [intendedRole]);

  const handleRequestChallenge = async () => {
    setError('');
    setSuccess('');
    setLoading(true);
    try {
      const res = await api.post('/auth/challenge', { intendedRole });
      setChallengeData(res.data);
      const qr = await QRCode.toDataURL(
        JSON.stringify({
          type: 'PROCERTIFY_AUTH_CHALLENGE',
          requestReference: res.data.requestReference,
          challenge: res.data.challenge,
          intendedRole,
          expiresAt: res.data.expiresAt,
        }),
        { width: 200, margin: 1 }
      );
      setQrUrl(qr);
      setPresentationJson('');
      setStep('challenge');
    } catch (err) {
      setError(err.message || 'Unable to generate authentication challenge.');
    } finally {
      setLoading(false);
    }
  };

  const handleDevWalletSign = async () => {
    if (!challengeData) return;
    setError('');
    setLoading(true);
    try {
      const res = await api.post('/auth/dev-wallet-sign', {
        email: devEmail,
        intendedRole,
        challenge: challengeData.challenge,
        requestReference: challengeData.requestReference,
      });
      setPresentationJson(JSON.stringify(res.data.presentation, null, 2));
      setSuccess(
        'Development wallet signed the challenge with Ed25519. Click "Verify Presentation & Sign In" to complete login.'
      );
    } catch (err) {
      setError(err.message || 'Failed to sign presentation in dev wallet helper.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyProof = async (e) => {
    e.preventDefault();
    if (!challengeData) return;
    setError('');
    setSuccess('');

    let parsedPresentation;
    try {
      parsedPresentation = JSON.parse(presentationJson);
    } catch {
      setError('Presentation payload must be valid JSON.');
      return;
    }

    setLoading(true);
    setStep('verifying');
    try {
      const res = await api.post('/auth/verify-proof', {
        challenge: challengeData.challenge,
        requestReference: challengeData.requestReference,
        intendedRole,
        presentation: parsedPresentation,
      });
      establishSession(res.data);
      setSuccess('Authentication verified. Redirecting...');
      navigate(getSafeRedirect(res.data.user.role), { replace: true });
    } catch (err) {
      setStep('challenge');
      setError(err.message || 'Cryptographic proof verification failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 animate-login-fade">
      {/* Left Panel: Deep Teal Branding & Floating Shapes */}
      <div className="relative overflow-hidden bg-[#0D3B3D] text-white p-8 sm:p-12 lg:p-14 flex flex-col justify-between">
        {/* Floating Mint & Coral decorative circular shapes (14s) */}
        <div
          className="pointer-events-none absolute -top-20 -right-16 w-72 h-72 rounded-full bg-[#7FD8C4]/15 animate-float-slow"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute top-1/2 -left-20 w-56 h-56 rounded-full bg-[#145457] animate-float-slow-reverse"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-16 right-16 w-44 h-44 rounded-full bg-[#FF6B4A]/20 animate-float-slow"
          aria-hidden="true"
        />

        {/* Branding Header */}
        <div className="relative z-10 flex items-center justify-between">
          <Link to="/" className="inline-flex items-center gap-3 group">
            <div className="w-10 h-10 rounded-[14px] bg-[#7FD8C4] text-[#0D2B2C] flex items-center justify-center shadow-sm">
              <IconShield className="w-5 h-5" />
            </div>
            <div>
              <span className="font-display text-xl font-bold tracking-[-0.02em] text-white block leading-tight">
                ProCertify
              </span>
              <span className="text-[11px] text-[#7FA9A3]">Academic Credential Ledger</span>
            </div>
          </Link>

          <Link
            to="/"
            className="text-xs font-semibold text-[#CFE9E2] hover:text-[#7FD8C4] transition px-3 py-1.5 rounded-full bg-[#145457]/80"
          >
            ← Back to Home
          </Link>
        </div>

        {/* Main Messaging & Staggered Security Features */}
        <div className="relative z-10 my-10 space-y-8 max-w-lg">
          <div className="space-y-4">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#145457] text-[#7FD8C4] text-xs font-semibold">
              <span className="w-2 h-2 rounded-full bg-[#FF6B4A]" />
              Passwordless Decentralized Identity
            </span>
            <h2 className="font-display text-[30px] sm:text-[32px] font-bold leading-[1.2] tracking-[-0.02em] text-white">
              Cryptographic Credential Authentication
            </h2>
            <p className="text-[#CFE9E2] text-[15px] leading-relaxed">
              ProCertify never uses passwords. Every session begins with a single-use challenge verified against your
              enrolled Decentralized Identifier and Verifiable Credential proof.
            </p>
          </div>

          <div className="space-y-4">
            {SECURITY_FEATURES.map((feat, idx) => (
              <div
                key={feat.title}
                style={{ '--stagger-index': idx + 1 }}
                className="animate-stagger flex items-start gap-3.5 p-4 rounded-[18px] bg-[#145457]/75 border border-[#7FD8C4]/15"
              >
                <div className="w-8 h-8 rounded-full bg-[#7FD8C4] text-[#0D2B2C] flex items-center justify-center shrink-0 mt-0.5">
                  <IconCheck className="w-4 h-4" />
                </div>
                <div>
                  <p className="font-display text-sm font-bold text-white">{feat.title}</p>
                  <p className="text-xs text-[#CFE9E2] mt-0.5 leading-relaxed">{feat.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 text-xs text-[#7FA9A3] border-t border-[#145457] pt-5">
          <span>Replay-Protected 5-Minute Challenges</span>
          <span>BCovrin Test Network • Hyperledger Indy</span>
        </div>
      </div>

      {/* Right Panel: Soft Mint Background & Centered 380px Form */}
      <div className="bg-[#EEF5F2] p-6 sm:p-12 flex items-center justify-center">
        <div className="w-full max-w-[380px] space-y-6">
          <div>
            <h1 className="font-display text-[32px] font-bold text-[#0D2B2C] leading-tight tracking-[-0.02em]">
              Welcome Back
            </h1>
            <p className="text-[15px] text-[#5F7A78] mt-1.5">
              Select your portal role and present a cryptographic identity proof.
            </p>
          </div>

          {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}
          {success && <AlertBanner type="success" message={success} />}

          {/* Progress indicator */}
          <div className="flex items-center justify-between gap-1.5 text-[11px] font-semibold">
            <span
              className={`px-2.5 py-1 rounded-full transition ${
                step === 'select' ? 'bg-[#0D3B3D] text-white' : 'bg-[#DCF5EE] text-[#0B7A60]'
              }`}
            >
              1. Role
            </span>
            <span className="text-[#5F7A78]">→</span>
            <span
              className={`px-2.5 py-1 rounded-full transition ${
                step === 'challenge'
                  ? 'bg-[#0D3B3D] text-white'
                  : step === 'verifying'
                  ? 'bg-[#DCF5EE] text-[#0B7A60]'
                  : 'bg-white border border-[#D6E5E0] text-[#5F7A78]'
              }`}
            >
              2. Present Proof
            </span>
            <span className="text-[#5F7A78]">→</span>
            <span
              className={`px-2.5 py-1 rounded-full transition ${
                step === 'verifying'
                  ? 'bg-[#0D3B3D] text-white'
                  : 'bg-white border border-[#D6E5E0] text-[#5F7A78]'
              }`}
            >
              3. Session
            </span>
          </div>

          {/* Role selection */}
          <div>
            <label className="block mb-2">Select Portal Role</label>
            <div className="grid grid-cols-2 gap-2.5">
              {ROLE_OPTIONS.map((role) => {
                const selected = intendedRole === role.value;
                return (
                  <button
                    key={role.value}
                    type="button"
                    disabled={loading}
                    onClick={() => {
                      setIntendedRole(role.value);
                      setStep('select');
                      setChallengeData(null);
                      setError('');
                      setSuccess('');
                    }}
                    className={`p-3.5 rounded-[14px] border text-left transition-all duration-200 ${
                      selected
                        ? 'border-[#0D3B3D] bg-white shadow-card ring-2 ring-[#7FD8C4]'
                        : 'border-[#D6E5E0] bg-white/75 hover:bg-white'
                    }`}
                  >
                    <p className="font-display text-sm font-bold text-[#0D2B2C]">{role.label}</p>
                    <p className="text-[11px] text-[#5F7A78] mt-0.5 line-clamp-1">{role.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {step === 'select' && (
            <button
              type="button"
              disabled={loading}
              onClick={handleRequestChallenge}
              className="pc-btn pc-btn-coral w-full py-3.5 px-5 flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <IconKey className="w-4 h-4" />
              {loading ? 'Generating Challenge...' : 'Authenticate with Credential'}
            </button>
          )}

          {(step === 'challenge' || step === 'verifying') && challengeData && (
            <form
              onSubmit={handleVerifyProof}
              className="space-y-4 bg-white border border-[#D6E5E0] rounded-[22px] p-5 shadow-card"
            >
              <div className="flex items-center gap-3.5">
                {qrUrl && (
                  <img
                    src={qrUrl}
                    alt="Authentication proof request QR code"
                    className="w-24 h-24 rounded-[12px] border border-[#D6E5E0] bg-white p-1 shrink-0"
                  />
                )}
                <div className="text-xs space-y-1 min-w-0">
                  <p className="font-display font-bold text-[#0D2B2C]">Challenge Active</p>
                  <p className="text-[#5F7A78] break-all">
                    Ref: <span className="font-mono text-[#0D2B2C]">{challengeData.requestReference}</span>
                  </p>
                  <p className="text-[#5F7A78]">
                    Expires: {new Date(challengeData.expiresAt).toLocaleTimeString()}
                  </p>
                  {challengeData.proofRequest?.simulated && (
                    <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full bg-[#FFE6DF] text-[#C2401F] font-semibold">
                      Dev Simulated Mode
                    </span>
                  )}
                </div>
              </div>

              {integrationMode === 'development_mock' && (
                <div className="p-3.5 rounded-[14px] bg-[#EEF5F2] border border-[#D6E5E0] space-y-2.5">
                  <p className="text-xs font-bold text-[#0D3B3D]">
                    Development Wallet Helper (Ed25519 Signer)
                  </p>
                  <div className="space-y-2">
                    <input
                      type="email"
                      value={devEmail}
                      onChange={(e) => setDevEmail(e.target.value)}
                      placeholder="Enrolled user email"
                      className="pc-input w-full px-3 py-2 text-xs"
                    />
                    <button
                      type="button"
                      disabled={loading}
                      onClick={handleDevWalletSign}
                      className="pc-btn pc-btn-teal w-full py-2 px-3 text-xs"
                    >
                      Sign with Dev Wallet
                    </button>
                  </div>
                </div>
              )}

              <div>
                <label className="block mb-1.5">Signed Verifiable Presentation (JSON)</label>
                <textarea
                  rows={4}
                  value={presentationJson}
                  onChange={(e) => setPresentationJson(e.target.value)}
                  placeholder="Paste your IDS wallet signed VerifiablePresentation JSON here..."
                  className="pc-input w-full px-3 py-2.5 text-xs font-mono"
                  required
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={loading || !presentationJson.trim()}
                  className="pc-btn pc-btn-coral flex-1 py-2.5 px-4 text-sm disabled:opacity-60"
                >
                  {loading ? 'Verifying Proof...' : 'Verify & Sign In'}
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setStep('select');
                    setChallengeData(null);
                    setError('');
                    setSuccess('');
                  }}
                  className="pc-btn pc-btn-secondary px-3.5 py-2.5 text-xs"
                >
                  Reset
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
