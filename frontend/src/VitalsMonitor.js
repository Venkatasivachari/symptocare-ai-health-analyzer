import React, { useState, useEffect, useRef, useCallback } from "react";
import Header from "./Header";
import CameraPPG from "./CameraPPG";

/* ═══════════════════════════════════════════════════════════
   AI-Powered Vital Signs Monitor & Health Risk Dashboard
   ═══════════════════════════════════════════════════════════ */

const API = "http://localhost:8000/api/vitals";

/* ─── Animated ECG Waveform (Canvas) ─── */
const ECGWaveform = ({ heartRate, color = "#00ff88", active }) => {
  const canvasRef = useRef(null);
  const animRef = useRef(null);
  const offsetRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const W = canvas.width;
    const H = canvas.height;
    const bpm = heartRate || 72;
    const speed = 2.5;

    const draw = () => {
      offsetRef.current += speed;
      ctx.fillStyle = "rgba(10, 10, 30, 0.12)";
      ctx.fillRect(0, 0, W, H);

      // Grid lines
      ctx.strokeStyle = "rgba(0,255,100,0.06)";
      ctx.lineWidth = 0.5;
      for (let y = 0; y < H; y += 20) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
      }
      for (let x = 0; x < W; x += 20) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
      }

      // ECG trace
      ctx.strokeStyle = active ? color : "#555";
      ctx.lineWidth = 2.5;
      ctx.shadowColor = active ? color : "#333";
      ctx.shadowBlur = active ? 8 : 0;
      ctx.beginPath();

      const cycleLen = (60 / bpm) * 100;
      for (let x = 0; x < W; x++) {
        const t = ((x + offsetRef.current) % cycleLen) / cycleLen;
        let y = H / 2;

        if (active) {
          if (t < 0.08) y = H / 2 - 3 * Math.sin(t / 0.08 * Math.PI);          // P wave
          else if (t < 0.15) y = H / 2;                                           // PR segment
          else if (t < 0.17) y = H / 2 + 8;                                       // Q
          else if (t < 0.22) y = H / 2 - (H * 0.38) * Math.sin((t - 0.17) / 0.05 * Math.PI); // R peak
          else if (t < 0.25) y = H / 2 + 10;                                      // S
          else if (t < 0.35) y = H / 2;                                           // ST segment
          else if (t < 0.50) y = H / 2 - 6 * Math.sin((t - 0.35) / 0.15 * Math.PI); // T wave
          else y = H / 2;
        }

        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Scanning line
      const scanX = offsetRef.current % W;
      const grad = ctx.createLinearGradient(scanX - 30, 0, scanX, 0);
      grad.addColorStop(0, "transparent");
      grad.addColorStop(1, active ? "rgba(0,255,100,0.3)" : "rgba(100,100,100,0.15)");
      ctx.fillStyle = grad;
      ctx.fillRect(scanX - 30, 0, 30, H);

      animRef.current = requestAnimationFrame(draw);
    };

    // Initial clear
    ctx.fillStyle = "#0a0a1e";
    ctx.fillRect(0, 0, W, H);
    draw();

    return () => cancelAnimationFrame(animRef.current);
  }, [heartRate, color, active]);

  return (
    <canvas
      ref={canvasRef}
      width={800}
      height={120}
      style={{ width: "100%", height: 120, borderRadius: 10, background: "#0a0a1e", display: "block" }}
    />
  );
};

/* ─── Gauge Component ─── */
const VitalGauge = ({ label, icon, value, unit, ranges, zoneColor, status, message }) => {
  const min = ranges?.critical_low || 0;
  const max = ranges?.critical_high || 200;
  const pct = Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100));

  return (
    <div style={s.gaugeCard}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
        <span style={{ fontSize: 14, color: "#aaa" }}>{icon} {label}</span>
        <span style={{
          fontSize: 11, fontWeight: 700, padding: "2px 10px", borderRadius: 20,
          background: zoneColor + "22", color: zoneColor, border: `1px solid ${zoneColor}55`,
          textTransform: "uppercase",
        }}>{status}</span>
      </div>
      <div style={{ display: "flex", alignItems: "baseline", gap: 6, marginBottom: 6 }}>
        <span style={{ fontSize: 36, fontWeight: 900, color: zoneColor, fontFamily: "'Courier New', monospace" }}>
          {value}
        </span>
        <span style={{ fontSize: 14, color: "#888" }}>{unit}</span>
      </div>
      {/* Bar */}
      <div style={{ height: 8, background: "#222", borderRadius: 4, overflow: "hidden", marginBottom: 6 }}>
        <div style={{
          height: "100%", width: `${pct}%`, borderRadius: 4,
          background: `linear-gradient(90deg, ${zoneColor}88, ${zoneColor})`,
          transition: "width 0.8s ease, background 0.5s",
        }} />
      </div>
      <div style={{ fontSize: 11, color: "#777" }}>
        Normal: {ranges?.normal_low}–{ranges?.normal_high} {unit}
      </div>
      <div style={{ fontSize: 12, color: zoneColor, marginTop: 4 }}>{message}</div>
    </div>
  );
};

