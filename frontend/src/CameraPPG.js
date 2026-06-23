import React, { useRef, useState, useEffect, useCallback } from "react";

/* Camera-Based PPG Vital Signs Detector v4 — REAL-TIME SIGNAL PROCESSING
   Face Mode  -> GREEN channel from forehead ROI (rPPG)
   Finger Mode -> RED channel (traditional PPG)
   
   What's REAL:
   - Heart Rate: FFT (Fast Fourier Transform) of the PPG signal — LIVE updates
   - Resp Rate: Low-frequency modulation of the PPG envelope (RIIV method)
   What's ESTIMATED:
   - SpO2: Needs infrared sensor — we use AC/DC ratio approximation
   
   v4 Improvements:
   - requestAnimationFrame for smooth frame-synced sampling
   - Adaptive signal normalization
   - Faster calibration (5s instead of 10s)
   - Continuous real-time vital updates every frame
   - Larger face ROI for better signal capture
   - Lower SNR threshold for laptop webcam compatibility
*/

const MIN_MEASURE_SEC = 5;

/* ─── Moving Average ─── */
function movingAverage(arr, win) {
  const result = [];
  const half = Math.floor(win / 2);
  for (let i = 0; i < arr.length; i++) {
    let sum = 0, count = 0;
    for (let j = Math.max(0, i - half); j <= Math.min(arr.length - 1, i + half); j++) {
      sum += arr[j]; count++;
    }
    result.push(sum / count);
  }
  return result;
}

/* ─── Detrend: remove slow drift ─── */
function detrend(signal) {
  const n = signal.length;
  if (n < 2) return signal;
  // Linear detrend: subtract best-fit line
  let sx = 0, sy = 0, sxx = 0, sxy = 0;
  for (let i = 0; i < n; i++) {
    sx += i; sy += signal[i]; sxx += i * i; sxy += i * signal[i];
  }
  const denom = n * sxx - sx * sx;
  if (denom === 0) return signal;
  const slope = (n * sxy - sx * sy) / denom;
  const intercept = (sy - slope * sx) / n;
  return signal.map((v, i) => v - (slope * i + intercept));
}

/* ─── Hamming Window ─── */
function hammingWindow(n) {
  const w = [];
  for (let i = 0; i < n; i++) w.push(0.54 - 0.46 * Math.cos(2 * Math.PI * i / (n - 1)));
  return w;
}

/* ─── FFT (Cooley-Tukey radix-2, real input) ─── */
function fft(signal) {
  // Pad to next power of 2
  let n = 1;
  while (n < signal.length) n *= 2;
  const re = new Array(n).fill(0);
  const im = new Array(n).fill(0);
  for (let i = 0; i < signal.length; i++) re[i] = signal[i];

  // Bit-reversal permutation
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }

  // FFT butterflies
  for (let len = 2; len <= n; len *= 2) {
    const ang = -2 * Math.PI / len;
    const wRe = Math.cos(ang), wIm = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let curRe = 1, curIm = 0;
      for (let j = 0; j < len / 2; j++) {
        const uRe = re[i + j], uIm = im[i + j];
        const vRe = re[i + j + len / 2] * curRe - im[i + j + len / 2] * curIm;
        const vIm = re[i + j + len / 2] * curIm + im[i + j + len / 2] * curRe;
        re[i + j] = uRe + vRe; im[i + j] = uIm + vIm;
        re[i + j + len / 2] = uRe - vRe; im[i + j + len / 2] = uIm - vIm;
        const newCurRe = curRe * wRe - curIm * wIm;
        curIm = curRe * wIm + curIm * wRe;
        curRe = newCurRe;
      }
    }
  }
  // Power spectrum (magnitude squared)
  const power = [];
  for (let i = 0; i < n / 2; i++) power.push(re[i] * re[i] + im[i] * im[i]);
  return { power, n };
}

