import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../../services/api';
import { FaceCaptureScanner } from '../../components/auth/FaceCaptureScanner';
import { AlertBanner } from '../../components/common/Toast';

export function BiometricRegisterPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';

  const [details, setDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    if (!token) {
      setError('Missing biometric registration token.');
      setLoading(false);
      return;
    }
    api
      .get(`/auth/biometric-enrollment?token=${encodeURIComponent(token)}`)
      .then((res) => setDetails(res.data))
      .catch((err) => setError(err.message || 'Invalid or expired registration link.'))
      .finally(() => setLoading(false));
  }, [token]);

  const handleCapture = async (descriptor) => {
    setSubmitting(true);
    setError('');
    try {
      await api.post('/auth/biometric-register', { token, descriptor });
      setCompleted(true);
    } catch (err) {
      setError(err.message || 'Failed to register face biometrics.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto py-10 px-4">
      <div className="card-surface p-6 sm:p-8 space-y-5">
        <div>
          <span className="text-xs font-bold px-3 py-1 rounded-full bg-[#DCF5EE] text-[#0B7A60]">
            FACE BIOMETRIC REGISTRATION
          </span>
          <h1 className="font-display text-2xl font-bold text-[#0D2B2C] mt-3">
            Register Your Face Biometrics
          </h1>
          <p className="text-sm text-[#5F7A78] mt-1">
            Enroll your facial biometrics so you can sign in securely via QR scan.
          </p>
        </div>

        {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}

        {loading ? (
          <p className="text-sm text-[#5F7A78]">Validating registration QR token...</p>
        ) : completed ? (
          <div className="space-y-4 bg-[#DCF5EE] border border-[#22C58B]/40 rounded-[16px] p-5">
            <h2 className="font-display text-lg font-bold text-[#0D2B2C]">
              Biometrics Registered Successfully
            </h2>
            <p className="text-sm text-[#0D3B3D]">
              Your face biometrics are now enrolled in the database for <strong>{details?.email}</strong>.
            </p>
            <Link
              to={`/login?role=${encodeURIComponent(details?.roleName || 'HOLDER')}`}
              className="pc-btn pc-btn-coral inline-block px-5 py-2.5 text-sm"
            >
              Proceed to Login
            </Link>
          </div>
        ) : details ? (
          <>
            <div className="bg-[#EEF5F2] border border-[#D6E5E0] rounded-[14px] p-4 text-xs space-y-1">
              <p><strong className="text-[#0D2B2C]">Name:</strong> {details.fullName}</p>
              <p><strong className="text-[#0D2B2C]">Email:</strong> {details.email}</p>
              <p><strong className="text-[#0D2B2C]">Role:</strong> {details.roleName}</p>
            </div>

            <FaceCaptureScanner
              buttonLabel="Capture & Register Face"
              busy={submitting}
              onCapture={handleCapture}
              onError={setError}
            />
          </>
        ) : null}
      </div>
    </div>
  );
}
