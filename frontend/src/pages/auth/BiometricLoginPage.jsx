import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../../services/api';
import { ROLE_HOME_ROUTES, useAuth } from '../../context/AuthContext';
import { FaceCaptureScanner } from '../../components/auth/FaceCaptureScanner';
import { AlertBanner } from '../../components/common/Toast';

export function BiometricLoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { establishSession } = useAuth();

  const requestReference = searchParams.get('ref') || '';
  const challenge = searchParams.get('challenge') || '';
  const role = searchParams.get('role') || 'HOLDER';

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [matched, setMatched] = useState(false);

  const handleCapture = async (descriptor) => {
    if (!requestReference || !challenge) {
      setError('Invalid login QR link. Please request a fresh login QR code.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await api.post('/auth/biometric-login', {
        requestReference,
        challenge,
        descriptor,
        sameDevice: false,
      });
      setMatched(true);
      if (res.data?.authenticated) {
        establishSession(res.data);
        navigate(ROLE_HOME_ROUTES[res.data.user.role] || '/', { replace: true });
      }
    } catch (err) {
      setError(err.message || 'Face verification failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto py-10 px-4">
      <div className="card-surface p-6 sm:p-8 space-y-5">
        <div>
          <span className="text-xs font-bold px-3 py-1 rounded-full bg-[#DCF5EE] text-[#0B7A60]">
            {role} BIOMETRIC VERIFICATION
          </span>
          <h1 className="font-display text-2xl font-bold text-[#0D2B2C] mt-3">
            Verify Your Face to Sign In
          </h1>
          <p className="text-sm text-[#5F7A78] mt-1">
            Scan your facial biometrics to complete authentication.
          </p>
        </div>

        {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}

        {matched ? (
          <div className="bg-[#DCF5EE] border border-[#22C58B]/40 rounded-[16px] p-5 space-y-2">
            <h2 className="font-display text-lg font-bold text-[#0D2B2C]">
              Face Biometrics Matched
            </h2>
            <p className="text-sm text-[#0D3B3D]">
              Authentication approved. Your desktop login screen will sign you in automatically.
            </p>
          </div>
        ) : (
          <FaceCaptureScanner
            buttonLabel="Verify Face & Sign In"
            busy={busy}
            onCapture={handleCapture}
            onError={setError}
          />
        )}
      </div>
    </div>
  );
}