/* ─── Heart Rate via FFT (REAL) ─── */
function computeHeartRateFFT(signal, fps) {
  if (signal.length < fps * 6) return null;

  // Use last 10 seconds
  const useLen = Math.min(signal.length, Math.round(fps * 10));
  const seg = signal.slice(-useLen);

  // Detrend + window
  const detrended = detrend(seg);
  const win = hammingWindow(detrended.length);
  const windowed = detrended.map((v, i) => v * win[i]);

  // FFT
  const { power, n } = fft(windowed);
  const freqRes = fps / n; // Hz per bin

  // Find peak in heart rate range: 0.75 Hz (45 BPM) to 3.0 Hz (180 BPM)
  const minBin = Math.ceil(0.75 / freqRes);
  const maxBin = Math.min(Math.floor(3.0 / freqRes), power.length - 1);

  let maxPower = 0, peakBin = -1;
  for (let i = minBin; i <= maxBin; i++) {
    if (power[i] > maxPower) { maxPower = power[i]; peakBin = i; }
  }
  if (peakBin < 0) return null;

  // Parabolic interpolation for sub-bin accuracy
  let peakFreq = peakBin * freqRes;
  if (peakBin > 0 && peakBin < power.length - 1) {
    const a = power[peakBin - 1], b = power[peakBin], c = power[peakBin + 1];
    const delta = 0.5 * (a - c) / (a - 2 * b + c);
    if (Math.abs(delta) < 1) peakFreq = (peakBin + delta) * freqRes;
  }

  // SNR check: peak power should be above average (lowered for webcam compatibility)
  let totalPower = 0;
  for (let i = minBin; i <= maxBin; i++) totalPower += power[i];
  const avgPower = totalPower / (maxBin - minBin + 1);
  if (maxPower < avgPower * 1.5) return null; // relaxed threshold for real-time

  const bpm = Math.round(peakFreq * 60);
  return (bpm >= 45 && bpm <= 180) ? bpm : null;
}

/* ─── Respiratory Rate from PPG envelope (REAL — RIIV method) ─── */
function computeRespRate(signal, fps) {
  if (signal.length < fps * 10) return null;

  // Get signal envelope using moving average of absolute values
  const seg = signal.slice(-Math.round(fps * 15));
  const detrended = detrend(seg);

  // Compute envelope: smooth the absolute signal with a wide window
  const absSignal = detrended.map(Math.abs);
  const envelope = movingAverage(absSignal, Math.round(fps * 0.5));

  // Detrend and window the envelope
  const envDetrended = detrend(envelope);
  const win = hammingWindow(envDetrended.length);
  const windowed = envDetrended.map((v, i) => v * win[i]);

  // FFT of envelope
  const { power, n } = fft(windowed);
  const freqRes = fps / n;

  // Find peak in respiratory range: 0.15 Hz (9 br/min) to 0.5 Hz (30 br/min)
  const minBin = Math.ceil(0.15 / freqRes);
  const maxBin = Math.min(Math.floor(0.5 / freqRes), power.length - 1);

  let maxPower = 0, peakBin = -1;
  for (let i = minBin; i <= maxBin; i++) {
    if (power[i] > maxPower) { maxPower = power[i]; peakBin = i; }
  }
  if (peakBin < 0) return null;

  // SNR check (relaxed for real-time)
  let totalPower = 0;
  for (let i = minBin; i <= maxBin; i++) totalPower += power[i];
  const avgPower = totalPower / (maxBin - minBin + 1);
  if (maxPower < avgPower * 1.5) return null;

  const rr = Math.round(peakBin * freqRes * 60);
  return (rr >= 8 && rr <= 30) ? rr : null;
}

/* ─── SpO2 (ESTIMATED — needs IR for real measurement) ─── */
function estimateSpO2(signal, rSignal, fps) {
  // AC/DC ratio method (approximate — webcam doesn't have IR)
  // We use red channel AC/DC as a proxy
  if (!rSignal || rSignal.length < fps * 5) return null;
  const recent = rSignal.slice(-Math.round(fps * 5));
  const mean = recent.reduce((a, b) => a + b, 0) / recent.length;
  if (mean < 10) return null;
  const ac = Math.sqrt(recent.reduce((s, v) => s + (v - mean) ** 2, 0) / recent.length);
  const ratio = ac / mean; // pulsatility index
  // Map: low pulsatility (~0.001-0.02) = high SpO2, high = lower
  // This is an APPROXIMATION, not medically accurate
  let spo2 = Math.round(99 - ratio * 200);
  return Math.max(90, Math.min(99, spo2));
}

