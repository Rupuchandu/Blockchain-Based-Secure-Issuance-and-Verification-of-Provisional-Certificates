import React, { useEffect, useRef, useState } from 'react';
import * as faceapi from '@vladmandic/face-api';

let modelsPromise = null;

function loadFaceModels() {
  if (!modelsPromise) {
    modelsPromise = Promise.all([
      faceapi.nets.tinyFaceDetector.loadFromUri('/models'),
      faceapi.nets.faceLandmark68TinyNet.loadFromUri('/models'),
      faceapi.nets.faceRecognitionNet.loadFromUri('/models'),
    ]).catch((err) => {
      modelsPromise = null;
      throw err;
    });
  }
  return modelsPromise;
}

const DETECTOR_OPTIONS = new faceapi.TinyFaceDetectorOptions({
  inputSize: 416,
  scoreThreshold: 0.4,
});

const LOW_LIGHT_LUMA_THRESHOLD = 115;

/**
 * Draws the current video frame onto an offscreen canvas and applies adaptive
 * gamma + contrast enhancement when ambient brightness is low.
 */
function prepareEnhancedFrame(video, offscreenCanvas) {
  const width = video.videoWidth || 640;
  const height = video.videoHeight || 480;
  if (offscreenCanvas.width !== width) offscreenCanvas.width = width;
  if (offscreenCanvas.height !== height) offscreenCanvas.height = height;

  const ctx = offscreenCanvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(video, 0, 0, width, height);

  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;

  // Sample every 8th pixel for fast luminance estimation
  let lumaSum = 0;
  let sampleCount = 0;
  for (let i = 0; i < data.length; i += 32) {
    lumaSum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    sampleCount += 1;
  }
  const avgLuma = sampleCount > 0 ? lumaSum / sampleCount : 128;
  const isLowLight = avgLuma < LOW_LIGHT_LUMA_THRESHOLD;

  if (isLowLight) {
    const gamma = Math.max(0.38, Math.min(0.85, avgLuma / 130));
    const gain = Math.min(1.45, 130 / Math.max(avgLuma, 35));
    const lut = new Uint8ClampedArray(256);
    for (let v = 0; v < 256; v += 1) {
      const normalized = Math.pow(v / 255, gamma) * 255;
      // Gentle contrast stretch around mid-tones
      const boosted = (normalized - 128) * 1.12 + 128;
      lut[v] = Math.max(0, Math.min(255, Math.round(boosted * Math.min(gain, 1.18))));
    }

    for (let i = 0; i < data.length; i += 4) {
      data[i] = lut[data[i]];
      data[i + 1] = lut[data[i + 1]];
      data[i + 2] = lut[data[i + 2]];
    }
    ctx.putImageData(imageData, 0, 0);
  }

  return { isLowLight, width, height };
}

function averageDescriptors(descriptors) {
  const length = descriptors[0].length;
  const mean = new Array(length).fill(0);
  for (const desc of descriptors) {
    for (let i = 0; i < length; i += 1) {
      mean[i] += desc[i];
    }
  }
  let normSq = 0;
  for (let i = 0; i < length; i += 1) {
    mean[i] /= descriptors.length;
    normSq += mean[i] * mean[i];
  }
  const norm = Math.sqrt(normSq);
  if (norm > 0) {
    for (let i = 0; i < length; i += 1) {
      mean[i] /= norm;
    }
  }
  return mean;
}

