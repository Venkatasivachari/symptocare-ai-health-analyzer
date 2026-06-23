import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import Header from "./Header";
import ImageDiagnosis from "./ImageDiagnosis";

/* ─────────────────────────────────────────────
   Symptom Input Page — Step 1 of 3
   Premium glassmorphism + AI glow design
   ───────────────────────────────────────────── */

const SYMPTOM_OPTIONS = [
  "Fever", "Cough", "Headache", "Chest Pain", "Dizziness",
  "Nausea", "Fatigue", "Sore Throat", "Shortness of Breath",
  "Body Aches", "Runny Nose", "Abdominal Pain",
];

const SEVERITY_LEVELS = [
  {
    key: "mild",
    label: "Mild",
    emoji: "🟢",
    color: "border-green-400 text-green-700 bg-green-50",
    glow: "shadow-green-300/60",
    activeRing: "ring-green-400",
    desc: "Slight discomfort, manageable",
  },
  {
    key: "moderate",
    label: "Moderate",
    emoji: "🟡",
    color: "border-amber-400 text-amber-700 bg-amber-50",
    glow: "shadow-amber-300/60",
    activeRing: "ring-amber-400",
    desc: "Noticeable pain or unease",
  },
  {
    key: "severe",
    label: "Severe",
    emoji: "🔴",
    color: "border-red-400 text-red-700 bg-red-50",
    glow: "shadow-red-300/60",
    activeRing: "ring-red-400",
    desc: "Intense, hard to ignore",
  },
];

const DURATION_STOPS = [
  { label: "Today", value: 0 },
  { label: "2–3 days", value: 1 },
  { label: "1 week", value: 2 },
  { label: "1 week+", value: 3 },
];

const EXISTING_CONDITIONS = [
  "Diabetes", "Hypertension", "Asthma", "Heart Disease",
  "Allergies", "Thyroid Disorder", "None",
];

const VISUAL_CHECKLIST = [
  "Rash",
  "Swelling",
  "Bruising",
  "Bleeding",
  "Injury",
  "Redness",
];

const ACTIVITY_LEVELS = ["Low", "Moderate", "High"];