const PPGWaveCanvas = ({ signal, color = "#00ff88", height = 120 }) => {
  const canvasRef = useRef(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const W = canvas.width, H = canvas.height;
    ctx.fillStyle = "#0a0a1e";
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "rgba(0,255,100,0.06)";
    ctx.lineWidth = 0.5;
    for (let y = 0; y < H; y += 20) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    for (let x = 0; x < W; x += 30) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    if (signal.length < 5) {
      ctx.strokeStyle = "#333"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, H / 2); ctx.lineTo(W, H / 2); ctx.stroke();
      ctx.fillStyle = "#444"; ctx.font = "13px sans-serif"; ctx.textAlign = "center";
      ctx.fillText("Waiting for signal...", W / 2, H / 2 - 10);
      return;
    }
    const useLen = Math.min(signal.length, 250);
    const seg = signal.slice(-useLen);
    const min = Math.min(...seg), max = Math.max(...seg);
    const range = max - min || 1;
    ctx.strokeStyle = color; ctx.lineWidth = 2;
    ctx.shadowColor = color; ctx.shadowBlur = 8;
    ctx.beginPath();
    for (let i = 0; i < seg.length; i++) {
      const x = (i / (seg.length - 1)) * W;
      const y = H - ((seg[i] - min) / range) * (H * 0.8) - H * 0.1;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.shadowBlur = 0;
    const endX = W;
    const grad = ctx.createLinearGradient(endX - 50, 0, endX, 0);
    grad.addColorStop(0, "transparent");
    grad.addColorStop(1, color + "40");
    ctx.fillStyle = grad;
    ctx.fillRect(endX - 50, 0, 50, H);
  }, [signal, color, height]);
  return (
    <canvas ref={canvasRef} width={600} height={height}
      style={{ width: "100%", height, borderRadius: "0 0 8px 8px", background: "#0a0a1e", display: "block" }} />
  );
};

const FaceROIOverlay = () => (
  <div style={{
    position: "absolute", top: "10%", left: "20%", width: "60%", height: "40%",
    border: "2px dashed #00ff88", borderRadius: 8, pointerEvents: "none", opacity: 0.7,
  }}>
    <span style={{
      position: "absolute", bottom: -20, left: "50%", transform: "translateX(-50%)",
      fontSize: 10, color: "#00ff88", whiteSpace: "nowrap", textShadow: "0 0 4px #000",
    }}>forehead region (expanded)</span>
  </div>
);