/* ═══════ MAIN COMPONENT ═══════ */
const VitalsMonitor = () => {
  const token = localStorage.getItem("symptocare_token");

  const [vitals, setVitals] = useState({
    heart_rate: "",
    systolic_bp: "",
    diastolic_bp: "",
    temperature: "",
    spo2: "",
    respiratory_rate: "",
    blood_glucose: "",
  });

  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState([]);
  const [ecgActive, setEcgActive] = useState(false);
  const [error, setError] = useState("");
  const [showCamera, setShowCamera] = useState(false);

  // Load history from localStorage
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("symptocare_vitals_history") || "[]");
      setHistory(saved.slice(0, 20));
    } catch { /* ignore */ }
  }, []);

  const saveHistory = useCallback((entry) => {
    setHistory((prev) => {
      const updated = [entry, ...prev].slice(0, 20);
      localStorage.setItem("symptocare_vitals_history", JSON.stringify(updated));
      return updated;
    });
  }, []);

  const handleChange = (field, val) => {
    setVitals((prev) => ({ ...prev, [field]: val }));
    if (field === "heart_rate" && val) setEcgActive(true);
  };

  const analyzeVitals = async () => {
    setError("");
    setLoading(true);
    try {
      const payload = {};
      for (const [k, v] of Object.entries(vitals)) {
        if (v !== "" && v !== null) payload[k] = parseFloat(v);
      }
      if (Object.keys(payload).length === 0) {
        setError("Please enter at least one vital sign.");
        setLoading(false);
        return;
      }

      const res = await fetch(`${API}/analyze`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || "Analysis failed");
      }

      const data = await res.json();
      setResult(data);
      setEcgActive(true);
      saveHistory({ ...data, vitals: { ...payload }, id: Date.now() });
    } catch (e) {
      setError(e.message || "Failed to analyze vitals");
    }
    setLoading(false);
  };

  const quickFill = () => {
    setVitals({
      heart_rate: "78",
      systolic_bp: "120",
      diastolic_bp: "80",
      temperature: "98.6",
      spo2: "98",
      respiratory_rate: "16",
      blood_glucose: "95",
    });
    setEcgActive(true);
  };

  const clearAll = () => {
    setVitals({ heart_rate: "", systolic_bp: "", diastolic_bp: "", temperature: "", spo2: "", respiratory_rate: "", blood_glucose: "" });
    setResult(null);
    setEcgActive(false);
    setError("");
  };

  /* ─── Camera vitals callback ─── */
  const handleCameraVitals = useCallback((detected) => {
    setVitals((prev) => ({
      ...prev,
      heart_rate: detected.heart_rate ? String(detected.heart_rate) : prev.heart_rate,
      spo2: detected.spo2 ? String(detected.spo2) : prev.spo2,
      respiratory_rate: detected.respiratory_rate ? String(detected.respiratory_rate) : prev.respiratory_rate,
    }));
    if (detected.heart_rate) setEcgActive(true);
  }, []);

  const FIELDS = [
    { key: "heart_rate", label: "Heart Rate", icon: "❤️", unit: "BPM", placeholder: "60-100" },
    { key: "systolic_bp", label: "Systolic BP", icon: "🩸", unit: "mmHg", placeholder: "90-120" },
    { key: "diastolic_bp", label: "Diastolic BP", icon: "🩸", unit: "mmHg", placeholder: "60-80" },
    { key: "temperature", label: "Temperature", icon: "🌡️", unit: "°F", placeholder: "97.0-99.1" },
    { key: "spo2", label: "SpO2", icon: "🫁", unit: "%", placeholder: "95-100" },
    { key: "respiratory_rate", label: "Resp. Rate", icon: "🌬️", unit: "/min", placeholder: "12-20" },
    { key: "blood_glucose", label: "Blood Glucose", icon: "🍬", unit: "mg/dL", placeholder: "70-140" },
  ];

  const triageEmoji = { RED: "🔴", ORANGE: "🟠", YELLOW: "🟡", GREEN: "🟢", BLUE: "🔵" };

  /* ═══════ RENDER ═══════ */
  return (
    <div style={{ minHeight: "100vh", background: "linear-gradient(135deg, #0a0a1e 0%, #1a1a3e 50%, #0a1a2e 100%)", color: "#fff" }}>
      <Header />
      <div style={{ maxWidth: 1100, margin: "0 auto", padding: "90px 16px 40px" }}>

        {/* ─── Title ─── */}
        <div style={{ textAlign: "center", marginBottom: 30 }}>
          <h1 style={{
            fontSize: 32, fontWeight: 900, margin: "0 0 8px",
            background: "linear-gradient(90deg, #00ff88, #00aaff, #aa66ff)",
            WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
          }}>
            🩺 AI Vital Signs Monitor
          </h1>
          <p style={{ color: "#8899aa", fontSize: 15, margin: 0 }}>
            Enter your vitals manually or detect them using your camera
          </p>
        </div>

        {/* ─── ECG Waveform ─── */}
        <div style={{ ...s.card, borderColor: ecgActive ? "#00ff88" : "#333", padding: 0, overflow: "hidden", marginBottom: 20 }}>
          <div style={{
            display: "flex", justifyContent: "space-between", alignItems: "center",
            padding: "10px 16px", background: "rgba(0,255,136,0.06)", borderBottom: "1px solid #222",
          }}>
            <span style={{ fontSize: 14, fontWeight: 700, color: "#00ff88" }}>
              📈 Live ECG Waveform {vitals.heart_rate && `— ${vitals.heart_rate} BPM`}
            </span>
            <span style={{
              width: 10, height: 10, borderRadius: "50%",
              background: ecgActive ? "#00ff88" : "#555",
              boxShadow: ecgActive ? "0 0 8px #00ff88" : "none",
              display: "inline-block",
            }} />
          </div>
          <ECGWaveform heartRate={parseFloat(vitals.heart_rate) || 72} active={ecgActive} />
        </div>

        {/* ─── Camera Detection Toggle ─── */}
        <div style={{ textAlign: "center", marginBottom: 20 }}>
          <button
            onClick={() => setShowCamera((v) => !v)}
            style={{
              padding: "12px 32px",
              background: showCamera
                ? "linear-gradient(135deg, #ff3366, #cc0044)"
                : "linear-gradient(135deg, #6633cc, #4400aa)",
              border: "none",
              borderRadius: 12,
              color: "#fff",
              fontSize: 16,
              fontWeight: 800,
              cursor: "pointer",
              transition: "all 0.3s",
              boxShadow: showCamera ? "0 0 20px rgba(255,51,102,0.4)" : "0 0 20px rgba(102,51,204,0.3)",
            }}
          >
            {showCamera ? "✕ Close Camera" : "📷 Detect Vitals Using Camera"}
          </button>
          <p style={{ fontSize: 12, color: "#666", marginTop: 6 }}>
            Use PPG (photoplethysmography) to detect Heart Rate, SpO2 & Respiratory Rate
          </p>
        </div>

        {/* ─── Camera PPG Component ─── */}
        {showCamera && (
          <div style={{ marginBottom: 20, animation: "slideUp 0.4s ease-out" }}>
            <CameraPPG onVitalsDetected={handleCameraVitals} />
          </div>
        )}

        {/* ─── Input Form ─── */}
        <div style={{ ...s.card, borderColor: "#3344aa", marginBottom: 20 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
            <h2 style={{ margin: 0, fontSize: 18, color: "#88aaff" }}>🔬 Enter Your Vital Signs</h2>
            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={quickFill} style={s.miniBtn}>⚡ Quick Fill (Normal)</button>
              <button onClick={clearAll} style={{ ...s.miniBtn, background: "#333", borderColor: "#555" }}>✕ Clear</button>
            </div>
          </div>

          <div style={s.inputGrid}>
            {FIELDS.map((f) => (
              <div key={f.key} style={s.inputGroup}>
                <label style={s.inputLabel}>{f.icon} {f.label} <span style={{ color: "#555" }}>({f.unit})</span></label>
                <input
                  type="number"
                  placeholder={f.placeholder}
                  value={vitals[f.key]}
                  onChange={(e) => handleChange(f.key, e.target.value)}
                  style={s.input}
                  step={f.key === "temperature" ? "0.1" : "1"}
                />
              </div>
            ))}
          </div>

          {error && <p style={{ color: "#ff4444", marginTop: 12, fontSize: 14 }}>⚠️ {error}</p>}

          <button
            onClick={analyzeVitals}
            disabled={loading}
            style={{
              ...s.analyzeBtn,
              opacity: loading ? 0.6 : 1,
              cursor: loading ? "not-allowed" : "pointer",
            }}
          >
            {loading ? "⏳ Analyzing..." : "🧠 Analyze Vitals with AI"}
          </button>
        </div>

        {/* ═══ RESULTS ═══ */}
        {result && (
          <>
            {/* ─── Triage Banner ─── */}
            <div style={{
              ...s.card, borderColor: result.triage_color, marginBottom: 20,
              background: `linear-gradient(135deg, ${result.triage_color}15, rgba(0,0,0,0.8))`,
              textAlign: "center", padding: "24px 20px",
              animation: "slideUp 0.5s ease-out",
            }}>
              <div style={{ fontSize: 48, marginBottom: 8 }}>{triageEmoji[result.triage_level] || "🔵"}</div>
              <div style={{
                fontSize: 42, fontWeight: 900, color: result.triage_color,
                fontFamily: "'Courier New', monospace", letterSpacing: 4,
              }}>
                TRIAGE: {result.triage_level}
              </div>
              <div style={{ fontSize: 15, color: "#ccc", marginTop: 6 }}>{result.triage_description}</div>
              <div style={{
                display: "inline-flex", alignItems: "center", gap: 12,
                marginTop: 16, padding: "10px 28px", borderRadius: 30,
                background: `${result.triage_color}22`, border: `2px solid ${result.triage_color}`,
              }}>
                <span style={{ fontSize: 14, color: "#aaa" }}>Overall Health Risk Score</span>
                <span style={{
                  fontSize: 36, fontWeight: 900, color: result.triage_color,
                  fontFamily: "'Courier New', monospace",
                }}>
                  {result.overall_risk_score}
                </span>
                <span style={{ color: "#666", fontSize: 14 }}>/ 100</span>
              </div>
            </div>

            {/* ─── Alerts ─── */}
            {result.alerts && result.alerts.length > 0 && (
              <div style={{
                ...s.card, marginBottom: 20,
                borderColor: result.alerts.some((a) => a.includes("🚨")) ? "#ef4444" : "#22c55e",
              }}>
                <h3 style={{ margin: "0 0 12px", fontSize: 16, color: result.alerts.some((a) => a.includes("🚨")) ? "#ff6666" : "#66ff88" }}>
                  {result.alerts.some((a) => a.includes("🚨")) ? "⚠️ Critical Alerts" : "✅ Status"}
                </h3>
                {result.alerts.map((a, i) => (
                  <div key={i} style={{
                    padding: "8px 14px", marginBottom: 6, borderRadius: 8,
                    background: a.includes("🚨") ? "rgba(239,68,68,0.12)" : "rgba(34,197,94,0.1)",
                    border: `1px solid ${a.includes("🚨") ? "#ef444444" : "#22c55e44"}`,
                    fontSize: 14, color: a.includes("🚨") ? "#ff8888" : "#88ffaa",
                  }}>{a}</div>
                ))}
              </div>
            )}

            {/* ─── Vital Gauges Grid ─── */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 16, marginBottom: 20 }}>
              {result.vitals_analysis.map((v) => (
                <VitalGauge
                  key={v.name}
                  label={v.label}
                  icon={v.icon}
                  value={v.value}
                  unit={v.unit}
                  ranges={v.ranges}
                  zoneColor={v.zone_color}
                  status={v.status}
                  message={v.message}
                />
              ))}
            </div>

            {/* ─── Health Tips ─── */}
            {result.health_tips && result.health_tips.length > 0 && (
              <div style={{ ...s.card, borderColor: "#aa66ff", marginBottom: 20 }}>
                <h3 style={{ margin: "0 0 14px", fontSize: 18, color: "#cc88ff" }}>💡 Personalized Health Tips</h3>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 10 }}>
                  {result.health_tips.map((tip, i) => (
                    <div key={i} style={{
                      padding: "10px 14px", borderRadius: 8,
                      background: "rgba(170,102,255,0.08)", border: "1px solid rgba(170,102,255,0.2)",
                      fontSize: 13, color: "#ddb8ff", lineHeight: 1.5,
                    }}>
                      <span style={{ color: "#aa66ff", fontWeight: 700 }}>💊</span> {tip}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {/* ─── History ─── */}
        {history.length > 0 && (
          <div style={{ ...s.card, borderColor: "#334455" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <h3 style={{ margin: 0, fontSize: 18, color: "#88aacc" }}>📊 Vitals History</h3>
              <button
                onClick={() => { localStorage.removeItem("symptocare_vitals_history"); setHistory([]); }}
                style={{ ...s.miniBtn, background: "#331111", borderColor: "#553333", color: "#ff8888" }}
              >
                🗑️ Clear History
              </button>
            </div>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                <thead>
                  <tr>
                    {["Time", "Triage", "Risk", "HR", "BP", "Temp", "SpO2", "RR", "Glucose"].map((h) => (
                      <th key={h} style={{ padding: "8px 10px", borderBottom: "1px solid #334", color: "#778", textAlign: "left", fontWeight: 600 }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {history.map((h, i) => (
                    <tr key={i} style={{ borderBottom: "1px solid #1a1a2e" }}>
                      <td style={s.td}>{new Date(h.timestamp).toLocaleTimeString()}</td>
                      <td style={s.td}>
                        <span style={{ color: h.triage_color, fontWeight: 800 }}>
                          {triageEmoji[h.triage_level]} {h.triage_level}
                        </span>
                      </td>
                      <td style={s.td}><span style={{ color: h.triage_color, fontWeight: 700 }}>{h.overall_risk_score}</span></td>
                      <td style={s.td}>{h.vitals?.heart_rate || "—"}</td>
                      <td style={s.td}>{h.vitals?.systolic_bp ? `${h.vitals.systolic_bp}/${h.vitals.diastolic_bp || "—"}` : "—"}</td>
                      <td style={s.td}>{h.vitals?.temperature || "—"}</td>
                      <td style={s.td}>{h.vitals?.spo2 || "—"}</td>
                      <td style={s.td}>{h.vitals?.respiratory_rate || "—"}</td>
                      <td style={s.td}>{h.vitals?.blood_glucose || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      <style>{`
        @keyframes slideUp { from{opacity:0;transform:translateY(20px)} to{opacity:1;transform:translateY(0)} }
        input[type=number]::-webkit-inner-spin-button,
        input[type=number]::-webkit-outer-spin-button { -webkit-appearance: none; margin: 0; }
        input[type=number] { -moz-appearance: textfield; }
      `}</style>
    </div>
  );
};

/* ═══════ STYLES ═══════ */
const s = {
  card: {
    background: "rgba(10,10,30,0.85)",
    border: "2px solid #333",
    borderRadius: 14,
    padding: 20,
    backdropFilter: "blur(10px)",
  },
  inputGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))",
    gap: 14,
  },
  inputGroup: {
    display: "flex",
    flexDirection: "column",
    gap: 4,
  },
  inputLabel: {
    fontSize: 13,
    color: "#99aacc",
    fontWeight: 600,
  },
  input: {
    background: "#111827",
    border: "1.5px solid #334155",
    borderRadius: 8,
    padding: "10px 14px",
    color: "#fff",
    fontSize: 16,
    fontWeight: 700,
    fontFamily: "'Courier New', monospace",
    outline: "none",
    transition: "border-color 0.3s",
  },
  analyzeBtn: {
    width: "100%",
    marginTop: 18,
    padding: "16px",
    background: "linear-gradient(135deg, #00aa66, #0066ff)",
    border: "none",
    borderRadius: 12,
    color: "#fff",
    fontSize: 18,
    fontWeight: 800,
    cursor: "pointer",
    transition: "all 0.3s",
    letterSpacing: 1,
  },
  miniBtn: {
    padding: "6px 14px",
    background: "rgba(0,102,255,0.15)",
    border: "1px solid rgba(0,102,255,0.3)",
    borderRadius: 8,
    color: "#88aaff",
    fontSize: 12,
    fontWeight: 600,
    cursor: "pointer",
  },
  gaugeCard: {
    background: "rgba(10,10,30,0.9)",
    border: "1.5px solid #2a2a40",
    borderRadius: 12,
    padding: 18,
    transition: "border-color 0.3s, box-shadow 0.3s",
  },
  td: {
    padding: "8px 10px",
    color: "#aab",
  },
};

export default VitalsMonitor;
