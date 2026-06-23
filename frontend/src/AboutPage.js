import React, { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import logo from "./ChatGPT Image Feb 1, 2026, 10_11_27 AM.png";
import Header from "./Header";

/* ────────────────────────────────────────
   About Page – Calm, informative, academic
   ──────────────────────────────────────── */

// ─── Intersection Observer Hook ───
function useReveal(threshold = 0.15) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) { setVisible(true); obs.unobserve(el); } },
      { threshold }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [threshold]);
  return [ref, visible];
}

// ─── Timeline steps ───
const TIMELINE = [
  { icon: "📝", title: "Symptom Input", desc: "User selects symptoms, severity and duration through an intuitive interface" },
  { icon: "🤖", title: "AI Processing", desc: "The system analyzes the combination of symptoms using intelligent algorithms" },
  { icon: "📊", title: "Risk Assessment", desc: "A risk level is determined based on symptom patterns and severity indicators" },
  { icon: "💡", title: "Medical Guidance", desc: "Personalized, non-diagnostic guidance and precautions are presented to the user" },
];

// ─── Tech Stack ───
const TECH_STACK = [
  {
    category: "Frontend",
    icon: (
      <svg className="w-8 h-8 text-blue-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
      </svg>
    ),
    techs: "React · Tailwind CSS · Framer-style Animations",
    desc: "Modern, responsive UI with glassmorphism and smooth micro-interactions",
  },
  {
    category: "Backend",
    icon: (
      <svg className="w-8 h-8 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14M5 12a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v4a2 2 0 01-2 2M5 12a2 2 0 00-2 2v4a2 2 0 002 2h14a2 2 0 002-2v-4a2 2 0 00-2-2" />
      </svg>
    ),
    techs: "Python · FastAPI · Uvicorn",
    desc: "High-performance async API with automatic validation and documentation",
  },
  {
    category: "AI / ML",
    icon: (
      <svg className="w-8 h-8 text-purple-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
      </svg>
    ),
    techs: "Symptom Analysis Engine · Risk Scoring",
    desc: "Intelligent symptom evaluation with multi-factor risk determination",
  },
  {
    category: "Tools & APIs",
    icon: (
      <svg className="w-8 h-8 text-amber-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M11.42 15.17l-5.384-3.077A.75.75 0 015.25 11.4V4.8a.75.75 0 01.386-.658l5.384-3.077a.75.75 0 01.728 0l5.384 3.077a.75.75 0 01.386.658v6.6a.75.75 0 01-.386.658l-5.384 3.077a.75.75 0 01-.728 0z" />
      </svg>
    ),
    techs: "React Router · Vite · Git · VS Code",
    desc: "Modern development toolchain for efficient building and deployment",
  },
];

// ─── Ethics points ───
const ETHICS_POINTS = [
  { icon: "🚫", text: "This is not a medical diagnosis system" },
  { icon: "👨‍⚕️", text: "Does not replace professional medical advice or doctors" },
  { icon: "📚", text: "Designed for informational and academic use only" },
  { icon: "🏥", text: "Always encourages professional consultation for health concerns" },
  { icon: "🔒", text: "No personal health data is stored or transmitted" },
];