const CameraPPG = ({ onVitalsDetected }) => {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null); // requestAnimationFrame ID

  const [measuring, setMeasuring] = useState(false);
  const [bpm, setBpm] = useState(null);
  const [spo2, setSpo2] = useState(null);
  const [respRate, setRespRate] = useState(null);
  const [signalQuality, setSignalQuality] = useState(0);
  const [signalDetected, setSignalDetected] = useState(false);
  const [displaySignal, setDisplaySignal] = useState([]);
  const [statusMsg, setStatusMsg] = useState("Click Start to begin real-time detection");
  const [elapsed, setElapsed] = useState(0);
  const [cameraMode, setCameraMode] = useState("face");
  const [liveMode, setLiveMode] = useState(true); // auto-send vitals continuously

  const signalBufRef = useRef([]);
  const rAvgBufRef = useRef([]);
  const bAvgBufRef = useRef([]);
  const startTimeRef = useRef(null);
  const frameCountRef = useRef(0);
  const bpmHistoryRef = useRef([]);
  const lastSampleTime = useRef(0);
  const normalizeRef = useRef({ mean: 0, std: 1 }); // running normalization stats

  const startCamera = useCallback(async () => {
    try {
      const facingMode = cameraMode === "finger" ? "environment" : "user";
      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode, width: { ideal: 320 }, height: { ideal: 240 }, frameRate: { ideal: 30 } },
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 320 }, height: { ideal: 240 }, frameRate: { ideal: 30 } },
        });
      }
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      if (cameraMode === "finger") {
        const track = stream.getVideoTracks()[0];
        try { await track.applyConstraints({ advanced: [{ torch: true }] }); } catch {}
      }
      return true;
    } catch (err) {
      console.error("Camera error:", err);
      setStatusMsg("Camera access denied. Please allow camera permission.");
      return false;
    }
  }, [cameraMode]);

  const stopCamera = useCallback(() => {
    if (rafRef.current) { cancelAnimationFrame(rafRef.current); rafRef.current = null; }
    if (streamRef.current) { streamRef.current.getTracks().forEach(t => t.stop()); streamRef.current = null; }
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  const sampleFrame = useCallback((timestamp) => {
    // Throttle to ~30fps using requestAnimationFrame
    if (timestamp - lastSampleTime.current < 30) {
      rafRef.current = requestAnimationFrame(sampleFrame);
      return;
    }
    lastSampleTime.current = timestamp;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.paused || video.ended) {
      rafRef.current = requestAnimationFrame(sampleFrame);
      return;
    }
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    const sw = 80, sh = 60; // Higher resolution for better signal
    canvas.width = sw; canvas.height = sh;
    ctx.drawImage(video, 0, 0, sw, sh);

    let rSum = 0, gSum = 0, bSum = 0, count = 0;
    if (cameraMode === "face") {
      // Expanded ROI: wider & taller forehead region for better signal
      const x1 = Math.floor(sw * 0.2), x2 = Math.floor(sw * 0.8);
      const y1 = Math.floor(sh * 0.1), y2 = Math.floor(sh * 0.5);
      const roiData = ctx.getImageData(x1, y1, x2 - x1, y2 - y1);
      const d = roiData.data;
      for (let i = 0; i < d.length; i += 4) { rSum += d[i]; gSum += d[i+1]; bSum += d[i+2]; count++; }
    } else {
      const imgData = ctx.getImageData(0, 0, sw, sh);
      const d = imgData.data;
      for (let i = 0; i < d.length; i += 4) { rSum += d[i]; gSum += d[i+1]; bSum += d[i+2]; count++; }
    }
    if (count === 0) { rafRef.current = requestAnimationFrame(sampleFrame); return; }
    const rAvg = rSum / count, gAvg = gSum / count, bAvg = bSum / count;

    let validSignal = false;
    if (cameraMode === "finger") {
      validSignal = rAvg > 60 && rAvg > gAvg * 1.15; // relaxed for more devices
    } else {
      validSignal = (rAvg + gAvg + bAvg) / 3 > 15; // very low threshold for any face
    }
    setSignalDetected(validSignal);
    if (!validSignal) {
      setStatusMsg(cameraMode === "finger"
        ? "Cover the camera lens with your fingertip"
        : "Position your face in the frame — ensure lighting");
      rafRef.current = requestAnimationFrame(sampleFrame);
      return;
    }

    // Normalize the PPG signal for stable detection
    const rawPPG = cameraMode === "face" ? gAvg : rAvg;
    const buf = signalBufRef.current;
    // Update running normalization stats every 30 frames
    if (buf.length > 0 && buf.length % 30 === 0) {
      const recent = buf.slice(-120);
      const m = recent.reduce((a, b) => a + b, 0) / recent.length;
      const s = Math.sqrt(recent.reduce((acc, v) => acc + (v - m) ** 2, 0) / recent.length) || 1;
      normalizeRef.current = { mean: m, std: s };
    }
    const { mean: nMean, std: nStd } = normalizeRef.current;
    const ppgValue = buf.length > 60 ? (rawPPG - nMean) / nStd : rawPPG;

    signalBufRef.current.push(ppgValue);
    rAvgBufRef.current.push(rAvg);
    bAvgBufRef.current.push(bAvg);

    const maxBuf = 600; // slightly larger buffer for better FFT resolution
    if (signalBufRef.current.length > maxBuf) {
      signalBufRef.current = signalBufRef.current.slice(-maxBuf);
      rAvgBufRef.current = rAvgBufRef.current.slice(-maxBuf);
      bAvgBufRef.current = bAvgBufRef.current.slice(-maxBuf);
    }

    frameCountRef.current++;
    const elapsedSec = (Date.now() - startTimeRef.current) / 1000;
    setElapsed(Math.floor(elapsedSec));

    // Adaptive signal quality based on variance-to-noise ratio
    if (signalBufRef.current.length > 20) {
      const recent = signalBufRef.current.slice(-90);
      const mean = recent.reduce((a, b) => a + b, 0) / recent.length;
      const variance = recent.reduce((s, v) => s + (v - mean) ** 2, 0) / recent.length;
      // Adaptive: higher signal variance = more pulsatile = better quality
      const q = Math.min(100, Math.round(variance * (cameraMode === "face" ? 50 : 8)));
      setSignalQuality(Math.max(5, q));
    }

    // Update waveform display every 2 frames for performance
    if (frameCountRef.current % 2 === 0) {
      setDisplaySignal([...signalBufRef.current.slice(-300)]);
    }

    // REAL-TIME ANALYSIS: Run FFT every frame after calibration period
    if (elapsedSec >= MIN_MEASURE_SEC && signalBufRef.current.length > 60) {
      const fps = frameCountRef.current / elapsedSec;

      // REAL: FFT-based heart rate — runs EVERY FRAME for live updates
      const detectedBpm = computeHeartRateFFT(signalBufRef.current, fps);
      if (detectedBpm) {
        bpmHistoryRef.current.push(detectedBpm);
        // Keep shorter history (6) for faster response to changes
        if (bpmHistoryRef.current.length > 6) bpmHistoryRef.current = bpmHistoryRef.current.slice(-6);
        const smoothBpm = Math.round(
          bpmHistoryRef.current.reduce((a, b) => a + b, 0) / bpmHistoryRef.current.length
        );
        setBpm(smoothBpm);
        setStatusMsg("LIVE Heart Rate: " + smoothBpm + " BPM (FFT) — " + Math.round(elapsedSec) + "s");

        // ESTIMATED: SpO2
        const newSpo2 = estimateSpO2(signalBufRef.current, rAvgBufRef.current, fps);
        setSpo2(newSpo2);

        // REAL: Respiratory rate from PPG envelope (RIIV)
        let newRR = respRate;
        if (signalBufRef.current.length > fps * 8) {
          const rr = computeRespRate(signalBufRef.current, fps);
          if (rr) { setRespRate(rr); newRR = rr; }
        }

        // Real-time callback: send vitals to parent continuously
        if (liveMode && onVitalsDetected && frameCountRef.current % 15 === 0) {
          onVitalsDetected({ heart_rate: smoothBpm, spo2: newSpo2, respiratory_rate: newRR });
        }
      } else {
        setStatusMsg(elapsedSec < 12
          ? "Analyzing via FFT... keep still (" + Math.round(elapsedSec) + "s)"
          : "Weak signal — try better lighting or stay still");
      }
    } else {
      const remaining = Math.ceil(MIN_MEASURE_SEC - elapsedSec);
      setStatusMsg(remaining > 0
        ? "Calibrating... " + remaining + "s — stay still"
        : "Running initial FFT analysis...");
    }

    // Continue the animation loop
    rafRef.current = requestAnimationFrame(sampleFrame);
  }, [cameraMode, liveMode, onVitalsDetected, respRate]);

  const startMeasuring = async () => {
    signalBufRef.current = [];
    rAvgBufRef.current = [];
    bAvgBufRef.current = [];
    bpmHistoryRef.current = [];
    frameCountRef.current = 0;
    startTimeRef.current = Date.now();
    setBpm(null); setSpo2(null); setRespRate(null);
    setSignalQuality(0); setSignalDetected(false);
    setDisplaySignal([]); setElapsed(0);
    setStatusMsg("Starting camera...");
    const ok = await startCamera();
    if (ok) {
      setMeasuring(true);
      setStatusMsg(cameraMode === "face"
        ? "Face the camera — real-time detection active..."
        : "Cover camera with finger — real-time detection active...");
      // Use requestAnimationFrame for frame-synced sampling
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(sampleFrame);
    }
  };

  const stopMeasuring = useCallback(() => {
    setMeasuring(false);
    stopCamera();
    if (bpm) {
      setStatusMsg("Measurement complete - " + bpm + " BPM");
      if (onVitalsDetected) onVitalsDetected({ heart_rate: bpm, spo2, respiratory_rate: respRate });
    } else {
      setStatusMsg("Measurement stopped. Try again with more time.");
    }
  }, [bpm, spo2, respRate, stopCamera, onVitalsDetected]);

  useEffect(() => { return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); stopCamera(); }; }, [stopCamera]);

  // Restart animation loop when sampleFrame changes (cameraMode switch)
  useEffect(() => {
    if (measuring) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(sampleFrame);
    }
  }, [sampleFrame, measuring]);

  const waveColor = cameraMode === "face" ? "#00ff88" : "#ff3366";

  return (
    <div style={cs.container}>
      <div style={cs.header}>
        <div>
          <h3 style={{ margin: 0, fontSize: 18, color: waveColor }}>
            {measuring ? "LIVE" : "Camera"} Vital Signs Detection
            {measuring && <span style={{ display: "inline-block", width: 8, height: 8, borderRadius: "50%", background: "#ff3333", marginLeft: 8, animation: "pulse 1s infinite" }} />}
          </h3>
          <p style={{ margin: "4px 0 0", fontSize: 12, color: "#888" }}>
            {cameraMode === "face"
              ? "Real-time pulse detection from skin color changes (rPPG)"
              : "Real-time PPG detection — cover lens with fingertip"}
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <label style={{ fontSize: 11, color: "#888", display: "flex", alignItems: "center", gap: 4, cursor: "pointer" }}>
            <input type="checkbox" checked={liveMode} onChange={e => setLiveMode(e.target.checked)}
              style={{ accentColor: waveColor }} />
            Live Sync
          </label>
          <select value={cameraMode}
            onChange={e => { setCameraMode(e.target.value); if (measuring) stopMeasuring(); }}
            style={cs.modeSelect} disabled={measuring}>
            <option value="face">Face Mode (Recommended)</option>
            <option value="finger">Finger Mode (Mobile)</option>
          </select>
        </div>
      </div>

      <div style={cs.cameraRow}>
        <div style={cs.cameraBox}>
          <video ref={videoRef} style={{
            width: "100%", height: 220, objectFit: "cover",
            borderRadius: "10px 10px 0 0", background: "#000",
            transform: cameraMode === "face" ? "scaleX(-1)" : "none",
          }} playsInline muted />
          <canvas ref={canvasRef} style={{ display: "none" }} />
          {measuring && cameraMode === "face" && <FaceROIOverlay />}
          {!measuring && (
            <div style={cs.cameraOverlay}>
              <div style={{ textAlign: "center" }}>
                <div style={{ fontSize: 52, marginBottom: 6 }}>{cameraMode === "face" ? "\uD83D\uDE0A" : "\uD83D\uDC46"}</div>
                <div style={{ fontSize: 13, color: "#ccc", padding: "0 10px" }}>
                  {cameraMode === "face" ? "Click Start - look at camera" : "Click Start - cover camera with finger"}
                </div>
              </div>
            </div>
          )}
          <div style={{
            display: "flex", justifyContent: "space-between", padding: "6px 10px",
            background: "#0a0a1e", borderTop: "1px solid #222",
          }}>
            <span style={{ fontSize: 11, color: signalDetected ? "#00ff88" : elapsed > 0 ? "#ff4444" : "#666" }}>
              {signalDetected ? "Signal Detected" : elapsed > 0 ? "No Signal" : "Standby"}
            </span>
            <span style={{ fontSize: 11, color: "#888" }}>{elapsed}s</span>
          </div>
        </div>

        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{
            padding: "8px 12px", background: waveColor + "0a",
            borderBottom: "1px solid #222", borderRadius: "10px 10px 0 0",
            fontSize: 13, fontWeight: 700, color: waveColor,
            display: "flex", justifyContent: "space-between",
          }}>
            <span>PPG Waveform ({cameraMode === "face" ? "Green Ch." : "Red Ch."})</span>
            <span style={{ color: signalQuality > 40 ? "#00ff88" : signalQuality > 15 ? "#ffaa00" : "#ff4444" }}>
              Quality: {signalQuality}%
            </span>
          </div>
          <PPGWaveCanvas signal={displaySignal} color={waveColor} height={180} />
          <div style={{ height: 5, background: "#111", borderRadius: "0 0 4px 4px" }}>
            <div style={{
              height: "100%", width: signalQuality + "%", borderRadius: 4,
              background: signalQuality > 50 ? "#00ff88" : signalQuality > 25 ? "#ffaa00" : "#ff4444",
              transition: "width 0.5s",
            }} />
          </div>
        </div>
      </div>

      <div style={{
        padding: "10px 16px", textAlign: "center", fontSize: 14,
        color: bpm ? "#00ff88" : signalDetected ? "#ffcc00" : "#ff8866",
        fontWeight: 600, background: "rgba(255,255,255,0.03)",
        borderRadius: 8, margin: "12px 0",
        border: "1px solid " + (bpm ? "#00ff8833" : "#33333366"),
      }}>
        {statusMsg}
      </div>

      <div style={cs.vitalsRow}>
        <VitalCard label="Heart Rate" value={bpm} unit="BPM" color="#ff3366"
          method="FFT Analysis" methodReal={true}
          status={bpm ? (bpm < 60 ? "Below normal" : bpm > 100 ? "Elevated" : "Normal") : null}
          statusColor={bpm ? (bpm < 60 ? "#3b82f6" : bpm > 100 ? "#ff4444" : "#00ff88") : null} />
        <VitalCard label="SpO2" value={spo2} unit="%" color="#3b82f6"
          method="Estimated (no IR)" methodReal={false}
          status={spo2 ? (spo2 >= 95 ? "Healthy" : spo2 >= 90 ? "Low" : "Critical") : null}
          statusColor={spo2 ? (spo2 >= 95 ? "#00ff88" : spo2 >= 90 ? "#ffaa00" : "#ff4444") : null} />
        <VitalCard label="Resp. Rate" value={respRate} unit="br/min" color="#aa66ff"
          method="PPG Envelope (RIIV)" methodReal={true}
          status={respRate ? (respRate >= 12 && respRate <= 20 ? "Normal" : "Check") : null}
          statusColor={respRate ? (respRate >= 12 && respRate <= 20 ? "#00ff88" : "#ffaa00") : null} />
      </div>

      <div style={{ display: "flex", gap: 12, marginTop: 14 }}>
        {!measuring ? (
          <button onClick={startMeasuring} style={cs.startBtn}>Start Measuring</button>
        ) : (
          <button onClick={stopMeasuring} style={cs.stopBtn}>Stop and Use Results</button>
        )}
        {bpm && !measuring && (
          <button onClick={() => onVitalsDetected && onVitalsDetected({ heart_rate: bpm, spo2, respiratory_rate: respRate })}
            style={cs.applyBtn}>Apply {bpm} BPM to Form</button>
        )}
      </div>

      <div style={{ marginTop: 14, padding: "12px 16px", background: "rgba(255,255,255,0.03)", borderRadius: 8, border: "1px solid #222" }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: "#aaa", marginBottom: 6 }}>Tips for accurate results:</div>
        <div style={{ fontSize: 12, color: "#777", lineHeight: 1.9 }}>
          {cameraMode === "face" ? (<>
            1. Face the camera directly with <b style={{ color: "#00ff88" }}>good, even lighting</b> on your face<br />
            2. Keep your <b style={{ color: "#00ff88" }}>forehead visible</b> - the green box shows the sampling area<br />
            3. Stay <b style={{ color: "#00ff88" }}>completely still</b> - even slight movement corrupts the signal<br />
            4. Wait <b style={{ color: "#00ff88" }}>10-20 seconds</b> for detection<br />
            5. Avoid backlight - face should be <b style={{ color: "#00ff88" }}>brighter than background</b>
          </>) : (<>
            1. Cover the <b style={{ color: "#ff3366" }}>rear camera lens</b> with your fingertip (best on mobile)<br />
            2. The flash may turn on to help detect blood flow<br />
            3. Press gently - <b style={{ color: "#ff3366" }}>do not press too hard</b><br />
            4. Wait <b style={{ color: "#ff3366" }}>10-15 seconds</b> for readings<br />
            5. On laptop, use <b style={{ color: "#ff3366" }}>Face Mode</b> instead
          </>)}
        </div>
        <div style={{ fontSize: 11, color: "#555", marginTop: 8, fontStyle: "italic" }}>
          This is an estimation using camera-based PPG. For medical decisions, use a certified device.
        </div>
      </div>
    </div>
  );
};

