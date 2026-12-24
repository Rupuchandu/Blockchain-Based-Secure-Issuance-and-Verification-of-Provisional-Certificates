import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../../services/api';
import { ROLE_HOME_ROUTES, useAuth } from '../../context/AuthContext';
import { AlertBanner } from '../../components/common/Toast';
import { FaceBiometricAuth } from '../../components/auth/FaceBiometricAuth';
import { IconCheck, IconEye, IconEyeOff, IconKey, IconShield } from '../../components/common/Icons';

const BIOMETRIC_ROLES = new Set(['ISSUER', 'HOLDER']);

const ROLE_OPTIONS = [
  { value: 'ADMIN', label: 'Admin', desc: 'Institution admin' },
  { value: 'ISSUER', label: 'Issuer', desc: 'Face biometric login' },
  { value: 'HOLDER', label: 'Holder', desc: 'Face biometric login' },
  { value: 'VERIFIER', label: 'Verifier', desc: 'Credential verifier' },
];

const SECURITY_FEATURES = [
  {
    title: 'Role-Adaptive Authentication',
    detail: 'Face biometric verification for Issuers & Holders; credential sign-in for Admins & Verifiers.',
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

function getSafeRedirect(role, nextUrl) {
  const fallback = ROLE_HOME_ROUTES[role] || '/';
  if (!nextUrl || !nextUrl.startsWith('/')) return fallback;
  const rolePrefix = `/${String(role || '').toLowerCase()}`;
  return nextUrl.startsWith(rolePrefix) ? nextUrl : fallback;
}

export function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { establishSession, isAuthenticated, user } = useAuth();

  const initialRole = searchParams.get('role')?.toUpperCase();
  const [intendedRole, setIntendedRole] = useState(
    ROLE_OPTIONS.some((r) => r.value === initialRole) ? initialRole : 'ADMIN'
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [biometricStep, setBiometricStep] = useState('email'); // 'email' | 'register' | 'verify'
  const [verifierRequestMode, setVerifierRequestMode] = useState(false);
  const [verifierReqForm, setVerifierReqForm] = useState({
    fullName: '',
    organizationName: '',
    email: '',
    password: '',
    registrationNotes: '',
  });
  const [infoMessage, setInfoMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const isBiometricRole = BIOMETRIC_ROLES.has(intendedRole);
  const nextUrl = searchParams.get('next');

  useEffect(() => {
    if (isAuthenticated && user) {
      navigate(getSafeRedirect(user.role, nextUrl), { replace: true });
    }
  }, [isAuthenticated, user, navigate, nextUrl]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setInfoMessage('');
    setLoading(true);
    try {
      if (isBiometricRole) {
        const res = await api.post('/auth/biometric/status', {
          email: email.trim(),
          intendedRole,
        });
        if (res.data.registered) {
          setBiometricStep('verify');
        } else {
          setInfoMessage('Face biometrics not registered yet. Please register your face biometrics first.');
          setBiometricStep('register');
        }
      } else {
        const res = await api.post('/auth/login', {
          email: email.trim(),
          password,
          intendedRole,
        });
        establishSession(res.data);
        navigate(getSafeRedirect(res.data.user.role, nextUrl), { replace: true });
      }
    } catch (err) {
      setError(err.message || (isBiometricRole ? 'Unable to verify account.' : 'Invalid email or password.'));
    } finally {
      setLoading(false);
    }
  };

  const handleVerifierRequestSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setInfoMessage('');
    setLoading(true);
    try {
      await api.post('/auth/verifier/register', {
        fullName: verifierReqForm.fullName.trim(),
        organizationName: verifierReqForm.organizationName.trim(),
        email: verifierReqForm.email.trim(),
        password: verifierReqForm.password,
        registrationNotes: verifierReqForm.registrationNotes.trim(),
      });
      setInfoMessage(
        'Verifier account request submitted! An administrator must approve your request before you can sign in.'
      );
      setEmail(verifierReqForm.email.trim());
      setPassword('');
      setVerifierReqForm({
        fullName: '',
        organizationName: '',
        email: '',
        password: '',
        registrationNotes: '',
      });
      setVerifierRequestMode(false);
    } catch (err) {
      setError(err.message || 'Unable to submit verifier account request.');
    } finally {
      setLoading(false);
    }
  };

  const handleBiometricCapture = async (faceDescriptor) => {
    setError('');
    setInfoMessage('');
    setLoading(true);
    try {
      if (biometricStep === 'register') {
        await api.post('/auth/biometric/register', {
          email: email.trim(),
          intendedRole,
          faceDescriptor,
        });
        setInfoMessage('Face biometrics registered! Now verify your face to sign in.');
        setBiometricStep('verify');
      } else {
        const res = await api.post('/auth/biometric/verify-login', {
          email: email.trim(),
          intendedRole,
          faceDescriptor,
        });
        establishSession(res.data);
        navigate(getSafeRedirect(res.data.user.role, nextUrl), { replace: true });
      }
    } catch (err) {
      setError(err.message || 'Biometric verification failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 animate-login-fade">
      {/* Left Panel: Deep Teal Branding & Floating Shapes */}
      <div className="relative overflow-hidden bg-[#0D3B3D] text-white p-8 sm:p-12 lg:p-14 flex flex-col justify-between">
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
              Secure Role-Based Authentication
            </span>
            <h2 className="font-display text-[30px] sm:text-[32px] font-bold leading-[1.2] tracking-[-0.02em] text-white">
              Provisional Certificate Portal
            </h2>
            <p className="text-[#CFE9E2] text-[15px] leading-relaxed">
              Sign in with your enrolled email address and password to access your Admin, Issuer, Holder,
              or Verifier workspace.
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
          <span>Protected Sessions & CSRF Validation</span>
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
              {isBiometricRole
                ? 'Select your portal role and sign in with your email and face biometrics.'
                : 'Select your portal role and sign in with your email and password.'}
            </p>
          </div>

          {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}
          {infoMessage && <AlertBanner type="info" message={infoMessage} onDismiss={() => setInfoMessage('')} />}

          {isBiometricRole && biometricStep !== 'email' ? (
            <FaceBiometricAuth
              mode={biometricStep}
              email={email.trim()}
              intendedRole={intendedRole}
              submitting={loading}
              onCapture={handleBiometricCapture}
              onBack={() => {
                setBiometricStep('email');
                setError('');
                setInfoMessage('');
              }}
            />
          ) : intendedRole === 'VERIFIER' && verifierRequestMode ? (
            <form onSubmit={handleVerifierRequestSubmit} className="space-y-3.5">
              <div className="rounded-[14px] border border-[#D6E5E0] bg-white p-4 space-y-3">
                <div>
                  <p className="font-display text-sm font-bold text-[#0D2B2C]">
                    Request Verifier Account
                  </p>
                  <p className="text-xs text-[#5F7A78] mt-0.5">
                    Submit your details for administrator approval. You can sign in once approved.
                  </p>
                </div>

                <div>
                  <label htmlFor="ver-fullname" className="block mb-1">Full Name</label>
                  <input
                    id="ver-fullname"
                    type="text"
                    required
                    minLength={2}
                    value={verifierReqForm.fullName}
                    onChange={(e) => setVerifierReqForm({ ...verifierReqForm, fullName: e.target.value })}
                    placeholder="Priya Nair"
                    className="pc-input w-full px-3.5 py-2"
                  />
                </div>

                <div>
                  <label htmlFor="ver-org" className="block mb-1">Organization / Company</label>
                  <input
                    id="ver-org"
                    type="text"
                    required
                    minLength={2}
                    value={verifierReqForm.organizationName}
                    onChange={(e) => setVerifierReqForm({ ...verifierReqForm, organizationName: e.target.value })}
                    placeholder="TechCorp HR"
                    className="pc-input w-full px-3.5 py-2"
                  />
                </div>

                <div>
                  <label htmlFor="ver-email" className="block mb-1">Email Address</label>
                  <input
                    id="ver-email"
                    type="email"
                    required
                    value={verifierReqForm.email}
                    onChange={(e) => setVerifierReqForm({ ...verifierReqForm, email: e.target.value })}
                    placeholder="verifier@company.com"
                    className="pc-input w-full px-3.5 py-2"
                  />
                </div>

                <div>
                  <label htmlFor="ver-password" className="block mb-1">Password</label>
                  <input
                    id="ver-password"
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={verifierReqForm.password}
                    onChange={(e) => setVerifierReqForm({ ...verifierReqForm, password: e.target.value })}
                    placeholder="Minimum 8 characters"
                    className="pc-input w-full px-3.5 py-2"
                  />
                </div>

                <div>
                  <label htmlFor="ver-notes" className="block mb-1">
                    Verification Purpose <span className="text-xs font-normal text-[#5F7A78]">(Optional)</span>
                  </label>
                  <input
                    id="ver-notes"
                    type="text"
                    value={verifierReqForm.registrationNotes}
                    onChange={(e) => setVerifierReqForm({ ...verifierReqForm, registrationNotes: e.target.value })}
                    placeholder="Background verification for campus hiring"
                    className="pc-input w-full px-3.5 py-2"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="pc-btn pc-btn-coral w-full py-3.5 px-5 flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {loading ? 'Submitting Request...' : 'Submit Request for Admin Approval'}
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  setVerifierRequestMode(false);
                  setError('');
                }}
                className="w-full py-2 text-xs font-semibold text-[#5F7A78] hover:text-[#0D2B2C] transition"
              >
                ← Back to Verifier Sign In
              </button>
            </form>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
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
                          setBiometricStep('email');
                          setVerifierRequestMode(false);
                          setError('');
                          setInfoMessage('');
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

              <div>
                <label htmlFor="login-email" className="block mb-1.5">
                  Email Address
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@institution.edu"
                  className="pc-input w-full px-3.5 py-2.5"
                />
              </div>

              {!isBiometricRole && (
                <div>
                  <label htmlFor="login-password" className="block mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      placeholder="Enter your password"
                      className="pc-input w-full px-3.5 py-2.5 pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#5F7A78] hover:text-[#0D2B2C]"
                    >
                      {showPassword ? <IconEyeOff className="w-4 h-4" /> : <IconEye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="pc-btn pc-btn-coral w-full py-3.5 px-5 flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <IconKey className="w-4 h-4" />
                {loading
                  ? isBiometricRole
                    ? 'Checking Account...'
                    : 'Signing In...'
                  : isBiometricRole
                  ? `Continue with Face Biometrics`
                  : `Sign In as ${intendedRole.charAt(0) + intendedRole.slice(1).toLowerCase()}`}
              </button>

              {intendedRole === 'VERIFIER' && (
                <div className="text-center pt-1">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => {
                      setVerifierRequestMode(true);
                      setError('');
                      setInfoMessage('');
                    }}
                    className="text-xs font-semibold text-[#0D3B3D] hover:text-[#0B7A60] underline underline-offset-2"
                  >
                    Don&apos;t have verifier credentials? Request an account
                  </button>
                </div>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