export default function AboutPage() {
  const [heroLoaded, setHeroLoaded] = useState(false);
  const [underlineWidth, setUnderlineWidth] = useState(0);

  // Section reveal refs
  const [problemRef, problemVisible] = useReveal();
  const [solutionRef, solutionVisible] = useReveal();
  const [timelineRef, timelineVisible] = useReveal();
  const [techRef, techVisible] = useReveal();
  const [ethicsRef, ethicsVisible] = useReveal();
  const [devRef, devVisible] = useReveal();

  // Hero entrance
  useEffect(() => {
    const t1 = setTimeout(() => setHeroLoaded(true), 150);
    const t2 = setTimeout(() => setUnderlineWidth(100), 700);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50 font-sans flex flex-col relative overflow-hidden">

      {/* ═══════ ANIMATED BACKGROUND ═══════ */}
      <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden" aria-hidden="true">
        <div className="absolute -top-32 -left-32 w-[500px] h-[500px] bg-blue-100/20 rounded-full blur-3xl animate-float" />
        <div className="absolute top-1/2 -right-24 w-80 h-80 bg-green-100/15 rounded-full blur-3xl animate-float" style={{ animationDelay: "3s" }} />
        <div className="absolute bottom-0 left-1/3 w-96 h-96 bg-purple-100/10 rounded-full blur-3xl animate-float" style={{ animationDelay: "6s" }} />
        {["🩺", "🧬", "💊", "❤️", "🔬"].map((icon, i) => (
          <span
            key={icon}
            className="absolute text-3xl opacity-[0.04] animate-float"
            style={{ left: `${8 + i * 20}%`, top: `${10 + (i % 3) * 30}%`, animationDelay: `${i * 2}s` }}
          >
            {icon}
          </span>
        ))}
      </div>

      {/* ═══════ HEADER ═══════ */}
      <Header />

      {/* ═══════ MAIN CONTENT ═══════ */}
      <main className="relative z-10 flex-1 pt-24 pb-16">

        {/* ════════════════════════════════════
            1️⃣ HERO HEADER
            ════════════════════════════════════ */}
        <section className="max-w-4xl mx-auto text-center px-6 py-16 sm:py-24">
          <div className={`transition-all duration-1000 ${heroLoaded ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"}`}>
            {/* Abstract AI illustration */}
            <div className="flex justify-center mb-8">
              <div className="relative w-20 h-20">
                <div className="absolute inset-0 rounded-full bg-gradient-to-br from-blue-400/20 to-green-400/20 animate-pulse-slow" />
                <div className="absolute inset-2 rounded-full bg-gradient-to-br from-blue-500/10 to-green-500/10 animate-float" />
                <div className="absolute inset-0 flex items-center justify-center">
                  <svg className="w-10 h-10 text-blue-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                  </svg>
                </div>
              </div>
            </div>

            <h1 className="text-4xl sm:text-5xl font-extrabold text-slate-800 tracking-tight mb-4">
              About This Project
            </h1>

            {/* Animated underline */}
            <div className="flex justify-center mb-6">
              <div
                className="h-1 rounded-full bg-gradient-to-r from-blue-500 via-green-400 to-blue-500"
                style={{ width: `${underlineWidth}%`, maxWidth: "200px", transition: "width 1s cubic-bezier(0.4,0,0.2,1)" }}
              />
            </div>

            <p className="text-lg sm:text-xl text-slate-500 max-w-2xl mx-auto leading-relaxed">
              Improving access to reliable health guidance using Artificial Intelligence
            </p>
          </div>
        </section>

        {/* ════════════════════════════════════
            2️⃣ PROBLEM OVERVIEW
            ════════════════════════════════════ */}
        <section ref={problemRef} className="max-w-5xl mx-auto px-6 py-12 sm:py-16">
          <div className={`grid md:grid-cols-2 gap-10 items-center transition-all duration-700 ${problemVisible ? "opacity-100 translate-x-0" : "opacity-0 -translate-x-10"}`}>
            {/* Left — Icon + Statement */}
            <div className="flex flex-col items-center md:items-start text-center md:text-left">
              <div className={`w-20 h-20 rounded-2xl bg-red-50 flex items-center justify-center mb-6 transition-all duration-700 ${problemVisible ? "scale-100" : "scale-75"}`}>
                <svg className="w-10 h-10 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
                </svg>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-800 mb-2 flex items-center gap-2">
                <span aria-hidden="true">🩺</span> The Problem
              </h2>
              <p className="text-slate-500 text-sm font-medium">A gap in early health guidance</p>
            </div>

            {/* Right — Paragraph */}
            <div className={`transition-all duration-700 delay-200 ${problemVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"}`}>
              <div className="bg-white/60 backdrop-blur-xl rounded-2xl border border-white/50 shadow-lg p-8">
                <p className="text-slate-600 leading-relaxed mb-4">
                  Patients often struggle to assess symptom severity, leading to <strong className="text-slate-800">delayed or unnecessary medical visits</strong>. In many regions, access to timely medical consultation is limited.
                </p>
                <p className="text-slate-600 leading-relaxed mb-4">
                  People frequently turn to <strong className="text-slate-800">unreliable online sources</strong> for health information, resulting in misinterpretation, anxiety, and poor health decisions.
                </p>
                <p className="text-slate-600 leading-relaxed">
                  There is a critical need for a <strong className="text-slate-800">trustworthy, accessible tool</strong> that provides preliminary health guidance while encouraging professional consultation.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ════════════════════════════════════
            3️⃣ SOLUTION OVERVIEW
            ════════════════════════════════════ */}
        <section ref={solutionRef} className="max-w-4xl mx-auto px-6 py-12 sm:py-16">
          <div className={`transition-all duration-700 ${solutionVisible ? "opacity-100 scale-100" : "opacity-0 scale-95"}`}>
            <div className="relative bg-white/60 backdrop-blur-2xl rounded-2xl border border-white/50 shadow-xl p-8 sm:p-10 hover:shadow-2xl hover:shadow-blue-100/40 transition-shadow duration-500 group overflow-hidden">
              {/* Glow edge */}
              <div className="absolute inset-0 rounded-2xl border-2 border-blue-200/0 group-hover:border-blue-200/50 transition-all duration-500 pointer-events-none" />

              <h2 className="text-2xl sm:text-3xl font-bold text-slate-800 mb-6 flex items-center gap-2">
                <span aria-hidden="true">🧠</span> Our Approach
              </h2>

              <div className="space-y-5">
                {[
                  { icon: "🔍", text: "AI analyzes symptoms using multi-factor evaluation" },
                  { icon: "📈", text: "Estimates risk level based on severity, duration, and symptom combinations" },
                  { icon: "🛡️", text: "Provides safe, non-diagnostic guidance with actionable recommendations" },
                  { icon: "🏥", text: "Always recommends professional consultation for serious concerns" },
                ].map((item, idx) => (
                  <div
                    key={item.text}
                    className={`flex items-start gap-4 transition-all duration-500 ${solutionVisible ? "opacity-100 translate-x-0" : "opacity-0 translate-x-4"}`}
                    style={{ transitionDelay: `${300 + idx * 150}ms` }}
                  >
                    <span className="text-xl flex-shrink-0 mt-0.5" aria-hidden="true">{item.icon}</span>
                    <p className="text-slate-600 leading-relaxed">{item.text}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ════════════════════════════════════
            4️⃣ HOW THE SYSTEM WORKS (TIMELINE)
            ════════════════════════════════════ */}
        <section ref={timelineRef} className="max-w-4xl mx-auto px-6 py-12 sm:py-16">
          <h2 className={`text-2xl sm:text-3xl font-bold text-slate-800 text-center mb-12 transition-all duration-700 ${timelineVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"}`}>
            How the System Works
          </h2>

          <div className="relative">
            {/* Vertical line */}
            <div className="absolute left-6 sm:left-1/2 sm:-translate-x-px top-0 bottom-0 w-0.5 bg-slate-200 overflow-hidden rounded-full">
              <div
                className="w-full bg-gradient-to-b from-blue-400 to-green-400 rounded-full transition-all duration-[1.5s] ease-out"
                style={{ height: timelineVisible ? "100%" : "0%" }}
              />
            </div>

            {/* Steps */}
            <div className="space-y-12">
              {TIMELINE.map((step, idx) => {
                const isLeft = idx % 2 === 0;
                return (
                  <div
                    key={step.title}
                    className={`relative flex items-center transition-all duration-700 ${timelineVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"}`}
                    style={{ transitionDelay: `${400 + idx * 250}ms` }}
                  >
                    {/* Mobile / left-aligned layout */}
                    <div className="sm:hidden flex items-start gap-4 pl-14">
                      <div className="absolute left-3 w-7 h-7 rounded-full bg-white border-2 border-blue-400 flex items-center justify-center text-sm shadow-md z-10">
                        {step.icon}
                      </div>
                      <div className="bg-white/70 backdrop-blur-xl rounded-xl border border-white/50 shadow-md p-5 hover:shadow-lg hover:border-blue-200 transition-all duration-300">
                        <h3 className="font-bold text-slate-800 mb-1">{step.title}</h3>
                        <p className="text-sm text-slate-500 leading-relaxed">{step.desc}</p>
                      </div>
                    </div>

                    {/* Desktop alternating layout */}
                    <div className="hidden sm:grid sm:grid-cols-[1fr_40px_1fr] w-full items-center">
                      <div className={isLeft ? "" : "order-3"}>
                        <div className={`bg-white/70 backdrop-blur-xl rounded-xl border border-white/50 shadow-md p-5 hover:shadow-lg hover:border-blue-200 transition-all duration-300 ${isLeft ? "text-right mr-4" : "text-left ml-4"}`}>
                          <h3 className="font-bold text-slate-800 mb-1">{step.title}</h3>
                          <p className="text-sm text-slate-500 leading-relaxed">{step.desc}</p>
                        </div>
                      </div>
                      <div className="flex justify-center order-2">
                        <div className="w-10 h-10 rounded-full bg-white border-2 border-blue-400 flex items-center justify-center text-lg shadow-md z-10 hover:scale-110 hover:border-green-400 transition-all duration-300">
                          {step.icon}
                        </div>
                      </div>
                      <div className={isLeft ? "order-3" : ""} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ════════════════════════════════════
            5️⃣ TECHNOLOGY STACK
            ════════════════════════════════════ */}
        <section ref={techRef} className="max-w-5xl mx-auto px-6 py-12 sm:py-16">
          <h2 className={`text-2xl sm:text-3xl font-bold text-slate-800 text-center mb-12 transition-all duration-700 ${techVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"}`}>
            Technology Stack
          </h2>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {TECH_STACK.map((tech, idx) => (
              <div
                key={tech.category}
                className={`group bg-white/60 backdrop-blur-xl rounded-2xl border border-white/50 shadow-lg p-6 text-center
                  hover:shadow-xl hover:shadow-blue-100/30 hover:-translate-y-1 hover:border-blue-200
                  transition-all duration-500 ${techVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"}`}
                style={{ transitionDelay: `${200 + idx * 150}ms` }}
              >
                {/* Icon */}
                <div className={`inline-flex items-center justify-center w-14 h-14 rounded-xl bg-slate-50 mb-4 group-hover:scale-110 transition-transform duration-300 ${techVisible ? "animate-techBounce" : ""}`}
                  style={{ animationDelay: `${600 + idx * 200}ms` }}
                >
                  {tech.icon}
                </div>
                <h3 className="font-bold text-slate-800 mb-1">{tech.category}</h3>
                <p className="text-xs text-blue-500 font-semibold mb-3">{tech.techs}</p>
                <p className="text-sm text-slate-500 leading-relaxed">{tech.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ════════════════════════════════════
            6️⃣ ETHICS, SAFETY & LIMITATIONS
            ════════════════════════════════════ */}
        <section ref={ethicsRef} className="max-w-3xl mx-auto px-6 py-12 sm:py-16">
          <div className={`transition-all duration-700 ${ethicsVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"}`}>
            <div className="bg-amber-50/60 backdrop-blur-xl rounded-2xl border border-amber-200/60 shadow-lg p-8 sm:p-10">
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-800 mb-6 flex items-center gap-2">
                <span aria-hidden="true">⚠️</span> Ethics & Limitations
              </h2>

              <div className="space-y-4">
                {ETHICS_POINTS.map((point, idx) => (
                  <div
                    key={point.text}
                    className={`flex items-start gap-4 transition-all duration-500 ${ethicsVisible ? "opacity-100 translate-x-0" : "opacity-0 -translate-x-4"}`}
                    style={{ transitionDelay: `${300 + idx * 120}ms` }}
                  >
                    <span className={`text-xl flex-shrink-0 mt-0.5 ${ethicsVisible ? "animate-ethicsPulse" : ""}`}
                      style={{ animationDelay: `${500 + idx * 120}ms` }}
                      aria-hidden="true"
                    >
                      {point.icon}
                    </span>
                    <p className="text-slate-600 leading-relaxed">{point.text}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ════════════════════════════════════
            7️⃣ PROJECT & DEVELOPER INFO
            ════════════════════════════════════ */}
        <section ref={devRef} className="max-w-3xl mx-auto px-6 py-12 sm:py-16">
          {/* Divider */}
          <div className="flex justify-center mb-10">
            <div
              className="h-px bg-gradient-to-r from-transparent via-blue-300 to-transparent rounded-full"
              style={{ width: devVisible ? "100%" : "0%", transition: "width 1.2s cubic-bezier(0.4,0,0.2,1)" }}
            />
          </div>

          <div className={`transition-all duration-700 ${devVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"}`}>
            <div className="bg-white/60 backdrop-blur-xl rounded-2xl border border-white/50 shadow-lg p-8 sm:p-10 text-center">
              <div className="flex justify-center mb-6">
                <img src={logo} alt="SymptoCare" className="h-12 w-auto" />
              </div>

              <h2 className="text-2xl font-bold text-slate-800 mb-6">Project Information</h2>

              <div className="grid sm:grid-cols-2 gap-4 text-left max-w-md mx-auto">
                {[
                  { label: "Project", value: "SymptoCare" },
                  { label: "Type", value: "AI Health Guidance System" },
                  { label: "Year", value: "2026" },
                  { label: "Purpose", value: "Academic & Research" },
                ].map((item) => (
                  <div key={item.label} className="flex items-center gap-3 p-3 rounded-lg hover:bg-blue-50/50 transition-colors duration-300">
                    <span className="text-xs font-bold text-blue-500 uppercase tracking-wider w-16">{item.label}</span>
                    <span className="text-sm text-slate-700 font-medium">{item.value}</span>
                  </div>
                ))}
              </div>

              {/* CTA link */}
              <div className="mt-8">
                <Link
                  to="/symptom-check"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-gradient-to-r from-blue-600 to-green-500 text-white font-semibold shadow-lg hover:shadow-xl hover:scale-105 transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-blue-400 group"
                >
                  Try SymptoCare Now
                  <svg className="w-4 h-4 group-hover:translate-x-1 transition-transform duration-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                  </svg>
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* ═══════ FOOTER ═══════ */}
      <footer className="relative z-10 py-8 border-t border-slate-200/60 bg-white/40 backdrop-blur-sm">
        <div className="max-w-5xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img src={logo} alt="SymptoCare" className="h-8 w-auto opacity-70" />
            <span className="text-sm text-slate-400">© 2026 SymptoCare. For academic & informational use only.</span>
          </div>
          <div className="flex items-center gap-6 text-xs text-slate-400">
            <span className="flex items-center gap-1">
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
              AI-Powered
            </span>
            <span className="flex items-center gap-1">
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
              Privacy-First
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