const VitalCard = ({ label, value, unit, color, status, statusColor, method, methodReal }) => (
  <div style={{ ...cs.vitalCard, borderColor: value ? color : "#333" }}>
    <div style={{ fontSize: 11, color: "#888", textTransform: "uppercase", letterSpacing: 1 }}>{label}</div>
    <div style={{
      fontSize: 40, fontWeight: 900, color: value ? color : "#333",
      fontFamily: "'Courier New', monospace", lineHeight: 1.2, margin: "6px 0 2px",
    }}>{value ?? "--"}</div>
    <div style={{ fontSize: 13, color: "#555" }}>{unit}</div>
    {status && <div style={{ fontSize: 11, marginTop: 4, color: statusColor }}>{status}</div>}
    {method && (
      <div style={{
        fontSize: 9, marginTop: 6, padding: "2px 8px", borderRadius: 10,
        display: "inline-block",
        background: methodReal ? "rgba(0,255,100,0.1)" : "rgba(255,170,0,0.1)",
        color: methodReal ? "#00cc66" : "#cc8800",
        border: "1px solid " + (methodReal ? "#00cc6633" : "#cc880033"),
      }}>
        {methodReal ? "MEASURED" : "ESTIMATED"}: {method}
      </div>
    )}
  </div>
);

const cs = {
  container: { background: "rgba(10,10,30,0.9)", border: "2px solid #33446688", borderRadius: 14, padding: 20 },
  header: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16, flexWrap: "wrap", gap: 10 },
  modeSelect: { background: "#1a1a2e", color: "#fff", border: "1px solid #445", borderRadius: 8, padding: "8px 14px", fontSize: 13, cursor: "pointer", outline: "none" },
  cameraRow: { display: "flex", gap: 14, flexWrap: "wrap" },
  cameraBox: { width: 300, minWidth: 220, borderRadius: 12, overflow: "hidden", border: "2px solid #333", background: "#000", position: "relative", flexShrink: 0 },
  cameraOverlay: { position: "absolute", top: 0, left: 0, right: 0, bottom: 28, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(0,0,0,0.5)", pointerEvents: "none" },
  vitalsRow: { display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12 },
  vitalCard: { background: "rgba(0,0,0,0.5)", border: "1.5px solid #333", borderRadius: 12, padding: "14px 16px", textAlign: "center", transition: "border-color 0.5s" },
  startBtn: { flex: 1, padding: "14px", background: "linear-gradient(135deg, #00aa66, #0077cc)", border: "none", borderRadius: 12, color: "#fff", fontSize: 16, fontWeight: 800, cursor: "pointer" },
  stopBtn: { flex: 1, padding: "14px", background: "linear-gradient(135deg, #ff4400, #cc2200)", border: "none", borderRadius: 12, color: "#fff", fontSize: 16, fontWeight: 800, cursor: "pointer" },
  applyBtn: { flex: 1, padding: "14px", background: "linear-gradient(135deg, #00aa66, #008844)", border: "none", borderRadius: 12, color: "#fff", fontSize: 16, fontWeight: 800, cursor: "pointer" },
};

export default CameraPPG;
