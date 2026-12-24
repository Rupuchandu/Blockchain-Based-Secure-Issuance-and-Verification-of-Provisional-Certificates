import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../../services/api';
import { ROLE_HOME_ROUTES, useAuth } from '../../context/AuthContext';
import { AlertBanner } from '../../components/common/Toast';
<<<<<<< HEAD
import { FaceBiometricAuth } from '../../components/auth/FaceBiometricAuth';
import { IconCheck, IconEye, IconEyeOff, IconKey, IconShield } from '../../components/common/Icons';

const BIOMETRIC_ROLES = new Set(['ISSUER', 'HOLDER']);
=======
import { FaceCaptureScanner } from '../../components/auth/FaceCaptureScanner';
import { IconCheck, IconKey, IconShield } from '../../components/common/Icons';
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5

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

<<<<<<< HEAD
function getSafeRedirect(role, nextUrl) {
  const fallback = ROLE_HOME_ROUTES[role] || '/';
  if (!nextUrl || !nextUrl.startsWith('/')) return fallback;
  const rolePrefix = `/${String(role || '').toLowerCase()}`;
  return nextUrl.startsWith(rolePrefix) ? nextUrl : fallback;
}
=======
const INITIAL_VERIFIER_FORM = {
  fullName: '',
  email: '',
  mobileNumber: '',
  organizationName: '',
  organizationType: '',
  designation: '',
  organizationAddress: '',
  organizationWebsite: '',
  password: '',
  confirmPassword: '',
};
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5

export function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { establishSession, isAuthenticated, user } = useAuth();

<<<<<<< HEAD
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
=======
  const [intendedRole, setIntendedRole] = useState(searchParams.get('role')?.toUpperCase() || 'ADMIN');
  const [step, setStep] = useState('select'); // select | proof | verifying
  const [verifierMode, setVerifierMode] = useState('login'); // login | register
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [verifierForm, setVerifierForm] = useState(INITIAL_VERIFIER_FORM);
  const [challengeData, setChallengeData] = useState(null);
  const [qrUrl, setQrUrl] = useState('');
  const [showFaceScanner, setShowFaceScanner] = useState(false);
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const isBiometricRole = BIOMETRIC_ROLES.has(intendedRole);
  const nextUrl = searchParams.get('next');

  useEffect(() => {
    if (isAuthenticated && user) {
      navigate(getSafeRedirect(user.role, nextUrl), { replace: true });
    }
  }, [isAuthenticated, user, navigate, nextUrl]);