export default function SymptomCheck() {
  const navigate = useNavigate();

  // ─── State ───
  const [selectedSymptoms, setSelectedSymptoms] = useState([]);
  const [customSymptom, setCustomSymptom] = useState("");
  const [severity, setSeverity] = useState(null);
  const [duration, setDuration] = useState(0);
  const [showOptional, setShowOptional] = useState(false);
  const [age, setAge] = useState("");
  const [conditions, setConditions] = useState([]);
  const [additionalNotes, setAdditionalNotes] = useState("");
  const [visualChecklist, setVisualChecklist] = useState([]);
  const [photoPreviews, setPhotoPreviews] = useState([]);
  const [sleepHours, setSleepHours] = useState("");
  const [restingHeartRate, setRestingHeartRate] = useState("");
  const [activityLevel, setActivityLevel] = useState("");
  const [voiceListening, setVoiceListening] = useState(false);
  const [shakeField, setShakeField] = useState(null);

  const speechRef = useRef(null);

  const voiceSupported = useMemo(() => {
    return "webkitSpeechRecognition" in window || "SpeechRecognition" in window;
  }, []);

  // ─── Handlers ───
  const toggleSymptom = useCallback((s) => {
    setSelectedSymptoms((prev) =>
      prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]
    );
  }, []);

  const addCustomSymptom = useCallback(() => {
    const trimmed = customSymptom.trim();
    if (trimmed && !selectedSymptoms.includes(trimmed)) {
      setSelectedSymptoms((prev) => [...prev, trimmed]);
      setCustomSymptom("");
    }
  }, [customSymptom, selectedSymptoms]);

  const toggleCondition = useCallback((c) => {
    setConditions((prev) =>
      prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]
    );
  }, []);

  const toggleVisual = useCallback((item) => {
    setVisualChecklist((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]
    );
  }, []);

  const handlePhotosChange = (event) => {
    const files = Array.from(event.target.files || []);
    const nextPreviews = files.map((file) => ({
      name: file.name,
      url: URL.createObjectURL(file),
    }));
    setPhotoPreviews(nextPreviews);
  };

  const toggleVoice = () => {
    if (!voiceSupported) return;

    if (voiceListening && speechRef.current) {
      speechRef.current.stop();
      setVoiceListening(false);
      return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return;

    const recognition = new SpeechRecognition();
    recognition.lang = "en-US";
    recognition.interimResults = true;
    recognition.continuous = false;

    recognition.onresult = (event) => {
      const transcript = Array.from(event.results)
        .map((result) => result[0]?.transcript || "")
        .join(" ")
        .trim();
      if (transcript) {
        setAdditionalNotes((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };

    recognition.onend = () => {
      setVoiceListening(false);
    };

    recognition.onerror = () => {
      setVoiceListening(false);
    };

    speechRef.current = recognition;
    setVoiceListening(true);
    recognition.start();
  };

  useEffect(() => {
    const stored = localStorage.getItem("symptocare_baseline");
    if (!stored) return;
    try {
      const baseline = JSON.parse(stored);
      setSleepHours(baseline.sleepHours || "");
      setRestingHeartRate(baseline.restingHeartRate || "");
      setActivityLevel(baseline.activityLevel || "");
    } catch {
      // Ignore malformed baseline data.
    }
  }, []);

  useEffect(() => {
    const payload = {
      sleepHours,
      restingHeartRate,
      activityLevel,
    };
    localStorage.setItem("symptocare_baseline", JSON.stringify(payload));
  }, [sleepHours, restingHeartRate, activityLevel]);

  useEffect(() => {
    return () => {
      photoPreviews.forEach((preview) => URL.revokeObjectURL(preview.url));
    };
  }, [photoPreviews]);

  const isValid = selectedSymptoms.length > 0 && severity !== null;

  // ─── Image Diagnosis: auto-add detected symptoms ───
  const handleImageSymptomsDetected = useCallback((symptoms, detectedCondition) => {
    if (symptoms && symptoms.length > 0) {
      setSelectedSymptoms((prev) => {
        const newSymptoms = symptoms.filter((s) => !prev.includes(s));
        return [...prev, ...newSymptoms];
      });
    }
    // Add detected condition to additional notes
    if (detectedCondition) {
      setAdditionalNotes((prev) =>
        prev
          ? `${prev} | AI Image Detection: ${detectedCondition}`
          : `AI Image Detection: ${detectedCondition}`
      );
    }
  }, []);

  const handleSubmit = () => {
    if (!selectedSymptoms.length) {
      setShakeField("symptoms");
      setTimeout(() => setShakeField(null), 600);
      return;
    }
    if (!severity) {
      setShakeField("severity");
      setTimeout(() => setShakeField(null), 600);
      return;
    }
    // Navigate to analysis (Step 2) — pass data via state
    navigate("/symptom-check/analysis", {
      state: {
        symptoms: selectedSymptoms,
        severity,
        duration: DURATION_STOPS[duration].label,
        age: age || null,
        conditions,
        additionalNotes,
        visualChecklist,
        photoNames: photoPreviews.map((preview) => preview.name),
        baseline: {
          sleepHours,
          restingHeartRate,
          activityLevel,
        },
      },
    });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-100 via-white to-green-50 font-sans flex flex-col relative overflow-hidden">
      {/* ───── Animated Background Blobs ───── */}
      <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden" aria-hidden="true">
        <div className="absolute -top-32 -left-32 w-96 h-96 bg-blue-200/40 rounded-full blur-3xl animate-float" />
        <div className="absolute top-1/3 -right-24 w-80 h-80 bg-green-200/30 rounded-full blur-3xl animate-float" style={{ animationDelay: "2s" }} />
        <div className="absolute bottom-10 left-1/4 w-72 h-72 bg-blue-100/30 rounded-full blur-3xl animate-float" style={{ animationDelay: "4s" }} />
      </div>

      <Header step={1} />

      {/* ═══════════════ MAIN CONTENT ═══════════════ */}
      <main className="relative z-10 flex-1 flex flex-col items-center pt-24 pb-16 px-4 sm:px-6">
        {/* ─── 2. STEP INDICATOR ─── */}
        <div className="flex items-center gap-0 mb-10 mt-4 animate-fadeIn">
          {[
            { label: "Enter Symptoms", step: 1 },
            { label: "Analysis", step: 2 },
            { label: "Results", step: 3 },
          ].map((s, idx) => (
            <React.Fragment key={s.step}>
              {idx > 0 && (
                <div className="w-10 sm:w-16 h-0.5 bg-slate-200 relative mx-1">
                  <div
                    className={`absolute inset-0 h-full rounded-full transition-all duration-1000 ${
                      s.step <= 1 ? "bg-gradient-to-r from-blue-500 to-blue-400" : "bg-slate-200"
                    }`}
                    style={{ width: s.step <= 1 ? "100%" : "0%" }}
                  />
                </div>
              )}
              <div className="flex flex-col items-center">
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold border-2 transition-all duration-500 ${
                    s.step === 1
                      ? "bg-blue-600 text-white border-blue-600 shadow-lg shadow-blue-300/50 animate-pulse-slow"
                      : "bg-white text-slate-400 border-slate-200"
                  }`}
                >
                  {s.step}
                </div>
                <span
                  className={`text-xs mt-1.5 font-medium ${
                    s.step === 1 ? "text-blue-700" : "text-slate-400"
                  }`}
                >
                  {s.label}
                </span>
              </div>
            </React.Fragment>
          ))}
        </div>

        {/* ─── 3. MAIN SYMPTOM INPUT CARD ─── */}
        <div
          className={`w-full max-w-2xl bg-white/70 backdrop-blur-xl rounded-2xl border border-white/50 shadow-xl p-6 sm:p-10 mb-8 transition-all duration-500 hover:shadow-2xl hover:-translate-y-0.5 animate-slideUp ${
            shakeField === "symptoms" ? "animate-shake" : ""
          }`}
        >
          <h2 className="text-2xl sm:text-3xl font-extrabold text-blue-700 mb-1">
            Tell us what you're experiencing
          </h2>
          <p className="text-slate-500 mb-6 text-sm sm:text-base">
            Select or type your symptoms below
          </p>

          {/* Symptom Chips */}
          <div className="flex flex-wrap gap-3 mb-5">
            {SYMPTOM_OPTIONS.map((s) => {
              const active = selectedSymptoms.includes(s);
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => toggleSymptom(s)}
                  className={`px-4 py-2 rounded-full text-sm font-semibold border-2 transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-blue-300 ${
                    active
                      ? "bg-blue-600 text-white border-blue-600 shadow-lg shadow-blue-300/40 scale-105"
                      : "bg-white text-slate-600 border-slate-200 hover:border-blue-300 hover:bg-blue-50 hover:scale-105"
                  }`}
                  aria-pressed={active}
                >
                  {active && <span className="mr-1">✓</span>}
                  {s}
                </button>
              );
            })}
          </div>

          {/* Custom symptom input */}
          <div className="flex gap-2 mb-2">
            <div className="relative flex-1">
              <input
                type="text"
                value={customSymptom}
                onChange={(e) => setCustomSymptom(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addCustomSymptom())}
                placeholder="Add custom symptom..."
                className="w-full px-4 py-2.5 rounded-xl border-2 border-slate-200 bg-white text-slate-700 placeholder-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-200 outline-none transition-all duration-300"
                aria-label="Add custom symptom"
              />
              {/* AI cursor glow */}
              <div className="absolute right-3 top-1/2 -translate-y-1/2 w-0.5 h-5 bg-blue-500 rounded animate-pulse" />
            </div>
            <button
              type="button"
              onClick={addCustomSymptom}
              className="px-4 py-2.5 rounded-xl bg-blue-100 text-blue-700 font-semibold hover:bg-blue-200 transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-blue-300"
            >
              ➕ Add
            </button>
          </div>

          {/* Selected custom symptoms shown below */}
          {selectedSymptoms.filter((s) => !SYMPTOM_OPTIONS.includes(s)).length > 0 && (
            <div className="flex flex-wrap gap-2 mt-3">
              {selectedSymptoms
                .filter((s) => !SYMPTOM_OPTIONS.includes(s))
                .map((s) => (
                  <span
                    key={s}
                    className="px-3 py-1.5 rounded-full bg-green-100 text-green-700 text-sm font-semibold flex items-center gap-1 animate-chipBounce"
                  >
                    {s}
                    <button
                      type="button"
                      onClick={() => toggleSymptom(s)}
                      className="ml-1 text-green-500 hover:text-red-500 transition-colors"
                      aria-label={`Remove ${s}`}
                    >
                      ✕
                    </button>
                  </span>
                ))}
            </div>
          )}

          {/* Valid indicator */}
          {selectedSymptoms.length > 0 && (
            <div className="mt-4 flex items-center gap-2 text-green-600 text-sm font-medium animate-fadeIn">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
              {selectedSymptoms.length} symptom{selectedSymptoms.length > 1 ? "s" : ""} selected
            </div>
          )}
        </div>

        {/* ─── 3B. AI IMAGE DISEASE PREDICTION ─── */}
        <div className="w-full max-w-2xl bg-white/70 backdrop-blur-xl rounded-2xl border border-purple-200/50 shadow-xl p-6 sm:p-8 mb-8 transition-all duration-500 hover:shadow-2xl hover:-translate-y-0.5 animate-slideUp" style={{ animationDelay: "0.1s" }}>
          <ImageDiagnosis onSymptomsDetected={handleImageSymptomsDetected} />
        </div>

        {/* ─── 4. SEVERITY SELECTOR ─── */}
        <div
          className={`w-full max-w-2xl mb-8 animate-slideUp ${
            shakeField === "severity" ? "animate-shake" : ""
          }`}
          style={{ animationDelay: "0.15s" }}
        >
          <h3 className="text-lg font-bold text-blue-700 mb-4">How severe are your symptoms?</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {SEVERITY_LEVELS.map((lvl) => {
              const active = severity === lvl.key;
              return (
                <button
                  key={lvl.key}
                  type="button"
                  onClick={() => setSeverity(lvl.key)}
                  className={`relative p-5 rounded-2xl border-2 text-center transition-all duration-400 focus:outline-none focus:ring-2 ${lvl.activeRing} cursor-pointer group ${
                    active
                      ? `${lvl.color} ${lvl.glow} shadow-xl scale-[1.04] ring-2 ${lvl.activeRing}`
                      : "bg-white/70 backdrop-blur border-slate-200 hover:shadow-lg hover:scale-[1.03] hover:-translate-y-0.5"
                  }`}
                  style={{ perspective: "600px" }}
                  aria-pressed={active}
                >
                  <span className="text-3xl mb-2 block group-hover:scale-110 transition-transform duration-300">
                    {lvl.emoji}
                  </span>
                  <span className="text-base font-bold block">{lvl.label}</span>
                  <span className="text-xs text-slate-500 block mt-1">{lvl.desc}</span>
                  {active && (
                    <div className="absolute inset-0 rounded-2xl border-2 border-current opacity-30 animate-pulse pointer-events-none" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* ─── 5. DURATION SLIDER ─── */}
        <div className="w-full max-w-2xl mb-8 animate-slideUp" style={{ animationDelay: "0.3s" }}>
          <h3 className="text-lg font-bold text-blue-700 mb-4">
            How long have you had symptoms?
          </h3>
          <div className="bg-white/70 backdrop-blur-xl rounded-2xl border border-white/50 shadow-lg p-6">
            {/* Slider */}
            <input
              type="range"
              min={0}
              max={DURATION_STOPS.length - 1}
              step={1}
              value={duration}
              onChange={(e) => setDuration(Number(e.target.value))}
              className="w-full h-2 appearance-none rounded-full bg-blue-100 accent-blue-600 cursor-pointer slider-glow"
              aria-label="Symptom duration"
              aria-valuetext={DURATION_STOPS[duration].label}
            />
            {/* Labels */}
            <div className="flex justify-between mt-3">
              {DURATION_STOPS.map((s, idx) => (
                <span
                  key={s.value}
                  className={`text-xs sm:text-sm font-medium transition-colors duration-300 ${
                    idx === duration ? "text-blue-700 font-bold" : "text-slate-400"
                  }`}
                >
                  {s.label}
                </span>
              ))}
            </div>
            {/* Active tooltip */}
            <div className="mt-3 text-center">
              <span className="inline-block px-4 py-1.5 rounded-full bg-blue-600 text-white text-sm font-semibold shadow-lg shadow-blue-300/40 transition-all duration-300">
                {DURATION_STOPS[duration].label}
              </span>
            </div>
          </div>
        </div>

        {/* ─── 6. OPTIONAL DETAILS (Accordion) ─── */}
        <div className="w-full max-w-2xl mb-10 animate-slideUp" style={{ animationDelay: "0.45s" }}>
          <button
            type="button"
            onClick={() => setShowOptional((v) => !v)}
            className="w-full flex items-center justify-between px-6 py-4 rounded-2xl bg-white/70 backdrop-blur-xl border border-white/50 shadow-md hover:shadow-lg transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-blue-300 group"
            aria-expanded={showOptional}
          >
            <span className="text-base font-semibold text-slate-700 group-hover:text-blue-700 transition-colors">
              Add more details <span className="text-slate-400 font-normal">(optional)</span>
            </span>
            <svg
              className={`w-5 h-5 text-slate-400 transition-transform duration-300 ${showOptional ? "rotate-180" : ""}`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
            </svg>
          </button>

          <div
            className={`overflow-hidden transition-all duration-500 ease-in-out ${
              showOptional ? "max-h-[500px] opacity-100 mt-4" : "max-h-0 opacity-0 mt-0"
            }`}
          >
            <div className="bg-white/70 backdrop-blur-xl rounded-2xl border border-white/50 shadow-lg p-6 space-y-5">
              {/* Age */}
              <div>
                <label htmlFor="age-input" className="block text-sm font-semibold text-slate-700 mb-2">
                  Age
                </label>
                <input
                  id="age-input"
                  type="number"
                  min={0}
                  max={120}
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  placeholder="Enter your age"
                  className="w-full max-w-[180px] px-4 py-2.5 rounded-xl border-2 border-slate-200 bg-white text-slate-700 placeholder-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-200 outline-none transition-all duration-300"
                />
              </div>

              {/* Existing Conditions */}
              <div>
                <p className="text-sm font-semibold text-slate-700 mb-3">Existing conditions</p>
                <div className="flex flex-wrap gap-3">
                  {EXISTING_CONDITIONS.map((c) => {
                    const active = conditions.includes(c);
                    return (
                      <button
                        key={c}
                        type="button"
                        onClick={() => toggleCondition(c)}
                        className={`px-4 py-2 rounded-full text-sm font-semibold border-2 transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-blue-300 ${
                          active
                            ? "bg-green-500 text-white border-green-500 shadow-md shadow-green-300/40 scale-105"
                            : "bg-white text-slate-600 border-slate-200 hover:border-green-300 hover:bg-green-50"
                        }`}
                        aria-pressed={active}
                      >
                        {active && <span className="mr-1">✓</span>}
                        {c}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Additional Notes + Voice */}
              <div>
                <p className="text-sm font-semibold text-slate-700 mb-3">Additional notes</p>
                <div className="flex flex-col gap-3">
                  <textarea
                    value={additionalNotes}
                    onChange={(e) => setAdditionalNotes(e.target.value)}
                    rows={4}
                    placeholder="Any other context (e.g., recent travel, triggers, medications)"
                    className="w-full px-4 py-2.5 rounded-xl border-2 border-slate-200 bg-white text-slate-700 placeholder-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-200 outline-none transition-all duration-300"
                  />
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={toggleVoice}
                      disabled={!voiceSupported}
                      className={`px-4 py-2 rounded-xl text-sm font-semibold border-2 transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-blue-300 ${
                        voiceSupported
                          ? "bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100"
                          : "bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed"
                      }`}
                    >
                      {voiceListening ? "Stop voice input" : "Add by voice"}
                    </button>
                    {!voiceSupported && (
                      <span className="text-xs text-slate-400">Voice input not supported in this browser.</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Visual Checklist + Photos */}
              <div>
                <p className="text-sm font-semibold text-slate-700 mb-3">Visual checklist</p>
                <div className="flex flex-wrap gap-3">
                  {VISUAL_CHECKLIST.map((item) => {
                    const active = visualChecklist.includes(item);
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => toggleVisual(item)}
                        className={`px-4 py-2 rounded-full text-sm font-semibold border-2 transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-blue-300 ${
                          active
                            ? "bg-blue-600 text-white border-blue-600 shadow-md shadow-blue-300/40 scale-105"
                            : "bg-white text-slate-600 border-slate-200 hover:border-blue-300 hover:bg-blue-50"
                        }`}
                        aria-pressed={active}
                      >
                        {active && <span className="mr-1">✓</span>}
                        {item}
                      </button>
                    );
                  })}
                </div>
                <div className="mt-3">
                  <label className="block text-xs text-slate-500 mb-2">Optional photo upload (for demo only)</label>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handlePhotosChange}
                    className="block w-full text-sm text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                  />
                  {photoPreviews.length > 0 && (
                    <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {photoPreviews.map((preview) => (
                        <div key={preview.url} className="rounded-xl overflow-hidden border border-slate-200">
                          <img src={preview.url} alt={preview.name} className="w-full h-24 object-cover" />
                          <p className="px-2 py-1 text-[11px] text-slate-500 truncate">{preview.name}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Personal Health Twin (Baseline) */}
              <div>
                <p className="text-sm font-semibold text-slate-700 mb-3">Personal health twin baseline</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs text-slate-500 mb-1">Sleep hours</label>
                    <input
                      type="number"
                      min={0}
                      max={24}
                      value={sleepHours}
                      onChange={(e) => setSleepHours(e.target.value)}
                      placeholder="e.g. 7"
                      className="w-full px-3 py-2 rounded-xl border-2 border-slate-200 bg-white text-slate-700 placeholder-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-200 outline-none transition-all duration-300"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-500 mb-1">Resting HR</label>
                    <input
                      type="number"
                      min={30}
                      max={200}
                      value={restingHeartRate}
                      onChange={(e) => setRestingHeartRate(e.target.value)}
                      placeholder="e.g. 72"
                      className="w-full px-3 py-2 rounded-xl border-2 border-slate-200 bg-white text-slate-700 placeholder-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-200 outline-none transition-all duration-300"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-500 mb-1">Activity</label>
                    <div className="flex gap-2">
                      {ACTIVITY_LEVELS.map((level) => (
                        <button
                          key={level}
                          type="button"
                          onClick={() => setActivityLevel(level)}
                          className={`px-3 py-2 rounded-full text-xs font-semibold border-2 transition-all duration-300 ${
                            activityLevel === level
                              ? "bg-green-500 text-white border-green-500"
                              : "bg-white text-slate-600 border-slate-200 hover:border-green-300 hover:bg-green-50"
                          }`}
                        >
                          {level}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ─── 7. CTA BUTTON ─── */}
        <div className="w-full max-w-2xl animate-slideUp" style={{ animationDelay: "0.6s" }}>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={!isValid}
            className={`w-full py-4 rounded-xl text-lg font-bold shadow-lg transition-all duration-300 flex items-center justify-center gap-3 focus:outline-none focus:ring-2 focus:ring-blue-400 group ${
              isValid
                ? "bg-gradient-to-r from-blue-600 via-blue-500 to-green-500 text-white hover:shadow-xl hover:shadow-blue-300/40 hover:scale-[1.02] active:scale-[0.98]"
                : "bg-slate-200 text-slate-400 cursor-not-allowed"
            }`}
          >
            Analyze Symptoms
            <svg
              className={`w-5 h-5 transition-transform duration-300 ${isValid ? "group-hover:translate-x-1" : ""}`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2.5}
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M13 7l5 5m0 0l-5 5m5-5H6" />
            </svg>
          </button>

          {/* ─── 8. SAFETY MICROCOPY ─── */}
          <p className="text-center text-xs text-slate-400 mt-4 animate-fadeIn" style={{ animationDelay: "1s" }}>
            ⚠️ This tool does not provide medical diagnosis. It offers preliminary guidance only.
          </p>
        </div>
      </main>
    </div>
  );
}
