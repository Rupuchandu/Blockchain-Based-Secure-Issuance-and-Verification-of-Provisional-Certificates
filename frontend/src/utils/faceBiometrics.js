/**
 * Browser-native facial biometric feature extractor (128-d L2-normalized vector).
 * Uses FaceDetector API when available, with an oval center-crop fallback,
 * histogram equalization for lighting invariance, and spatial + gradient descriptors.
 */

export async function extractFaceDescriptorFromVideo(videoEl) {
  if (!videoEl || videoEl.readyState < 2 || !videoEl.videoWidth || !videoEl.videoHeight) {
    throw new Error('Camera is not ready yet. Please wait a moment and try again.');
  }

  const vw = videoEl.videoWidth;
  const vh = videoEl.videoHeight;

  // Default centered face bounding box (matches the oval guide)
  let sx = Math.round(vw * 0.27);
  let sy = Math.round(vh * 0.14);
  let sw = Math.round(vw * 0.46);
  let sh = Math.round(vh * 0.72);

  if (typeof window !== 'undefined' && 'FaceDetector' in window) {
    try {
      const detector = new window.FaceDetector({ fastMode: true, maxDetectedFaces: 1 });
      const faces = await detector.detect(videoEl);
      if (faces.length > 0 && faces[0].boundingBox) {
        const box = faces[0].boundingBox;
        sx = Math.max(0, Math.round(box.x));
        sy = Math.max(0, Math.round(box.y));
        sw = Math.min(vw - sx, Math.round(box.width));
        sh = Math.min(vh - sy, Math.round(box.height));
      }
    } catch {
      // Fallback to aligned oval region
    }
  }

  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(videoEl, sx, sy, sw, sh, 0, 0, size, size);

  const imgData = ctx.getImageData(0, 0, size, size).data;
  const gray = new Float32Array(size * size);
  const hist = new Uint32Array(256);

  let sumLum = 0;
  for (let i = 0; i < size * size; i += 1) {
    const idx = i * 4;
    const lum = Math.round(0.299 * imgData[idx] + 0.587 * imgData[idx + 1] + 0.114 * imgData[idx + 2]);
    gray[i] = lum;
    hist[lum] += 1;
    sumLum += lum;
  }

  const meanLum = sumLum / (size * size);
  if (meanLum < 18) {
    throw new Error('Camera frame is too dark. Please move to a well-lit area.');
  }

  // Histogram equalization for lighting invariance
  const cdf = new Float32Array(256);
  let cumulative = 0;
  for (let i = 0; i < 256; i += 1) {
    cumulative += hist[i];
    cdf[i] = cumulative / (size * size);
  }

  const eq = new Float32Array(size * size);
  for (let i = 0; i < size * size; i += 1) {
    eq[i] = cdf[gray[i]];
  }

  // 8x8 spatial blocks -> 64 mean intensity features + 64 gradient energy features = 128-d descriptor
  const grid = 8;
  const blockSize = size / grid;
  const descriptor = [];
  let totalEdgeEnergy = 0;

  for (let by = 0; by < grid; by += 1) {
    for (let bx = 0; bx < grid; bx += 1) {
      let blockSum = 0;
      let edgeSum = 0;
      const count = blockSize * blockSize;

      for (let py = 0; py < blockSize; py += 1) {
        const y = by * blockSize + py;
        for (let px = 0; px < blockSize; px += 1) {
          const x = bx * blockSize + px;
          const pos = y * size + x;
          const val = eq[pos];
          blockSum += val;

          const right = x + 1 < size ? eq[pos + 1] : val;
          const down = y + 1 < size ? eq[pos + size] : val;
          const grad = Math.abs(right - val) + Math.abs(down - val);
          edgeSum += grad;
        }
      }

      descriptor.push(blockSum / count);
      descriptor.push(edgeSum / count);
      totalEdgeEnergy += edgeSum / count;
    }
  }

  if (totalEdgeEnergy / (grid * grid) < 0.025) {
    throw new Error('No face details detected. Please uncover your camera and center your face.');
  }

  // L2 normalize
  const norm = Math.sqrt(descriptor.reduce((acc, v) => acc + v * v, 0));
  if (norm < 1e-6) {
    throw new Error('Unable to extract facial features. Please try again.');
  }

  return descriptor.map((v) => Number((v / norm).toFixed(6)));
}