<<<<<<< HEAD
  const handleSubmit = async (event) => {
    event.preventDefault();
=======
  const resetLoginFlow = () => {
    setStep('select');
    setVerifierMode('login');
    setEmail('');
    setPassword('');
    setVerifierForm(INITIAL_VERIFIER_FORM);
    setChallengeData(null);
    setQrUrl('');
    setShowFaceScanner(false);
    setError('');
    setSuccess('');
  };

  const handleProceedToProof = () => {
    setError('');
    setSuccess('');
    setChallengeData(null);
    setQrUrl('');
    setShowFaceScanner(false);
    setVerifierMode('login');
    setStep('proof');
  };

  const handleAdminLogin = async (e) => {
    e.preventDefault();
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
    setError('');
    setInfoMessage('');
    setLoading(true);
    setStep('verifying');
    try {
<<<<<<< HEAD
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
=======
      const res = await api.post('/auth/admin-login', {
        email: email.trim(),
        password,
      });
      establishSession(res.data);
      setSuccess('Admin authenticated. Redirecting...');
      navigate(getSafeRedirect(res.data.user.role), { replace: true });
    } catch (err) {
      setStep('proof');
      setError(err.message || 'Invalid admin email or password.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifierLogin = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);
    setStep('verifying');
    try {
      const res = await api.post('/auth/verifier-login', {
        email: email.trim(),
        password,
      });
      establishSession(res.data);
      setSuccess('Verifier authenticated. Redirecting...');
      navigate(getSafeRedirect(res.data.user.role), { replace: true });
    } catch (err) {
      setStep('proof');
      setError(err.message || 'Invalid verifier email or password.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifierRegister = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!/^\d{10}$/.test(verifierForm.mobileNumber)) {
      setError('Mobile number must be exactly 10 digits.');
      return;
    }

    if (verifierForm.password !== verifierForm.confirmPassword) {
      setError('Password and Confirm Password must match.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.post('/auth/verifier/register', {
        ...verifierForm,
        email: verifierForm.email.trim(),
      });
      setVerifierForm(INITIAL_VERIFIER_FORM);
      setVerifierMode('login');
      setSuccess(
        res.message ||
          'Verifier account request submitted. You can sign in after administrator approval.'
      );
    } catch (err) {
      setError(err.message || 'Unable to submit verifier account request.');
    } finally {
      setLoading(false);
    }
  };

  const handleCheckEmailAndShowQr = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setChallengeData(null);
    setQrUrl('');
    setLoading(true);
    try {
      const res = await api.post('/auth/check-email', {
        email: email.trim(),
        intendedRole,
      });
      setChallengeData(res.data);
      const qrTarget =
        res.data.biometricLoginUrl ||
        JSON.stringify({
          type: 'PROCERTIFY_AUTH_CHALLENGE',
          requestReference: res.data.requestReference,
          challenge: res.data.challenge,
          intendedRole,
          email: res.data.email,
          expiresAt: res.data.expiresAt,
        });
      const qr = await QRCode.toDataURL(qrTarget, { width: 220, margin: 1 });
      setQrUrl(qr);
      setShowFaceScanner(false);
      setSuccess(
        res.data.biometricsEnrolled
          ? 'Email verified. Scan the QR code to verify your face biometrics and sign in.'
          : 'Email verified, but face biometrics are not registered yet. Please scan the registration QR code sent to your email.'
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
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
<<<<<<< HEAD
      setError(err.message || 'Unable to submit verifier account request.');
=======
      setError(err.message || 'Email not found for the selected role.');
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
    } finally {
      setLoading(false);
    }
  };

<<<<<<< HEAD
  const handleBiometricCapture = async (faceDescriptor) => {
    setError('');
    setInfoMessage('');
=======
  useEffect(() => {
    if (!challengeData?.requestReference || !challengeData?.challenge) return undefined;
    const timer = setInterval(async () => {
      try {
        const res = await api.get(
          `/auth/biometric-login-status?requestReference=${encodeURIComponent(
            challengeData.requestReference
          )}&challenge=${encodeURIComponent(challengeData.challenge)}`
        );
        if (res.data?.authenticated) {
          clearInterval(timer);
          establishSession(res.data);
          setSuccess('Face biometrics verified. Redirecting...');
          navigate(getSafeRedirect(res.data.user.role), { replace: true });
        }
      } catch {
        // Keep polling until verified or expired
      }
    }, 2000);
    return () => clearInterval(timer);
  }, [challengeData, establishSession, navigate]);

  const handleSameDeviceFaceLogin = async (descriptor) => {
    if (!challengeData) return;
    setError('');
    setSuccess('');
    setLoading(true);
    try {
      const res = await api.post('/auth/biometric-login', {
        requestReference: challengeData.requestReference,
        challenge: challengeData.challenge,
        descriptor,
        sameDevice: true,
      });
      if (res.data?.authenticated) {
        establishSession(res.data);
        setSuccess('Face biometrics matched. Redirecting...');
        navigate(getSafeRedirect(res.data.user.role), { replace: true });
      }
    } catch (err) {
      setError(err.message || 'Face biometric verification failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleDevCompleteSignIn = async () => {
    if (!challengeData) return;
    setError('');
    setSuccess('');
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
    setLoading(true);
    try {
<<<<<<< HEAD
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
=======
      const signRes = await api.post('/auth/dev-wallet-sign', {
        email: challengeData.email || email.trim(),
        intendedRole,
        challenge: challengeData.challenge,
        requestReference: challengeData.requestReference,
      });
      const verifyRes = await api.post('/auth/verify-proof', {
        challenge: challengeData.challenge,
        requestReference: challengeData.requestReference,
        intendedRole,
        presentation: signRes.data.presentation,
      });
      establishSession(verifyRes.data);
      setSuccess('Authentication verified. Redirecting...');
      navigate(getSafeRedirect(verifyRes.data.user.role), { replace: true });
    } catch (err) {
      setStep('proof');
      setError(err.message || 'Cryptographic proof verification failed.');
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
    } finally {
      setLoading(false);
    }
  };

  const isAdmin = intendedRole === 'ADMIN';
  const isVerifier = intendedRole === 'VERIFIER';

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
<<<<<<< HEAD
              Secure Role-Based Authentication
            </span>
            <h2 className="font-display text-[30px] sm:text-[32px] font-bold leading-[1.2] tracking-[-0.02em] text-white">
              Provisional Certificate Portal
            </h2>
            <p className="text-[#CFE9E2] text-[15px] leading-relaxed">
              Sign in with your enrolled email address and password to access your Admin, Issuer, Holder,
              or Verifier workspace.
=======
              Decentralized Academic Identity
            </span>
            <h2 className="font-display text-[30px] sm:text-[32px] font-bold leading-[1.2] tracking-[-0.02em] text-white">
              Secure Credential Authentication
            </h2>
            <p className="text-[#CFE9E2] text-[15px] leading-relaxed">
              Role-isolated authentication supporting administrator sign-in, admin-verified verifier accounts, and
              QR-based Decentralized Identifier verification for Issuers and Holders.
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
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

      {/* Right Panel: Soft Mint Background & Centered Form */}
      <div className="bg-[#EEF5F2] p-6 sm:p-10 flex items-center justify-center overflow-y-auto">
        <div className={`w-full ${isVerifier && verifierMode === 'register' ? 'max-w-[480px]' : 'max-w-[380px]'} space-y-6`}>
          <div>
            <h1 className="font-display text-[32px] font-bold text-[#0D2B2C] leading-tight tracking-[-0.02em]">
              Welcome Back
            </h1>
            <p className="text-[15px] text-[#5F7A78] mt-1.5">
<<<<<<< HEAD
              {isBiometricRole
                ? 'Select your portal role and sign in with your email and face biometrics.'
                : 'Select your portal role and sign in with your email and password.'}
=======
              Select your portal role to continue.
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
            </p>
          </div>

          {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}
          {infoMessage && <AlertBanner type="info" message={infoMessage} onDismiss={() => setInfoMessage('')} />}

<<<<<<< HEAD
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
=======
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
                step === 'proof'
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
                      resetLoginFlow();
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
              onClick={handleProceedToProof}
              className="pc-btn pc-btn-coral w-full py-3.5 px-5 flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <IconKey className="w-4 h-4" />
              Continue
            </button>
          )}

          {/* ADMIN: Email & Password only */}
          {(step === 'proof' || step === 'verifying') && isAdmin && (
            <form
              onSubmit={handleAdminLogin}
              autoComplete="off"
              className="space-y-4 bg-white border border-[#D6E5E0] rounded-[22px] p-5 shadow-card"
            >
              <div>
                <label htmlFor="admin-email" className="block mb-1.5">
                  Email ID
                </label>
                <input
                  id="admin-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="pc-input w-full px-3.5 py-2.5 text-sm"
                  autoComplete="off"
                  required
                />
              </div>

              <div>
                <label htmlFor="admin-password" className="block mb-1.5">
                  Password
                </label>
                <input
                  id="admin-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pc-input w-full px-3.5 py-2.5 text-sm"
                  autoComplete="new-password"
                  required
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="submit"
                  disabled={loading || !email.trim() || !password}
                  className="pc-btn pc-btn-coral flex-1 py-2.5 px-4 text-sm disabled:opacity-60"
                >
                  {loading ? 'Signing In...' : 'Sign In'}
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={resetLoginFlow}
                  className="pc-btn pc-btn-secondary px-3.5 py-2.5 text-xs"
                >
                  Reset
                </button>
              </div>
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
            </form>
          )}

          {/* VERIFIER: Email & Password login + New Verifier Registration Request */}
          {(step === 'proof' || step === 'verifying') && isVerifier && verifierMode === 'login' && (
            <form
              onSubmit={handleVerifierLogin}
              autoComplete="off"
              className="space-y-4 bg-white border border-[#D6E5E0] rounded-[22px] p-5 shadow-card"
            >
              <div>
                <label htmlFor="verifier-email" className="block mb-1.5">
                  Email ID
                </label>
                <input
                  id="verifier-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="pc-input w-full px-3.5 py-2.5 text-sm"
                  autoComplete="off"
                  required
                />
              </div>

              <div>
                <label htmlFor="verifier-password" className="block mb-1.5">
                  Password
                </label>
                <input
                  id="verifier-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pc-input w-full px-3.5 py-2.5 text-sm"
                  autoComplete="new-password"
                  required
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="submit"
                  disabled={loading || !email.trim() || !password}
                  className="pc-btn pc-btn-coral flex-1 py-2.5 px-4 text-sm disabled:opacity-60"
                >
                  {loading ? 'Signing In...' : 'Sign In'}
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={resetLoginFlow}
                  className="pc-btn pc-btn-secondary px-3.5 py-2.5 text-xs"
                >
                  Reset
                </button>
              </div>

              <div className="pt-3 border-t border-[#D6E5E0] text-center">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setError('');
                    setSuccess('');
                    setVerifierMode('register');
                  }}
                  className="text-xs font-bold text-[#0B7A60] hover:underline"
                >
                  New Verifier? Request Account Access
                </button>
              </div>
            </form>
          )}

          {(step === 'proof' || step === 'verifying') && isVerifier && verifierMode === 'register' && (
            <form
              onSubmit={handleVerifierRegister}
              autoComplete="off"
              className="space-y-3.5 bg-white border border-[#D6E5E0] rounded-[22px] p-5 shadow-card"
            >
              <div className="border-b border-[#D6E5E0] pb-2">
                <h2 className="font-display text-base font-bold text-[#0D2B2C]">New Verifier Registration</h2>
                <p className="text-xs text-[#5F7A78] mt-0.5">
                  Your request will be reviewed and approved by the administrator.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="vr-fullName" className="block mb-1 text-xs">Full Name *</label>
                  <input
                    id="vr-fullName"
                    required
                    value={verifierForm.fullName}
                    onChange={(e) => setVerifierForm({ ...verifierForm, fullName: e.target.value })}
                    className="pc-input w-full px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="vr-email" className="block mb-1 text-xs">Email Address *</label>
                  <input
                    id="vr-email"
                    type="email"
                    required
                    value={verifierForm.email}
                    onChange={(e) => setVerifierForm({ ...verifierForm, email: e.target.value })}
                    className="pc-input w-full px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="vr-mobile" className="block mb-1 text-xs">Mobile Number *</label>
                  <input
                    id="vr-mobile"
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    pattern="\d{10}"
                    title="Mobile number must be exactly 10 digits"
                    required
                    value={verifierForm.mobileNumber}
                    onChange={(e) =>
                      setVerifierForm({
                        ...verifierForm,
                        mobileNumber: e.target.value.replace(/\D/g, '').slice(0, 10),
                      })
                    }
                    className="pc-input w-full px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="vr-orgName" className="block mb-1 text-xs">Organization Name *</label>
                  <input
                    id="vr-orgName"
                    required
                    value={verifierForm.organizationName}
                    onChange={(e) => setVerifierForm({ ...verifierForm, organizationName: e.target.value })}
                    className="pc-input w-full px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="vr-orgType" className="block mb-1 text-xs">Organization Type *</label>
                  <select
                    id="vr-orgType"
                    required
                    value={verifierForm.organizationType}
                    onChange={(e) => setVerifierForm({ ...verifierForm, organizationType: e.target.value })}
                    className="pc-input w-full px-3 py-2 text-sm"
                  >
                    <option value="">Select</option>
                    <option value="Employer / Company">Employer / Company</option>
                    <option value="University / College">University / College</option>
                    <option value="Government Agency">Government Agency</option>
                    <option value="Background Verification Agency">Background Verification Agency</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="vr-designation" className="block mb-1 text-xs">Designation *</label>
                  <input
                    id="vr-designation"
                    required
                    value={verifierForm.designation}
                    onChange={(e) => setVerifierForm({ ...verifierForm, designation: e.target.value })}
                    className="pc-input w-full px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="vr-orgAddress" className="block mb-1 text-xs">Organization Address</label>
                  <input
                    id="vr-orgAddress"
                    value={verifierForm.organizationAddress}
                    onChange={(e) => setVerifierForm({ ...verifierForm, organizationAddress: e.target.value })}
                    className="pc-input w-full px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="vr-orgWebsite" className="block mb-1 text-xs">Organization Website</label>
                  <input
                    id="vr-orgWebsite"
                    value={verifierForm.organizationWebsite}
                    onChange={(e) => setVerifierForm({ ...verifierForm, organizationWebsite: e.target.value })}
                    className="pc-input w-full px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="vr-password" className="block mb-1 text-xs">Password *</label>
                  <input
                    id="vr-password"
                    type="password"
                    required
                    minLength={6}
                    value={verifierForm.password}
                    onChange={(e) => setVerifierForm({ ...verifierForm, password: e.target.value })}
                    autoComplete="new-password"
                    className="pc-input w-full px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="vr-confirmPassword" className="block mb-1 text-xs">Confirm Password *</label>
                  <input
                    id="vr-confirmPassword"
                    type="password"
                    required
                    minLength={6}
                    value={verifierForm.confirmPassword}
                    onChange={(e) => setVerifierForm({ ...verifierForm, confirmPassword: e.target.value })}
                    autoComplete="new-password"
                    className="pc-input w-full px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="submit"
                  disabled={loading}
                  className="pc-btn pc-btn-coral flex-1 py-2.5 px-4 text-sm disabled:opacity-60"
                >
                  {loading ? 'Submitting Request...' : 'Submit for Admin Approval'}
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setError('');
                    setVerifierMode('login');
                  }}
                  className="pc-btn pc-btn-secondary px-3.5 py-2.5 text-xs"
                >
                  Back
                </button>
              </div>
            </form>
          )}

          {/* ISSUER / HOLDER: Email check -> QR code to scan */}
          {(step === 'proof' || step === 'verifying') && !isAdmin && !isVerifier && (
            <div className="space-y-4 bg-white border border-[#D6E5E0] rounded-[22px] p-5 shadow-card">
              <form onSubmit={handleCheckEmailAndShowQr} autoComplete="off" className="space-y-4">
                <div>
                  <label htmlFor="role-email" className="block mb-1.5">
                    Email ID
                  </label>
                  <input
                    id="role-email"
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (challengeData) {
                        setChallengeData(null);
                        setQrUrl('');
                        setSuccess('');
                      }
                    }}
                    className="pc-input w-full px-3.5 py-2.5 text-sm"
                    autoComplete="off"
                    required
                  />
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={loading || !email.trim()}
                    className="pc-btn pc-btn-coral flex-1 py-2.5 px-4 text-sm disabled:opacity-60"
                  >
                    {loading && !challengeData ? 'Checking Email...' : 'Verify Email & Show QR'}
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={resetLoginFlow}
                    className="pc-btn pc-btn-secondary px-3.5 py-2.5 text-xs"
                  >
                    Reset
                  </button>
                </div>
              </form>

              {challengeData && qrUrl && (
                <div className="pt-4 border-t border-[#D6E5E0] space-y-4 text-center">
                  <div className="space-y-2">
                    <p className="font-display text-sm font-bold text-[#0D2B2C]">
                      Scan QR Code for Face Biometric Sign In
                    </p>
                    <img
                      src={qrUrl}
                      alt="Biometric login QR code"
                      className="w-48 h-48 mx-auto rounded-[14px] border border-[#D6E5E0] bg-white p-2"
                    />
                    <p className="text-xs text-[#5F7A78] break-all">
                      Ref: <span className="font-mono text-[#0D2B2C]">{challengeData.requestReference}</span>
                    </p>
                    <p className="text-xs text-[#5F7A78]">
                      Expires: {new Date(challengeData.expiresAt).toLocaleTimeString()}
                    </p>
                    {!challengeData.biometricsEnrolled && (
                      <p className="text-xs text-[#C2401F] bg-[#FFE6DF] border border-[#FF6B4A]/35 rounded-xl p-2.5">
                        Face biometrics not yet registered for this account. Scan the QR code from your welcome email first.
                      </p>
                    )}
                  </div>

                  {challengeData.biometricsEnrolled && (
                    <div className="space-y-3">
                      <button
                        type="button"
                        onClick={() => setShowFaceScanner((prev) => !prev)}
                        className="pc-btn pc-btn-teal w-full py-2.5 px-4 text-sm"
                      >
                        {showFaceScanner ? 'Hide Camera Scanner' : 'Scan Face on This Device'}
                      </button>

                      {showFaceScanner && (
                        <div className="pt-2 text-left">
                          <FaceCaptureScanner
                            buttonLabel="Verify Face & Sign In"
                            busy={loading}
                            onCapture={handleSameDeviceFaceLogin}
                            onError={setError}
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {integrationMode === 'development_mock' && (
                    <button
                      type="button"
                      disabled={loading}
                      onClick={handleDevCompleteSignIn}
                      className="pc-btn pc-btn-secondary w-full py-2 px-4 text-xs disabled:opacity-60"
                    >
                      {loading ? 'Signing In...' : 'Complete Sign In (Dev Wallet Fallback)'}
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
