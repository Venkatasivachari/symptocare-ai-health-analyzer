import React, { useEffect, useMemo, useState, useCallback, useRef } from "react";
import Header from "./Header";
import { symptomAPI } from "./api";

/* ─────── Constants ─────── */
const SEVERITY_LEVELS = [
  { key: "mild", label: "Mild", value: 1, color: "#22c55e", bg: "rgba(34,197,94,0.15)" },
  { key: "moderate", label: "Moderate", value: 2, color: "#f59e0b", bg: "rgba(245,158,11,0.15)" },
  { key: "severe", label: "Severe", value: 3, color: "#ef4444", bg: "rgba(239,68,68,0.15)" },
];

const COMMON_SYMPTOMS = [
  "Headache", "Fever", "Cough", "Fatigue", "Nausea", "Dizziness",
  "Back Pain", "Sore Throat", "Joint Pain", "Chest Pain",
  "Shortness of Breath", "Stomach Ache", "Insomnia", "Anxiety",
  "Body Aches", "Runny Nose", "Chills", "Loss of Appetite",
];

const REFRESH_INTERVAL = 15000;

function severityToValue(sev) {
  const m = SEVERITY_LEVELS.find((s) => s.key === sev);
  return m ? m.value : 1;
}
function severityColor(sev) {
  const m = SEVERITY_LEVELS.find((s) => s.key === sev);
  return m ? m.color : "#888";
}
function formatDate(d) {
  return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
function formatFull(d) {
  return new Date(d).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" });
}
function toDateKey(d) {
  return new Date(d).toISOString().slice(0, 10);
}
function addDays(base, offset) {
  const n = new Date(base);
  n.setDate(n.getDate() + offset);
  return n;
}

/* ════════════════════════════════════════════════════════════ */
export default function SymptomTimeline() {
  const [logs, setLogs] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [tab, setTab] = useState("dashboard");
  const [editingLog, setEditingLog] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [liveTime, setLiveTime] = useState(new Date());
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [statsRange, setStatsRange] = useState(30);
  const refreshTimer = useRef(null);
  const successTimer = useRef(null);

  const [form, setForm] = useState({
    log_date: new Date().toISOString().slice(0, 10),
    symptoms: [],
    severity: "mild",
    notes: "",
    customSymptom: "",
  });

  /* ─── Data loading ─── */
  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [logsData, statsData] = await Promise.all([
        symptomAPI.listLogs(100, 0),
        symptomAPI.getLogStats(statsRange),
      ]);
      setLogs(logsData.logs || []);
      setStats(statsData);
    } catch (err) {
      setError(err.message || "Failed to load data");
    } finally {
      setLoading(false);
    }
  }, [statsRange]);

  useEffect(() => { loadAll(); }, [loadAll]);

  /* ─── Live clock ─── */
  useEffect(() => {
    const t = setInterval(() => setLiveTime(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  /* ─── Auto-refresh ─── */
  useEffect(() => {
    if (autoRefresh) {
      refreshTimer.current = setInterval(loadAll, REFRESH_INTERVAL);
      return () => clearInterval(refreshTimer.current);
    }
  }, [autoRefresh, loadAll]);

  /* ─── Flash success ─── */
  const flashSuccess = (msg) => {
    setSuccess(msg);
    if (successTimer.current) clearTimeout(successTimer.current);
    successTimer.current = setTimeout(() => setSuccess(""), 3000);
  };

  /* ─── Sorted logs ─── */
  const sortedLogs = useMemo(() =>
    [...logs].sort((a, b) => new Date(b.log_date) - new Date(a.log_date)),
  [logs]);

  /* ─── Chart data ─── */
  const chartData = useMemo(() => {
    const sorted = [...logs].sort((a, b) => new Date(a.log_date) - new Date(b.log_date));
    return sorted.map((l) => ({
      date: toDateKey(l.log_date),
      label: formatDate(l.log_date),
      value: severityToValue(l.severity),
      severity: l.severity,
      symptoms: l.symptoms,
    }));
  }, [logs]);

  /* ─── Heatmap (last 35 days) ─── */
  const heatmap = useMemo(() => {
    const end = new Date();
    const start = addDays(end, -34);
    const map = {};
    logs.forEach((l) => {
      const k = toDateKey(l.log_date);
      map[k] = Math.max(map[k] || 0, severityToValue(l.severity));
    });
    const days = [];
    let cur = new Date(start);
    while (cur <= end) {
      const k = toDateKey(cur);
      days.push({ key: k, val: map[k] || 0, label: formatDate(cur) });
      cur = addDays(cur, 1);
    }
    return days;
  }, [logs]);

  /* ─── Symptom toggle for form ─── */
  const toggleSymptom = (name) => {
    setForm((prev) => ({
      ...prev,
      symptoms: prev.symptoms.includes(name)
        ? prev.symptoms.filter((s) => s !== name)
        : [...prev.symptoms, name],
    }));
  };

  const addCustom = () => {
    const s = form.customSymptom.trim();
    if (s && !form.symptoms.includes(s)) {
      setForm((prev) => ({ ...prev, symptoms: [...prev.symptoms, s], customSymptom: "" }));
    }
  };

  /* ─── Submit log ─── */
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.symptoms.length === 0) {
      setError("Select at least one symptom");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const payload = {
        log_date: new Date(form.log_date).toISOString(),
        symptoms: form.symptoms,
        severity: form.severity,
        notes: form.notes,
      };
      if (editingLog) {
        await symptomAPI.updateLog(editingLog.id, payload);
        flashSuccess("Log updated successfully!");
        setEditingLog(null);
      } else {
        await symptomAPI.createLog(payload);
        flashSuccess("Symptom logged successfully!");
      }
      setForm({ log_date: new Date().toISOString().slice(0, 10), symptoms: [], severity: "mild", notes: "", customSymptom: "" });
      setTab("dashboard");
      await loadAll();
    } catch (err) {
      setError(err.message || "Failed to save");
    } finally {
      setLoading(false);
    }
  };

  /* ─── Delete log ─── */
  const handleDelete = async (id) => {
    setLoading(true);
    try {
      await symptomAPI.deleteLog(id);
      flashSuccess("Log deleted");
      setConfirmDelete(null);
      await loadAll();
    } catch (err) {
      setError(err.message || "Delete failed");
    } finally {
      setLoading(false);
    }
  };

  /* ─── Edit log ─── */
  const startEdit = (log) => {
    setEditingLog(log);
    setForm({
      log_date: toDateKey(log.log_date),
      symptoms: log.symptoms || [],
      severity: log.severity,
      notes: log.notes || "",
      customSymptom: "",
    });
    setTab("add");
  };

  /* ─── SVG Chart ─── */
  const renderChart = () => {
    if (chartData.length === 0) return null;
    const W = 700, H = 200, P = 40;
    const n = chartData.length;
    const xStep = n > 1 ? (W - P * 2) / (n - 1) : 0;

    const points = chartData.map((d, i) => {
      const x = P + i * xStep;
      const y = H - P - ((d.value - 1) / 2) * (H - P * 2);
      return { x, y, ...d };
    });

    const areaPath = `M ${points[0].x},${H - P} ` +
      points.map((p) => `L ${p.x},${p.y}`).join(" ") +
      ` L ${points[points.length - 1].x},${H - P} Z`;

    const linePath = points.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x},${p.y}`).join(" ");

    return (
      <svg width="100%" viewBox={`0 0 ${W} ${H}`} style={{ overflow: "visible" }}>
        <defs>
          <linearGradient id="chartGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#6366f1" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#6366f1" stopOpacity="0.02" />
          </linearGradient>
          <linearGradient id="lineGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#818cf8" />
            <stop offset="100%" stopColor="#34d399" />
          </linearGradient>
        </defs>

        {[1, 2, 3].map((v) => {
          const y = H - P - ((v - 1) / 2) * (H - P * 2);
          const label = v === 1 ? "Mild" : v === 2 ? "Moderate" : "Severe";
          return (
            <React.Fragment key={v}>
              <line x1={P} y1={y} x2={W - P} y2={y} stroke="rgba(255,255,255,0.08)" strokeWidth="1" strokeDasharray="4 4" />
              <text x={P - 6} y={y + 4} textAnchor="end" fill="rgba(255,255,255,0.4)" fontSize="10">{label}</text>
            </React.Fragment>
          );
        })}

        {points.filter((_, i) => n <= 15 || i % Math.ceil(n / 10) === 0 || i === n - 1).map((p, i) => (
          <text key={i} x={p.x} y={H - 10} textAnchor="middle" fill="rgba(255,255,255,0.4)" fontSize="9">
            {p.label}
          </text>
        ))}

        <path d={areaPath} fill="url(#chartGrad)" />
        <path d={linePath} fill="none" stroke="url(#lineGrad)" strokeWidth="2.5" strokeLinejoin="round" />

        {points.map((p, i) => (
          <g key={i}>
            <circle cx={p.x} cy={p.y} r="5" fill={severityColor(p.severity)} stroke="#1e1b4b" strokeWidth="2" />
            <title>{`${p.label}: ${p.severity} — ${p.symptoms.join(", ")}`}</title>
          </g>
        ))}
      </svg>
    );
  };

  /* ─── Donut chart ─── */
  const renderDonut = () => {
    if (!stats) return null;
    const { mild = 0, moderate = 0, severe = 0 } = stats.severity_distribution || {};
    const total = mild + moderate + severe;
    if (total === 0) return <p style={{ color: "#888", textAlign: "center" }}>No data</p>;

    const segments = [
      { val: mild, color: "#22c55e", label: "Mild" },
      { val: moderate, color: "#f59e0b", label: "Moderate" },
      { val: severe, color: "#ef4444", label: "Severe" },
    ].filter((s) => s.val > 0);

    let cum = 0;
    const R = 60, cx = 80, cy = 80, sw = 18;

    return (
      <div style={{ display: "flex", alignItems: "center", gap: 20, flexWrap: "wrap" }}>
        <svg width="160" height="160" viewBox="0 0 160 160">
          {segments.map((seg, i) => {
            const pct = seg.val / total;
            const dashLen = 2 * Math.PI * R * pct;
            const dashGap = 2 * Math.PI * R * (1 - pct);
            const offset = -2 * Math.PI * R * cum + 2 * Math.PI * R * 0.25;
            cum += pct;
            return (
              <circle
                key={i}
                cx={cx} cy={cy} r={R}
                fill="none" stroke={seg.color} strokeWidth={sw}
                strokeDasharray={`${dashLen} ${dashGap}`}
                strokeDashoffset={offset}
                style={{ transition: "stroke-dasharray 0.8s ease" }}
              />
            );
          })}
          <text x={cx} y={cy - 6} textAnchor="middle" fill="#fff" fontSize="22" fontWeight="800">{total}</text>
          <text x={cx} y={cy + 12} textAnchor="middle" fill="rgba(255,255,255,0.5)" fontSize="10">logs</text>
        </svg>
        <div>
          {segments.map((seg) => (
            <div key={seg.label} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
              <div style={{ width: 12, height: 12, borderRadius: "50%", background: seg.color }} />
              <span style={{ color: "#ccc", fontSize: 13 }}>{seg.label}: <b style={{ color: "#fff" }}>{seg.val}</b> ({Math.round(seg.val / total * 100)}%)</span>
            </div>
          ))}
        </div>
      </div>
    );
  };

  /* ─── Frequency bars ─── */
  const renderFrequencyBars = () => {
    if (!stats || !stats.top_symptoms || stats.top_symptoms.length === 0)
      return <p style={{ color: "#888" }}>No symptom data yet</p>;

    const maxCount = stats.top_symptoms[0][1];
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {stats.top_symptoms.map(([name, count]) => (
          <div key={name}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "#ccc", marginBottom: 3 }}>
              <span>{name}</span>
              <span style={{ color: "#818cf8", fontWeight: 700 }}>{count}</span>
            </div>
            <div style={{ height: 8, background: "rgba(255,255,255,0.06)", borderRadius: 4, overflow: "hidden" }}>
              <div style={{
                height: "100%",
                width: `${(count / maxCount) * 100}%`,
                background: "linear-gradient(90deg, #818cf8, #34d399)",
                borderRadius: 4,
                transition: "width 0.6s ease",
              }} />
            </div>
          </div>
        ))}
      </div>
    );
  };

  /* ════════════════════ RENDER ════════════════════ */
  return (
    <div style={S.page}>
      <Header />
      <main style={S.main}>
        {/* Title */}
        <div style={S.hero}>
          <div style={{ flex: 1 }}>
            <h1 style={S.title}>Daily Symptom Timeline</h1>
            <p style={S.subtitle}>
              Log symptoms daily, track trends in real-time, and visualize your health journey
            </p>
          </div>
          <div style={S.liveBadge}>
            <span style={S.liveDot} />
            LIVE — {liveTime.toLocaleTimeString()}
          </div>
        </div>

        {/* Toasts */}
        {success && (
          <div style={{ ...S.toast, background: "rgba(34,197,94,0.15)", borderColor: "#22c55e" }}>
            ✅ {success}
          </div>
        )}
        {error && (
          <div style={{ ...S.toast, background: "rgba(239,68,68,0.15)", borderColor: "#ef4444" }}>
            ❌ {error}
            <button onClick={() => setError("")} style={S.toastClose}>✕</button>
          </div>
        )}

        {/* Tabs */}
        <div style={S.tabs}>
          {[
            { id: "dashboard", icon: "📊", label: "Dashboard" },
            { id: "add", icon: "➕", label: editingLog ? "Edit Log" : "Add Log" },
            { id: "history", icon: "📋", label: "History" },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => { setTab(t.id); if (t.id !== "add") setEditingLog(null); }}
              style={{
                ...S.tab,
                background: tab === t.id ? "linear-gradient(135deg, #6366f1, #8b5cf6)" : "rgba(255,255,255,0.05)",
                color: tab === t.id ? "#fff" : "#aaa",
                transform: tab === t.id ? "scale(1.02)" : "scale(1)",
              }}
            >
              {t.icon} {t.label}
            </button>
          ))}
          <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 8 }}>
            <label style={{ fontSize: 12, color: "#888", cursor: "pointer", display: "flex", alignItems: "center", gap: 4 }}>
              <input
                type="checkbox"
                checked={autoRefresh}
                onChange={(e) => setAutoRefresh(e.target.checked)}
                style={{ width: 14, height: 14 }}
              />
              Auto-refresh
            </label>
            <button onClick={loadAll} disabled={loading} style={S.refreshBtn}>
              🔄 {loading ? "..." : "Refresh"}
            </button>
          </div>
        </div>

        {/* ═══════ DASHBOARD ═══════ */}
        {tab === "dashboard" && (
          <div style={{ animation: "fadeSlide 0.4s ease" }}>
            {/* Stats */}
            <div style={S.statsRow}>
              <div style={{ ...S.statCard, borderColor: "#6366f1" }}>
                <div style={S.statIcon}>📊</div>
                <div style={S.statLabel}>Total Logs</div>
                <div style={S.statValue}>{stats?.total_logs ?? 0}</div>
                <div style={S.statSub}>Last {statsRange} days</div>
              </div>
              <div style={{ ...S.statCard, borderColor: "#f59e0b" }}>
                <div style={S.statIcon}>📈</div>
                <div style={S.statLabel}>Avg Severity</div>
                <div style={{ ...S.statValue, color: stats?.avg_severity > 2 ? "#ef4444" : stats?.avg_severity > 1.5 ? "#f59e0b" : "#22c55e" }}>
                  {stats?.avg_severity?.toFixed(1) ?? "0.0"}
                </div>
                <div style={S.statSub}>{stats?.avg_severity <= 1.5 ? "Mostly Mild" : stats?.avg_severity <= 2.2 ? "Moderate" : "Concerning"}</div>
              </div>
              <div style={{ ...S.statCard, borderColor: "#22c55e" }}>
                <div style={S.statIcon}>🔥</div>
                <div style={S.statLabel}>Logging Streak</div>
                <div style={{ ...S.statValue, color: "#22c55e" }}>{stats?.streak ?? 0}</div>
                <div style={S.statSub}>consecutive days</div>
              </div>
              <div style={{ ...S.statCard, borderColor: "#ec4899" }}>
                <div style={S.statIcon}>🏥</div>
                <div style={S.statLabel}>This Week</div>
                <div style={S.statValue}>{stats?.weekly_comparison?.this_week ?? 0}</div>
                <div style={S.statSub}>
                  {stats?.weekly_comparison?.this_week > stats?.weekly_comparison?.last_week
                    ? `↑ vs last week (${stats?.weekly_comparison?.last_week})`
                    : stats?.weekly_comparison?.this_week < stats?.weekly_comparison?.last_week
                    ? `↓ vs last week (${stats?.weekly_comparison?.last_week})`
                    : "= same as last week"}
                </div>
              </div>
            </div>

            {/* Range selector */}
            <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
              {[7, 14, 30, 60, 90].map((d) => (
                <button
                  key={d}
                  onClick={() => setStatsRange(d)}
                  style={{
                    ...S.rangeBtn,
                    background: statsRange === d ? "#6366f1" : "rgba(255,255,255,0.06)",
                    color: statsRange === d ? "#fff" : "#888",
                  }}
                >
                  {d}d
                </button>
              ))}
            </div>

            {/* Chart */}
            <div style={S.card}>
              <div style={S.cardHeader}>
                <h2 style={S.cardTitle}>📈 Severity Trend</h2>
                <span style={{ fontSize: 12, color: "#888" }}>{chartData.length} data points</span>
              </div>
              {chartData.length === 0 ? (
                <div style={S.empty}>
                  <span style={{ fontSize: 48 }}>📉</span>
                  <p>No logs yet. Start logging your symptoms to see trends!</p>
                  <button onClick={() => setTab("add")} style={S.emptyBtn}>➕ Log Your First Symptom</button>
                </div>
              ) : (
                renderChart()
              )}
            </div>

            {/* Two-column */}
            <div style={S.twoCol}>
              <div style={S.card}>
                <h2 style={S.cardTitle}>🎯 Severity Distribution</h2>
                {renderDonut()}
              </div>
              <div style={S.card}>
                <h2 style={S.cardTitle}>🔬 Top Symptoms</h2>
                {renderFrequencyBars()}
              </div>
            </div>

            {/* Heatmap */}
            <div style={S.card}>
              <div style={S.cardHeader}>
                <h2 style={S.cardTitle}>🗓️ 35-Day Activity Heatmap</h2>
                <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                  {[
                    { label: "None", color: "rgba(255,255,255,0.06)" },
                    { label: "Mild", color: "#22c55e" },
                    { label: "Moderate", color: "#f59e0b" },
                    { label: "Severe", color: "#ef4444" },
                  ].map((l) => (
                    <div key={l.label} style={{ display: "flex", alignItems: "center", gap: 3 }}>
                      <div style={{ width: 10, height: 10, borderRadius: 2, background: l.color }} />
                      <span style={{ fontSize: 10, color: "#888" }}>{l.label}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div style={S.heatmapGrid}>
                {heatmap.map((d) => {
                  const colors = ["rgba(255,255,255,0.06)", "#22c55e", "#f59e0b", "#ef4444"];
                  return (
                    <div
                      key={d.key}
                      title={`${d.label}: ${d.val === 0 ? "No log" : ["", "Mild", "Moderate", "Severe"][d.val]}`}
                      style={{
                        ...S.heatCell,
                        background: colors[d.val],
                        opacity: d.val === 0 ? 0.4 : 1,
                      }}
                    >
                      {d.key.slice(8)}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Recent mini-list */}
            {sortedLogs.length > 0 && (
              <div style={S.card}>
                <div style={S.cardHeader}>
                  <h2 style={S.cardTitle}>🕐 Recent Logs</h2>
                  <button onClick={() => setTab("history")} style={{ ...S.smallBtn, background: "#6366f1" }}>View All →</button>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {sortedLogs.slice(0, 5).map((log) => (
                    <div key={log.id} style={S.miniLog}>
                      <div style={S.miniLogLeft}>
                        <div style={{ ...S.severityDot, background: severityColor(log.severity) }} />
                        <div>
                          <div style={{ fontWeight: 600, fontSize: 13, color: "#fff" }}>{formatFull(log.log_date)}</div>
                          <div style={{ fontSize: 12, color: "#aaa", marginTop: 2 }}>{log.symptoms.join(", ")}</div>
                        </div>
                      </div>
                      <span style={{ ...S.badge, background: SEVERITY_LEVELS.find((s) => s.key === log.severity)?.bg, color: severityColor(log.severity) }}>
                        {log.severity}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ═══════ ADD / EDIT ═══════ */}
        {tab === "add" && (
          <div style={{ animation: "fadeSlide 0.4s ease", maxWidth: 650, margin: "0 auto" }}>
            <div style={S.card}>
              <h2 style={S.cardTitle}>{editingLog ? "✏️ Edit Symptom Log" : "➕ Log Today's Symptoms"}</h2>
              <p style={{ color: "#888", fontSize: 13, marginBottom: 16 }}>
                {editingLog ? "Update this log entry" : "Select your symptoms, set severity, and save"}
              </p>

              <form onSubmit={handleSubmit}>
                {/* Date */}
                <div style={S.formGroup}>
                  <label style={S.label}>📅 Date</label>
                  <input
                    type="date"
                    value={form.log_date}
                    onChange={(e) => setForm((p) => ({ ...p, log_date: e.target.value }))}
                    style={S.input}
                  />
                </div>

                {/* Symptom chips */}
                <div style={S.formGroup}>
                  <label style={S.label}>🩺 Symptoms (click to select)</label>
                  <div style={S.chipGrid}>
                    {COMMON_SYMPTOMS.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => toggleSymptom(s)}
                        style={{
                          ...S.chip,
                          background: form.symptoms.includes(s) ? "rgba(99,102,241,0.3)" : "rgba(255,255,255,0.06)",
                          borderColor: form.symptoms.includes(s) ? "#6366f1" : "transparent",
                          color: form.symptoms.includes(s) ? "#a5b4fc" : "#aaa",
                        }}
                      >
                        {form.symptoms.includes(s) ? "✓ " : ""}{s}
                      </button>
                    ))}
                  </div>

                  {/* Custom symptom */}
                  <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                    <input
                      type="text"
                      value={form.customSymptom}
                      onChange={(e) => setForm((p) => ({ ...p, customSymptom: e.target.value }))}
                      onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addCustom(); } }}
                      placeholder="Add custom symptom..."
                      style={{ ...S.input, flex: 1 }}
                    />
                    <button type="button" onClick={addCustom} style={S.addBtn}>+</button>
                  </div>

                  {/* Selected */}
                  {form.symptoms.length > 0 && (
                    <div style={{ marginTop: 10, display: "flex", flexWrap: "wrap", gap: 6 }}>
                      {form.symptoms.map((s) => (
                        <span key={s} style={S.selectedChip}>
                          {s}
                          <button type="button" onClick={() => toggleSymptom(s)} style={S.chipRemove}>✕</button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Severity */}
                <div style={S.formGroup}>
                  <label style={S.label}>⚡ Severity</label>
                  <div style={{ display: "flex", gap: 10 }}>
                    {SEVERITY_LEVELS.map((lev) => (
                      <button
                        key={lev.key}
                        type="button"
                        onClick={() => setForm((p) => ({ ...p, severity: lev.key }))}
                        style={{
                          ...S.severityBtn,
                          background: form.severity === lev.key ? lev.bg : "rgba(255,255,255,0.04)",
                          borderColor: form.severity === lev.key ? lev.color : "rgba(255,255,255,0.1)",
                          color: form.severity === lev.key ? lev.color : "#888",
                        }}
                      >
                        <div style={{ fontSize: 24, marginBottom: 4 }}>
                          {lev.key === "mild" ? "😊" : lev.key === "moderate" ? "😐" : "😰"}
                        </div>
                        {lev.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Notes */}
                <div style={S.formGroup}>
                  <label style={S.label}>📝 Notes (optional)</label>
                  <textarea
                    rows={3}
                    value={form.notes}
                    onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                    placeholder="Took ibuprofen at 2pm, feeling slightly better..."
                    style={{ ...S.input, resize: "vertical", fontFamily: "inherit" }}
                  />
                </div>

                <button type="submit" disabled={loading} style={S.submitBtn}>
                  {loading ? "⏳ Saving..." : editingLog ? "💾 Update Log" : "✅ Save Log"}
                </button>

                {editingLog && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingLog(null);
                      setForm({ log_date: new Date().toISOString().slice(0, 10), symptoms: [], severity: "mild", notes: "", customSymptom: "" });
                    }}
                    style={{ ...S.submitBtn, background: "rgba(255,255,255,0.1)", marginTop: 8 }}
                  >
                    Cancel Edit
                  </button>
                )}
              </form>
            </div>
          </div>
        )}

        {/* ═══════ HISTORY ═══════ */}
        {tab === "history" && (
          <div style={{ animation: "fadeSlide 0.4s ease" }}>
            <div style={S.card}>
              <div style={S.cardHeader}>
                <h2 style={S.cardTitle}>📋 Full Symptom History</h2>
                <span style={{ fontSize: 13, color: "#888" }}>{sortedLogs.length} entries</span>
              </div>

              {sortedLogs.length === 0 ? (
                <div style={S.empty}>
                  <span style={{ fontSize: 48 }}>📝</span>
                  <p>No logs yet. Start tracking your symptoms daily!</p>
                  <button onClick={() => setTab("add")} style={S.emptyBtn}>➕ Log Your First Symptom</button>
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  {sortedLogs.map((log) => (
                    <div key={log.id} style={S.historyCard}>
                      <div style={S.historyTop}>
                        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                          <div style={{ ...S.severityDot, width: 14, height: 14, background: severityColor(log.severity) }} />
                          <div>
                            <div style={{ fontWeight: 700, color: "#fff" }}>{formatFull(log.log_date)}</div>
                            <div style={{ fontSize: 12, color: "#888", marginTop: 2 }}>
                              Logged {new Date(log.created_at).toLocaleString()}
                            </div>
                          </div>
                        </div>
                        <span style={{ ...S.badge, background: SEVERITY_LEVELS.find((s) => s.key === log.severity)?.bg, color: severityColor(log.severity) }}>
                          {log.severity}
                        </span>
                      </div>

                      <div style={{ margin: "10px 0", display: "flex", flexWrap: "wrap", gap: 6 }}>
                        {log.symptoms.map((s) => (
                          <span key={s} style={S.symptomTag}>{s}</span>
                        ))}
                      </div>

                      {log.notes && (
                        <div style={{ fontSize: 13, color: "#aaa", background: "rgba(255,255,255,0.03)", padding: "8px 12px", borderRadius: 8, marginBottom: 8 }}>
                          💬 {log.notes}
                        </div>
                      )}

                      <div style={{ display: "flex", gap: 8 }}>
                        <button onClick={() => startEdit(log)} style={{ ...S.smallBtn, background: "#6366f1" }}>✏️ Edit</button>
                        {confirmDelete === log.id ? (
                          <>
                            <button onClick={() => handleDelete(log.id)} style={{ ...S.smallBtn, background: "#ef4444" }}>Confirm Delete</button>
                            <button onClick={() => setConfirmDelete(null)} style={{ ...S.smallBtn, background: "rgba(255,255,255,0.1)" }}>Cancel</button>
                          </>
                        ) : (
                          <button onClick={() => setConfirmDelete(log.id)} style={{ ...S.smallBtn, background: "rgba(239,68,68,0.2)", color: "#ef4444" }}>🗑️ Delete</button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      <style>{`
        @keyframes fadeSlide { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }
      `}</style>
    </div>
  );
}

/* ════════════════════ STYLES ════════════════════ */
const S = {
  page: {
    minHeight: "100vh",
    background: "linear-gradient(135deg, #0f0a1a 0%, #1a1033 40%, #0f172a 100%)",
    color: "#fff",
    fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
  },
  main: {
    maxWidth: 1100,
    margin: "0 auto",
    padding: "100px 20px 60px",
  },
  hero: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    flexWrap: "wrap",
    gap: 16,
    marginBottom: 24,
  },
  title: {
    fontSize: 32,
    fontWeight: 800,
    background: "linear-gradient(90deg, #818cf8, #34d399)",
    WebkitBackgroundClip: "text",
    WebkitTextFillColor: "transparent",
    margin: 0,
  },
  subtitle: {
    color: "#94a3b8",
    fontSize: 15,
    marginTop: 6,
    maxWidth: 500,
  },
  liveBadge: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    background: "rgba(34,197,94,0.1)",
    border: "1px solid rgba(34,197,94,0.3)",
    borderRadius: 20,
    padding: "6px 14px",
    fontSize: 12,
    fontWeight: 700,
    color: "#22c55e",
    fontFamily: "'Courier New', monospace",
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: "50%",
    background: "#22c55e",
    animation: "pulse 1.5s infinite",
  },
  toast: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    padding: "12px 18px",
    borderRadius: 12,
    border: "1px solid",
    marginBottom: 16,
    fontSize: 14,
    fontWeight: 600,
    color: "#fff",
    animation: "fadeSlide 0.3s ease",
  },
  toastClose: {
    marginLeft: "auto",
    background: "none",
    border: "none",
    color: "#fff",
    cursor: "pointer",
    fontSize: 16,
  },
  tabs: {
    display: "flex",
    gap: 8,
    marginBottom: 24,
    flexWrap: "wrap",
    alignItems: "center",
  },
  tab: {
    padding: "10px 20px",
    borderRadius: 12,
    border: "none",
    fontSize: 14,
    fontWeight: 700,
    cursor: "pointer",
    transition: "all 0.3s ease",
  },
  refreshBtn: {
    background: "rgba(255,255,255,0.08)",
    border: "1px solid rgba(255,255,255,0.15)",
    color: "#aaa",
    borderRadius: 8,
    padding: "6px 14px",
    fontSize: 12,
    cursor: "pointer",
    fontWeight: 600,
  },
  statsRow: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
    gap: 14,
    marginBottom: 20,
  },
  statCard: {
    background: "rgba(255,255,255,0.04)",
    border: "1px solid",
    borderRadius: 16,
    padding: "18px 20px",
    position: "relative",
    overflow: "hidden",
  },
  statIcon: { fontSize: 24, marginBottom: 6 },
  statLabel: { fontSize: 12, color: "#94a3b8", fontWeight: 600, textTransform: "uppercase", letterSpacing: 1 },
  statValue: { fontSize: 32, fontWeight: 800, color: "#fff", lineHeight: 1.2, marginTop: 4 },
  statSub: { fontSize: 11, color: "#64748b", marginTop: 4 },
  rangeBtn: {
    padding: "6px 14px",
    borderRadius: 8,
    border: "none",
    fontSize: 12,
    fontWeight: 700,
    cursor: "pointer",
    transition: "all 0.2s",
  },
  card: {
    background: "rgba(255,255,255,0.04)",
    border: "1px solid rgba(255,255,255,0.08)",
    borderRadius: 16,
    padding: 22,
    marginBottom: 16,
  },
  cardHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  cardTitle: {
    margin: 0,
    fontSize: 18,
    fontWeight: 700,
    color: "#e2e8f0",
  },
  twoCol: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: 16,
  },
  heatmapGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(7, 1fr)",
    gap: 6,
    marginTop: 8,
  },
  heatCell: {
    aspectRatio: "1",
    borderRadius: 6,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 10,
    fontWeight: 700,
    color: "rgba(255,255,255,0.7)",
    cursor: "default",
    transition: "transform 0.2s",
  },
  miniLog: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "10px 14px",
    background: "rgba(255,255,255,0.03)",
    borderRadius: 10,
    border: "1px solid rgba(255,255,255,0.06)",
  },
  miniLogLeft: { display: "flex", alignItems: "center", gap: 10 },
  severityDot: { width: 10, height: 10, borderRadius: "50%", flexShrink: 0 },
  badge: {
    padding: "3px 10px",
    borderRadius: 20,
    fontSize: 11,
    fontWeight: 700,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  empty: {
    textAlign: "center",
    padding: "40px 20px",
    color: "#64748b",
  },
  emptyBtn: {
    marginTop: 12,
    padding: "10px 24px",
    borderRadius: 10,
    border: "none",
    background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
    color: "#fff",
    fontSize: 14,
    fontWeight: 700,
    cursor: "pointer",
  },
  smallBtn: {
    padding: "5px 12px",
    borderRadius: 8,
    border: "none",
    color: "#fff",
    fontSize: 12,
    fontWeight: 600,
    cursor: "pointer",
  },
  formGroup: { marginBottom: 20 },
  label: { display: "block", fontSize: 13, fontWeight: 700, color: "#c4b5fd", marginBottom: 8 },
  input: {
    width: "100%",
    padding: "10px 14px",
    borderRadius: 10,
    border: "1px solid rgba(255,255,255,0.12)",
    background: "rgba(255,255,255,0.05)",
    color: "#fff",
    fontSize: 14,
    outline: "none",
    boxSizing: "border-box",
  },
  chipGrid: {
    display: "flex",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    padding: "6px 14px",
    borderRadius: 20,
    border: "1px solid transparent",
    fontSize: 12,
    fontWeight: 600,
    cursor: "pointer",
    transition: "all 0.2s",
  },
  selectedChip: {
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
    padding: "4px 12px",
    borderRadius: 20,
    background: "rgba(99,102,241,0.2)",
    color: "#a5b4fc",
    fontSize: 12,
    fontWeight: 600,
    border: "1px solid rgba(99,102,241,0.4)",
  },
  chipRemove: {
    background: "none",
    border: "none",
    color: "#ef4444",
    cursor: "pointer",
    fontSize: 12,
    padding: 0,
    lineHeight: 1,
  },
  addBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    border: "none",
    background: "#6366f1",
    color: "#fff",
    fontSize: 20,
    fontWeight: 700,
    cursor: "pointer",
    flexShrink: 0,
  },
  severityBtn: {
    flex: 1,
    padding: "14px 10px",
    borderRadius: 12,
    border: "2px solid",
    fontSize: 13,
    fontWeight: 700,
    cursor: "pointer",
    textAlign: "center",
    transition: "all 0.3s",
    background: "none",
  },
  submitBtn: {
    width: "100%",
    padding: "14px",
    borderRadius: 12,
    border: "none",
    background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
    color: "#fff",
    fontSize: 16,
    fontWeight: 800,
    cursor: "pointer",
    transition: "all 0.3s",
  },
  historyCard: {
    background: "rgba(255,255,255,0.03)",
    border: "1px solid rgba(255,255,255,0.08)",
    borderRadius: 14,
    padding: 16,
  },
  historyTop: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  symptomTag: {
    padding: "3px 10px",
    borderRadius: 20,
    background: "rgba(99,102,241,0.15)",
    color: "#a5b4fc",
    fontSize: 11,
    fontWeight: 600,
  },
};
