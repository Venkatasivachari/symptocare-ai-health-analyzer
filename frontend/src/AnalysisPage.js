import React, { useState, useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Header from "./Header";
import { symptomAPI } from "./api";

/* ─────────────────────────────────────────────
   Analysis / Processing Page — Step 2 of 3
   Glassmorphism + AI glow + trust-building UX
   ───────────────────────────────────────────── */

const AI_STEPS = [
  { label: "Collecting symptoms", duration: 1800 },
  { label: "Evaluating severity level", duration: 2200 },
  { label: "Assessing duration impact", duration: 2000 },
  { label: "Determining risk category", duration: 2400 },
  { label: "Generating medical guidance", duration: 2600 },
];

const TOTAL_DURATION = AI_STEPS.reduce((sum, s) => sum + s.duration, 0);

export default function AnalysisPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const data = location.state;

  // ─── State ───
  const [currentStep, setCurrentStep] = useState(0);
  const [progress, setProgress] = useState(0);
  const [cardVisible, setCardVisible] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [showReassurance, setShowReassurance] = useState(false);
  const [transitioning, setTransitioning] = useState(false);
  const [apiResult, setApiResult] = useState(null);
  const [apiError, setApiError] = useState(null);
  const [apiDone, setApiDone] = useState(false);
  const progressRef = useRef(null);
  const apiResultRef = useRef(null);
  const apiErrorRef = useRef(null);

  // Keep refs in sync with state
  useEffect(() => { apiResultRef.current = apiResult; }, [apiResult]);
  useEffect(() => { apiErrorRef.current = apiError; }, [apiError]);

  // Redirect if no data
  useEffect(() => {
    if (!data) {
      navigate("/symptom-check", { replace: true });
    }
  }, [data, navigate]);

  // Card entrance
  useEffect(() => {
    const t = setTimeout(() => setCardVisible(true), 200);
    return () => clearTimeout(t);
  }, []);

  // Show reassurance after 2s
  useEffect(() => {
    const t = setTimeout(() => setShowReassurance(true), 2000);
    return () => clearTimeout(t);
  }, []);

  // Call real API + animate progress simultaneously
  useEffect(() => {
    if (!data) return;
    let elapsed = 0;
    let stepIdx = 0;
    let animDone = false;

    // Map frontend duration labels to backend expected values
    const durationMap = {
      "Today": "Just today",
      "2–3 days": "Few days",
      "1 week": "About a week",
      "1 week+": "More than 2 weeks",
    };

    // Fire real AI API call (public endpoint — works without login)
    const token = localStorage.getItem("symptocare_token");
    console.log("[AnalysisPage] Token exists:", !!token);
    console.log("[AnalysisPage] Sending:", { symptoms: data.symptoms, severity: data.severity, duration: durationMap[data.duration] || data.duration });

    const mappedDuration = durationMap[data.duration] || data.duration;
    const visualText = (data.visualChecklist || []).length
      ? `Visuals: ${(data.visualChecklist || []).join(", ")}.`
      : "";
    const photosText = (data.photoNames || []).length
      ? `Photos: ${(data.photoNames || []).join(", ")}.`
      : "";
    const additionalNotes = [data.additionalNotes || "", visualText, photosText]
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();

    // Always call the public AI endpoint (no login needed)
    symptomAPI
      .analyzeAI(
        data.symptoms,
        data.severity,
        mappedDuration,
        data.conditions || [],
        additionalNotes
      )
      .then((aiResult) => {
        console.log("[AnalysisPage] AI API SUCCESS:", aiResult);
        console.log("[AnalysisPage] Diseases in result:", aiResult?.possible_diseases?.length);
        setApiResult(aiResult);
        setApiDone(true);

        // Also save to history if logged in (fire and forget)
        if (token) {
          symptomAPI
            .analyze(data.symptoms, data.severity, mappedDuration, data.conditions || [], additionalNotes)
            .then((saved) => console.log("[AnalysisPage] Saved to history:", saved?.id))
            .catch((err) => console.warn("[AnalysisPage] History save failed:", err.message));
        }
      })
      .catch((err) => {
        console.error("[AnalysisPage] AI API ERROR:", err);
        setApiError(err.message);
        setApiDone(true);
      });

    const timer = setInterval(() => {
      elapsed += 50;
      const pct = Math.min((elapsed / TOTAL_DURATION) * 100, 100);
      setProgress(pct);

      let cumulative = 0;
      for (let i = 0; i < AI_STEPS.length; i++) {
        cumulative += AI_STEPS[i].duration;
        if (elapsed < cumulative) {
          stepIdx = i;
          break;
        }
        if (i === AI_STEPS.length - 1) stepIdx = AI_STEPS.length;
      }
      setCurrentStep(stepIdx);

      if (elapsed >= TOTAL_DURATION && !animDone) {
        animDone = true;
        clearInterval(timer);
        setProgress(100);
        setCurrentStep(AI_STEPS.length);
        setCompleted(true);
      }
    }, 50);

    return () => clearInterval(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  // Auto-transition to results after BOTH animation AND API complete
  useEffect(() => {
    if (!completed || !apiDone) return;
    console.log("[AnalysisPage] NAVIGATING — completed:", completed, "apiDone:", apiDone);
    console.log("[AnalysisPage] apiResult at navigation:", apiResult);
    console.log("[AnalysisPage] diseases at navigation:", apiResult?.possible_diseases?.length);
    const fadeTimer = setTimeout(() => setTransitioning(true), 1200);
    const navTimer = setTimeout(() => {
      // Use refs to get absolutely latest values
      const latestResult = apiResultRef.current;
      const latestError = apiErrorRef.current;
      console.log("[AnalysisPage] ACTUAL NAVIGATE NOW — latestResult:", latestResult);
      console.log("[AnalysisPage] diseases count:", latestResult?.possible_diseases?.length);
      navigate("/symptom-check/results", {
        state: {
          ...data,
          apiResult: latestResult || null,
          apiError: latestError || null,
        },
      });
    }, 2000);
    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(navTimer);
    };
  }, [completed, apiDone, navigate, data, apiResult, apiError]);

  if (!data) return null;

  const progressWidth = `${Math.round(progress)}%`;

  return (
    <div
      className={`min-h-screen bg-gradient-to-br from-blue-100 via-white to-cyan-50 font-sans flex flex-col relative overflow-hidden transition-opacity duration-700 ${
        transitioning ? "opacity-0 scale-[1.02]" : "opacity-100 scale-100"
      }`}
    >
      {/* ═══════ 1. ANIMATED BACKGROUND ═══════ */}
      <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden" aria-hidden="true">
        {/* Floating particles */}
        {Array.from({ length: 12 }).map((_, i) => (
          <div
            key={i}
            className="absolute rounded-full bg-blue-300/20 blur-sm animate-particle"
            style={{
              width: `${4 + (i % 4) * 3}px`,
              height: `${4 + (i % 4) * 3}px`,
              left: `${8 + (i * 7.5) % 85}%`,
              bottom: `-${10 + (i % 3) * 5}px`,
              animationDuration: `${8 + (i % 5) * 2}s`,
              animationDelay: `${i * 0.6}s`,
            }}
          />
        ))}
        {/* Soft gradient blobs */}
        <div className="absolute -top-40 -left-40 w-[500px] h-[500px] bg-blue-200/30 rounded-full blur-3xl animate-float" />
        <div className="absolute top-1/2 -right-32 w-96 h-96 bg-cyan-200/25 rounded-full blur-3xl animate-float" style={{ animationDelay: "3s" }} />
        <div className="absolute bottom-0 left-1/3 w-80 h-80 bg-blue-100/20 rounded-full blur-3xl animate-float" style={{ animationDelay: "5s" }} />
        {/* Subtle wave overlay */}
        <div className="absolute inset-0 bg-gradient-to-r from-blue-50/50 via-transparent to-cyan-50/50 animate-gradient bg-[length:200%_100%]" />
      </div>

      {/* ═══════ HEADER ═══════ */}
      <Header step={2} minimal />

      {/* ═══════ MAIN CONTENT ═══════ */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 sm:px-6 pt-24 pb-16">

        {/* ─── Step Indicator ─── */}
        <div className="flex items-center gap-0 mb-10 animate-fadeIn">
          {[
            { label: "Enter Symptoms", step: 1 },
            { label: "Analysis", step: 2 },
            { label: "Results", step: 3 },
          ].map((s, idx) => (
            <React.Fragment key={s.step}>
              {idx > 0 && (
                <div className="w-10 sm:w-16 h-0.5 bg-slate-200 relative mx-1">
                  <div
                    className="absolute inset-0 h-full rounded-full transition-all duration-1000 bg-gradient-to-r from-blue-500 to-blue-400"
                    style={{ width: s.step <= 2 ? "100%" : "0%" }}
                  />
                </div>
              )}
              <div className="flex flex-col items-center">
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold border-2 transition-all duration-500 ${
                    s.step < 2
                      ? "bg-green-500 text-white border-green-500 shadow-md"
                      : s.step === 2
                      ? "bg-blue-600 text-white border-blue-600 shadow-lg shadow-blue-300/50 animate-pulse-slow"
                      : "bg-white text-slate-400 border-slate-200"
                  }`}
                >
                  {s.step < 2 ? (
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  ) : (
                    s.step
                  )}
                </div>
                <span className={`text-xs mt-1.5 font-medium ${s.step <= 2 ? "text-blue-700" : "text-slate-400"}`}>
                  {s.label}
                </span>
              </div>
            </React.Fragment>
          ))}
        </div>

        {/* ─── 2. CENTRAL AI ANALYSIS CARD ─── */}
        <div
          className={`w-full max-w-lg transition-all duration-700 ${
            cardVisible ? "opacity-100 scale-100 translate-y-0" : "opacity-0 scale-95 translate-y-6"
          } ${completed && !transitioning ? "scale-[1.02]" : ""}`}
        >
          <div className="relative bg-white/60 backdrop-blur-2xl rounded-2xl border border-white/40 shadow-2xl p-8 sm:p-10 overflow-hidden">
            {/* Glowing border pulse */}
            <div className="absolute inset-0 rounded-2xl border-2 border-blue-400/20 animate-glow pointer-events-none" />

            {/* Card Header */}
            <div className="text-center mb-8">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-blue-700 mb-2 flex items-center justify-center gap-2">
                <span className="text-3xl" aria-hidden="true">🧠</span>
                Analyzing Your Symptoms
              </h1>
              <p className="text-slate-500 text-sm">Our AI is carefully reviewing your inputs</p>
            </div>

            {/* ─── 3. CIRCULAR AI LOADER ─── */}
            <div className="flex justify-center mb-8">
              <div className="relative w-32 h-32">
                {/* Background ring */}
                <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120">
                  <circle cx="60" cy="60" r="52" fill="none" stroke="#E2E8F0" strokeWidth="6" />
                  {/* Progress ring */}
                  <circle
                    cx="60"
                    cy="60"
                    r="52"
                    fill="none"
                    stroke="url(#progressGradient)"
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeDasharray={`${2 * Math.PI * 52}`}
                    strokeDashoffset={`${2 * Math.PI * 52 * (1 - progress / 100)}`}
                    className="transition-all duration-300 ease-out"
                    style={{ filter: "drop-shadow(0 0 6px rgba(37,99,235,0.5))" }}
                  />
                  <defs>
                    <linearGradient id="progressGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#2563EB" />
                      <stop offset="100%" stopColor="#38BDF8" />
                    </linearGradient>
                  </defs>
                </svg>
                {/* Rotating glow overlay */}
                <div
                  className="absolute inset-0 rounded-full animate-spin-slow"
                  style={{
                    background: "conic-gradient(from 0deg, transparent 70%, rgba(37,99,235,0.3) 100%)",
                    filter: "blur(8px)",
                  }}
                />
                {/* Center content */}
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  {completed ? (
                    <svg className="w-10 h-10 text-green-500 animate-checkDraw" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  ) : (
                    <span className="text-3xl animate-heartbeat" aria-hidden="true">🧠</span>
                  )}
                  <span className="text-lg font-extrabold text-blue-700 mt-1">{Math.round(progress)}%</span>
                </div>
              </div>
            </div>

            {/* ─── 5. PROGRESS BAR ─── */}
            <div className="mb-8">
              <div className="w-full h-2.5 bg-blue-100/80 rounded-full overflow-hidden">
                <div
                  ref={progressRef}
                  className="h-full rounded-full transition-all duration-300 ease-out"
                  style={{
                    width: progressWidth,
                    background: "linear-gradient(90deg, #2563EB, #38BDF8, #10B981)",
                    boxShadow: "0 0 12px rgba(37,99,235,0.4)",
                  }}
                />
              </div>
              <div className="flex justify-between mt-1.5">
                <span className="text-xs text-slate-400">Processing...</span>
                <span className="text-xs font-semibold text-blue-600">{Math.round(progress)}% Analyzed</span>
              </div>
            </div>

            {/* ─── 4. STEP-BY-STEP AI MESSAGES ─── */}
            <div className="space-y-3">
              {AI_STEPS.map((step, idx) => {
                const isDone = idx < currentStep;
                const isActive = idx === currentStep && !completed;
                const isUpcoming = idx > currentStep;

                return (
                  <div
                    key={step.label}
                    className={`flex items-center gap-3 px-4 py-2.5 rounded-xl transition-all duration-500 ${
                      isDone
                        ? "bg-green-50/80 border border-green-200/60"
                        : isActive
                        ? "bg-blue-50/80 border border-blue-200/60 shadow-sm"
                        : "bg-slate-50/50 border border-transparent"
                    }`}
                    style={{
                      opacity: isUpcoming ? 0.4 : 1,
                      transform: isActive ? "scale(1.01)" : "scale(1)",
                      transition: "all 0.5s cubic-bezier(0.4,0,0.2,1)",
                    }}
                  >
                    {/* Icon */}
                    <div className="flex-shrink-0 w-6 h-6 flex items-center justify-center">
                      {isDone ? (
                        <svg className="w-5 h-5 text-green-500 animate-checkDraw" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                        </svg>
                      ) : isActive ? (
                        <div className="w-5 h-5 rounded-full border-2 border-blue-400 border-t-transparent animate-spin" />
                      ) : (
                        <div className="w-4 h-4 rounded-full bg-slate-200" />
                      )}
                    </div>
                    {/* Label */}
                    <span
                      className={`text-sm font-medium ${
                        isDone ? "text-green-700" : isActive ? "text-blue-700" : "text-slate-400"
                      }`}
                    >
                      {step.label}
                      {isActive && <EllipsisAnimation />}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Completion message */}
            {completed && (
              <div className="mt-6 text-center animate-fadeIn">
                <div className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-green-100 text-green-700 font-semibold text-sm shadow-md shadow-green-200/40">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  Analysis Complete — Loading Results
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ─── 6. CALMING REASSURANCE ─── */}
        <div
          className={`mt-8 text-center transition-all duration-700 ${
            showReassurance ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
          }`}
        >
          <div className="flex items-center justify-center gap-2 text-slate-500 text-sm mb-1">
            <svg className="w-4 h-4 text-blue-400 animate-pulse-slow" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
            Your data is private and securely processed
          </div>
          <p className="text-xs text-slate-400">No personal data is permanently stored.</p>
        </div>
      </main>
    </div>
  );
}

/* ─────────────────────────────────────────────
   Helper Components
   ───────────────────────────────────────────── */

function EllipsisAnimation() {
  const [dots, setDots] = useState("");
  useEffect(() => {
    const interval = setInterval(() => {
      setDots((d) => (d.length >= 3 ? "" : d + "."));
    }, 400);
    return () => clearInterval(interval);
  }, []);
  return <span className="inline-block w-6 text-left">{dots}</span>;
}
