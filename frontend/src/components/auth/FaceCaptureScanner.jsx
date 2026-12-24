import React, { useEffect, useRef, useState } from 'react';
import { extractFaceDescriptorFromVideo } from '../../utils/faceBiometrics';

export function FaceCaptureScanner({
  buttonLabel = 'Capture Face Biometrics',
  busy = false,
  onCapture,
  onError,
}) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [starting, setStarting] = useState(false);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const startCamera = async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      onError?.('Camera access is not supported in this browser.');
      return;
    }
    setStarting(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
    } catch (err) {
      onError?.(err.message || 'Unable to access camera. Please grant camera permission.');
    } finally {
      setStarting(false);
    }
  };

  useEffect(() => {
    startCamera();
    return () => stopCamera();
  }, []);

  const handleCapture = async () => {
    try {
      const descriptor = await extractFaceDescriptorFromVideo(videoRef.current);
      await onCapture(descriptor);
    } catch (err) {
      onError?.(err.message || 'Failed to capture face biometrics.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="relative mx-auto w-full max-w-sm aspect-[4/3] rounded-[18px] overflow-hidden bg-[#0D2B2C] border-2 border-[#7FD8C4]">
        <video
          ref={videoRef}
          playsInline
          muted
          className="w-full h-full object-cover scale-x-[-1]"
        />
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="w-44 h-56 rounded-full border-2 border-dashed border-[#7FD8C4]/90 shadow-[0_0_0_9999px_rgba(13,43,44,0.35)]" />
        </div>
        {!cameraActive && (
          <div className="absolute inset-0 flex items-center justify-center text-xs text-white/80 bg-[#0D2B2C]/80 p-4 text-center">
            {starting ? 'Starting camera...' : 'Camera inactive. Click Start Camera below.'}
          </div>
        )}
      </div>

      <p className="text-xs text-[#5F7A78] text-center">
        Position your face inside the oval guide in good lighting before capturing.
      </p>

      <div className="flex flex-wrap items-center justify-center gap-3">
        {!cameraActive && (
          <button
            type="button"
            onClick={startCamera}
            disabled={starting}
            className="pc-btn pc-btn-secondary px-4 py-2.5 text-sm"
          >
            {starting ? 'Starting...' : 'Start Camera'}
          </button>
        )}
        <button
          type="button"
          onClick={handleCapture}
          disabled={!cameraActive || busy}
          className="pc-btn pc-btn-coral px-5 py-2.5 text-sm disabled:opacity-60"
        >
          {busy ? 'Processing...' : buttonLabel}
        </button>
      </div>
    </div>
  );
}