export function FaceBiometricAuth({
  mode, // 'register' | 'verify'
  email,
  intendedRole,
  submitting,
  onCapture,
  onBack,
}) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const offscreenCanvasRef = useRef(null);
  const streamRef = useRef(null);

  const [modelsReady, setModelsReady] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [faceCount, setFaceCount] = useState(0);
  const [lowLightActive, setLowLightActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [capturing, setCapturing] = useState(false);

  useEffect(() => {
    offscreenCanvasRef.current = document.createElement('canvas');
    let active = true;

    async function init() {
      setCameraError('');
      try {
        await loadFaceModels();
        if (!active) return;
        setModelsReady(true);

        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error('Camera access is not supported in this browser.');
        }

        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
          audio: false,
        });

        if (!active) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          if (active) setCameraReady(true);
        }
      } catch (err) {
        if (active) {
          setCameraError(
            err?.message || 'Unable to access webcam. Please allow camera permissions to continue.'
          );
        }
      }
    }

    init();

    return () => {
      active = false;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!modelsReady || !cameraReady) return undefined;

    let cancelled = false;
    const interval = setInterval(async () => {
      if (cancelled || !videoRef.current || videoRef.current.readyState < 2 || !offscreenCanvasRef.current) {
        return;
      }
      try {
        const { isLowLight, width, height } = prepareEnhancedFrame(
          videoRef.current,
          offscreenCanvasRef.current
        );
        if (cancelled) return;
        setLowLightActive(isLowLight);

        const detections = await faceapi.detectAllFaces(offscreenCanvasRef.current, DETECTOR_OPTIONS);
        if (cancelled) return;
        setFaceCount(detections.length);

        const canvas = canvasRef.current;
        if (canvas) {
          const dims = { width, height };
          faceapi.matchDimensions(canvas, dims);
          const resized = faceapi.resizeResults(detections, dims);
          const ctx = canvas.getContext('2d');
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          resized.forEach((det) => {
            const { x, y, width: w, height: h } = det.box;
            ctx.strokeStyle = detections.length === 1 ? '#10B981' : '#F59E0B';
            ctx.lineWidth = 3;
            ctx.strokeRect(x, y, w, h);
          });
        }
      } catch {
        // Ignore transient frame detection errors
      }
    }, 300);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [modelsReady, cameraReady]);

  const handleCaptureClick = async () => {
    if (!videoRef.current || !offscreenCanvasRef.current || !modelsReady || !cameraReady) return;
    setCapturing(true);
    setCameraError('');
    try {
      const descriptors = [];
      for (let sample = 0; sample < 3; sample += 1) {
        prepareEnhancedFrame(videoRef.current, offscreenCanvasRef.current);
        const detections = await faceapi
          .detectAllFaces(offscreenCanvasRef.current, DETECTOR_OPTIONS)
          .withFaceLandmarks(true)
          .withFaceDescriptors();

        if (detections.length === 1) {
          descriptors.push(Array.from(detections[0].descriptor));
        } else if (detections.length > 1) {
          setCameraError('Multiple faces detected. Ensure only you are visible in the camera frame.');
          return;
        }

        if (sample < 2) {
          await new Promise((resolve) => setTimeout(resolve, 100));
        }
      }

      if (descriptors.length === 0) {
        setCameraError('No face detected. Position your face clearly in front of the camera.');
        return;
      }

      const averagedDescriptor = averageDescriptors(descriptors);
      await onCapture(averagedDescriptor);
    } catch (err) {
      setCameraError(err?.message || 'Failed to capture face biometrics. Please try again.');
    } finally {
      setCapturing(false);
    }
  };

  const isRegister = mode === 'register';
  const busy = submitting || capturing;

  let statusText = 'Loading face recognition models...';
  let statusColor = 'bg-[#E3EFEA] text-[#0D3B3D]';
  if (cameraError) {
    statusText = 'Camera unavailable';
    statusColor = 'bg-red-50 text-red-700';
  } else if (modelsReady && !cameraReady) {
    statusText = 'Starting camera...';
  } else if (modelsReady && cameraReady) {
    if (faceCount === 1) {
      statusText = 'Face detected — ready';
      statusColor = 'bg-emerald-50 text-emerald-700';
    } else if (faceCount > 1) {
      statusText = 'Multiple faces detected — only 1 allowed';
      statusColor = 'bg-amber-50 text-amber-700';
    } else {
      statusText = 'Position your face in the frame';
      statusColor = 'bg-amber-50 text-amber-700';
    }
  }

  return (
    <div className="space-y-4">
      <div
        className={`rounded-[14px] border bg-white p-3.5 space-y-2 transition-shadow ${
          lowLightActive ? 'border-amber-300 ring-4 ring-white/90 shadow-lg' : 'border-[#D6E5E0]'
        }`}
      >
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <p className="font-display text-sm font-bold text-[#0D2B2C]">
              {isRegister ? 'Register Face Biometrics' : 'Face Biometric Verification'}
            </p>
            <p className="text-xs text-[#5F7A78]">
              {email} • {intendedRole}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {lowLightActive && (
              <span className="text-[11px] font-semibold px-2 py-1 rounded-full bg-amber-50 text-amber-700">
                Low-Light Boost
              </span>
            )}
            <span className={`text-[11px] font-semibold px-2.5 py-1 rounded-full ${statusColor}`}>
              {statusText}
            </span>
          </div>
        </div>

        <div className="relative overflow-hidden rounded-[12px] bg-[#0D2B2C] aspect-[4/3] flex items-center justify-center">
          <video
            ref={videoRef}
            muted
            playsInline
            className={`w-full h-full object-cover scale-x-[-1] transition ${
              lowLightActive ? 'brightness-125 contrast-110' : ''
            }`}
          />
          <canvas
            ref={canvasRef}
            className="pointer-events-none absolute inset-0 w-full h-full scale-x-[-1]"
          />
          {!cameraReady && !cameraError && (
            <div className="absolute inset-0 flex items-center justify-center bg-[#0D2B2C]/80 text-white text-xs font-medium px-4 text-center">
              {modelsReady ? 'Initializing webcam...' : 'Loading face recognition models...'}
            </div>
          )}
        </div>

        {cameraError && (
          <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            {cameraError}
          </p>
        )}

        <p className="text-[11px] text-[#5F7A78] leading-relaxed">
          {isRegister
            ? 'Your face biometrics are not registered yet. Look directly at the camera to register your face (low-light boost activates automatically in dim rooms).'
            : 'Look directly at the camera to verify your identity and sign in to your portal.'}
        </p>
      </div>

      <button
        type="button"
        disabled={busy || !modelsReady || !cameraReady || faceCount !== 1}
        onClick={handleCaptureClick}
        className="pc-btn pc-btn-coral w-full py-3.5 px-5 flex items-center justify-center gap-2 disabled:opacity-60"
      >
        {busy
          ? isRegister
            ? 'Registering Face...'
            : 'Verifying Face...'
          : isRegister
          ? 'Capture & Register Face'
          : 'Verify Face & Sign In'}
      </button>

      <button
        type="button"
        disabled={busy}
        onClick={onBack}
        className="w-full py-2 text-xs font-semibold text-[#5F7A78] hover:text-[#0D2B2C] transition"
      >
        ← Change Email or Role
      </button>
    </div>
  );
}
