// Camera + ISBN barcode reader (docs/design/03 "Scan barcode", 08 S6 and S8).
// Reader: the browser's BarcodeDetector when it supports EAN-13, otherwise the vendored
// @zxing/library, loaded from this app only when a scan starts.
import { AppError, ErrorCode } from './errors.js';
import { fromBarcode } from './logic/isbn.js';

const ZXING_URL = './vendor/zxing/zxing-0.23.0.min.js';
const SAME_READS = 2;          // the same ISBN must be read twice, against one-off misreads
const OTHER_READS = 3;         // blurred ISBNs are sometimes misread as other codes, so one is not enough to say so
const PAUSE_MS = 60;           // between frames, so the page stays responsive
const CROP = { w: 0.92, h: 0.5 };   // part of the frame the fallback reader looks at
// ZXing copes badly with tilt and with large, grainy bars, so each frame tries the next size and angle
// (measured in Langkah 01: smaller images plus rotation read tilted codes that the plain call missed).
const TRIES = [0, -8, 8, -16, 16, -25, 25].flatMap(deg => [880, 550].map(width => ({ deg, width }))).concat({ deg: 90, width: 880 });

export async function hasNative() {
  try {
    return 'BarcodeDetector' in globalThis && (await BarcodeDetector.getSupportedFormats()).includes('ean_13');
  } catch { return false; }
}

let zxingLoad = null;
function loadZxing() {
  zxingLoad ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = ZXING_URL;
    s.onload = () => (globalThis.ZXing ? resolve(globalThis.ZXing) : reject(new Error('ZXing missing after load')));
    s.onerror = () => { s.remove(); reject(new Error('ZXing did not load')); };
    document.head.append(s);
  }).catch(err => { zxingLoad = null; throw err; });
  return zxingLoad;
}

function nativeReader() {
  const detector = new BarcodeDetector({ formats: ['ean_13'] });
  return async video => (await detector.detect(video)).map(b => b.rawValue);
}

async function zxingReader() {
  const Z = await loadZxing();
  const reader = new Z.EAN13Reader();
  const hints = new Map([[Z.DecodeHintType.TRY_HARDER, true]]);
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  let turn = 0;
  return async video => {
    const { deg, width } = TRIES[turn % TRIES.length];
    const sw = video.videoWidth * CROP.w;
    const sh = video.videoHeight * CROP.h;
    const k = Math.min(1, width / Math.max(sw, sh));
    canvas.width = Math.round(sw * k);
    canvas.height = Math.round(sh * k);
    ctx.imageSmoothingQuality = 'high';
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate(deg * Math.PI / 180);
    ctx.scale(k, k);
    ctx.drawImage(video, -video.videoWidth / 2, -video.videoHeight / 2);
    try {
      const bitmap = new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.HTMLCanvasElementLuminanceSource(canvas)));
      const text = reader.decode(bitmap, hints).getText();
      if (!fromBarcode(text)) turn++;      // an ISBN keeps this size and angle for the confirming read
      return [text];
    } catch { turn++; return []; }      // "not found" is reported as an exception on every empty frame
  };
}

function cameraError(err) {
  const name = err?.name || '';
  const code = name === 'NotAllowedError' || name === 'SecurityError' ? ErrorCode.CAMERA_DENIED : ErrorCode.CAMERA_UNAVAILABLE;
  return new AppError(code, undefined, { cause: name });
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

/**
 * Open the back camera and resolve with the first ISBN read. The camera is always switched off
 * before this settles: on success, on failure, and when `signal` aborts (rejects with AbortError).
 * @param {HTMLVideoElement} video
 * @param {{ signal: AbortSignal, engine?: 'auto'|'zxing', onReady?: (info: {engine: string, width: number, height: number}) => void,
 *   onOther?: () => void }} opts onOther: a barcode was read that is not an ISBN
 * @returns {Promise<{ isbn13: string, engine: 'native'|'zxing', ms: number }>} ms counts from the first camera frame
 */
export async function start(video, { signal, engine = 'auto', onReady, onOther }) {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new AppError(ErrorCode.CAMERA_UNAVAILABLE, 'Kamera hanya bisa dipakai lewat HTTPS atau localhost. Ketik ISBN sebagai gantinya.');
  }
  let stream = null;
  const off = () => {
    stream?.getTracks().forEach(t => t.stop());
    video.srcObject = null;
  };
  signal.addEventListener('abort', off, { once: true });
  try {
    signal.throwIfAborted();
    const used = engine === 'auto' && await hasNative() ? 'native' : 'zxing';
    // Ask for the camera and load the reader together; a reader failure must still release the camera.
    const readerLoad = (used === 'native' ? Promise.resolve(nativeReader()) : zxingReader());
    readerLoad.catch(() => {});
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
      });
    } catch (err) { signal.throwIfAborted(); throw cameraError(err); }
    signal.throwIfAborted();
    const track = stream.getVideoTracks()[0];
    if (track.getCapabilities?.().focusMode?.includes('continuous')) {
      await track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
    }
    video.srcObject = stream;
    await video.play().catch(err => { signal.throwIfAborted(); throw cameraError(err); });
    const read = await readerLoad.catch(err => { throw new AppError(ErrorCode.SCANNER_FAILED, undefined, { cause: String(err?.message || err) }); });
    signal.throwIfAborted();
    onReady?.({ engine: used, width: video.videoWidth, height: video.videoHeight });

    const t0 = performance.now();
    let last = null;
    let same = 0;
    const others = new Map();
    for (;;) {
      signal.throwIfAborted();
      if (track.readyState === 'ended') throw new AppError(ErrorCode.CAMERA_UNAVAILABLE);
      const values = video.readyState >= 2 && video.videoWidth ? await read(video).catch(() => []) : [];
      signal.throwIfAborted();
      const isbn13 = values.map(fromBarcode).find(Boolean);
      if (isbn13) {
        same = isbn13 === last ? same + 1 : 1;
        last = isbn13;
        if (same >= SAME_READS) return { isbn13, engine: used, ms: Math.round(performance.now() - t0) };
      } else if (values.length) {
        others.set(values[0], (others.get(values[0]) || 0) + 1);
        if (others.get(values[0]) === OTHER_READS) onOther?.();
      }
      await sleep(PAUSE_MS);
    }
  } finally {
    signal.removeEventListener('abort', off);
    off();
  }
}
