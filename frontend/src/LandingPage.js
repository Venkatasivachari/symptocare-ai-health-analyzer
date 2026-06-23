import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import logo from "./ChatGPT Image Feb 1, 2026, 10_11_27 AM.png";
import Header from "./Header";
import { useLanguage } from "./LanguageContext";

// CountUp animation component
function CountUp({ end, duration, suffix = "" }) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    let start = 0;
    const step = Math.ceil(end / (duration * 60));
    const interval = setInterval(() => {
      start += step;
      if (start >= end) {
        setCount(end);
        clearInterval(interval);
      } else {
        setCount(start);
      }
    }, 1000 / 60);
    return () => clearInterval(interval);
  }, [end, duration]);
  return (
    <>
      {count}
      {suffix}
    </>
  );
}

// Landing Page
export default function LandingPage() {
  const { t } = useLanguage();
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-100 via-white to-green-50 font-sans flex flex-col">
      <Header />

      {/* ───────── Hero Section ───────── */}
      <section
        id="hero"
        className="relative flex flex-col md:flex-row items-center justify-center min-h-[70vh] px-6 md:px-16 pt-28 pb-16 overflow-hidden"
        aria-label="Hero"
      >
        <div className="absolute inset-0 bg-gradient-to-r from-blue-100 via-white to-green-50 animate-gradient z-0" />
        <span className="absolute left-10 top-24 text-5xl text-blue-500 animate-float" style={{ filter: "drop-shadow(0 0 8px #2563EB)" }} aria-hidden="true">💊</span>
        <span className="absolute right-16 top-32 text-5xl text-green-500 animate-float" style={{ filter: "drop-shadow(0 0 8px #10B981)" }} aria-hidden="true">❤️</span>
        <span className="absolute left-1/2 bottom-20 text-5xl text-blue-400 animate-float" style={{ filter: "drop-shadow(0 0 8px #2563EB)" }} aria-hidden="true">🧠</span>

        <div className="flex-1 flex flex-col items-start md:items-start z-10">
          <h1 className="text-4xl md:text-6xl font-extrabold text-blue-700 mb-6 animate-slideUp">
            {t("hero.title")}
          </h1>
          <p className="text-lg md:text-2xl text-slate-700 font-medium mb-8 animate-fadeIn">
            {t("hero.subtitle")}
          </p>
          <div className="flex gap-4 mt-2">
            <Link
              to="/symptom-check"
              className="px-8 py-3 rounded-full bg-blue-600 text-white font-semibold text-lg shadow-lg hover:scale-105 active:scale-95 transition-transform duration-200 animate-bounce focus:outline-none focus:ring-2 focus:ring-blue-400"
            >
              {t("hero.cta")}
            </Link>
            <a
              href="#how"
              className="px-8 py-3 rounded-full bg-white text-blue-600 font-semibold text-lg shadow-lg border border-blue-200 hover:scale-105 active:scale-95 transition-transform duration-200 animate-bounce focus:outline-none focus:ring-2 focus:ring-blue-400"
            >
              {t("hero.learn")}
            </a>
          </div>
        </div>

        <div className="flex-1 flex items-center justify-center z-10 mt-12 md:mt-0">
          <div className="w-80 h-80 rounded-3xl bg-gradient-to-br from-blue-200 via-white to-green-200 shadow-2xl flex items-center justify-center animate-glow">
            <span className="text-7xl" aria-hidden="true">🤖</span>
          </div>
        </div>
      </section>

      {/* ───────── Stats Section ───────── */}
      <section id="stats" className="py-16 bg-white/80 border-b border-blue-100 flex justify-center items-center" aria-label="Statistics">
        <div className="flex flex-col md:flex-row gap-8 w-full max-w-4xl mx-auto px-6">
          {[
            { label: "Symptoms Analyzed", value: 50, suffix: "+", icon: "💊", color: "text-blue-600" },
            { label: "AI Accuracy", value: 90, suffix: "%", icon: "🧠", color: "text-green-600" },
            { label: "Time Saved", value: 80, suffix: "%", icon: "⏱️", color: "text-blue-500" },
            { label: "Hospitals Avoided", value: "Many", icon: "🏥", color: "text-green-500" },
          ].map((stat, idx) => (
            <div
              key={stat.label}
              className="flex-1 bg-white rounded-2xl shadow-lg p-8 flex flex-col items-center transition-all duration-500 hover:shadow-blue-400 hover:-translate-y-2 hover:border-blue-400 border border-transparent animate-slideIn"
              style={{ animationDelay: `${idx * 0.2}s` }}
            >
              <span className={`text-4xl mb-4 ${stat.color} animate-pulse`} aria-hidden="true">{stat.icon}</span>
              <span className="text-5xl font-extrabold text-blue-700 mb-2 drop-shadow">
                {typeof stat.value === "number" ? (
                  <CountUp end={stat.value} duration={1.5} suffix={stat.suffix} />
                ) : (
                  stat.value
                )}
              </span>
              <span className="text-lg text-slate-700 text-center font-semibold drop-shadow">{stat.label}</span>
            </div>
          ))}
        </div>
      </section>

      {/* ───────── How It Works ───────── */}
      <section id="how" className="py-20 px-6 md:px-0 bg-gradient-to-r from-blue-50 via-white to-green-50" aria-label="How it works">
        <h2 className="text-3xl md:text-5xl font-extrabold text-center text-blue-700 mb-14 drop-shadow">How It Works</h2>
        <div className="flex flex-col md:flex-row items-center justify-center gap-10 max-w-5xl mx-auto relative">
          {/* Connecting line */}
          <div className="hidden md:block absolute top-1/2 left-[15%] right-[15%] h-1 bg-gradient-to-r from-blue-300 via-green-300 to-blue-300 rounded-full z-0 animate-pulse" aria-hidden="true" />
          {[
            { icon: "📝", title: "Enter Symptoms", desc: "Describe what you're feeling in simple words." },
            { icon: "🧠", title: "AI Risk Analysis", desc: "Our AI evaluates severity and possible causes." },
            { icon: "🚑", title: "Get Medical Guidance", desc: "Receive clear, actionable next steps instantly." },
          ].map((step, idx) => (
            <div
              key={step.title}
              className="relative z-10 flex-1 flex flex-col items-center p-8 rounded-2xl bg-white/60 backdrop-blur-lg border border-white/40 shadow-xl transition-all duration-500 hover:scale-105 hover:shadow-2xl hover:rotate-1 group"
              style={{ animationDelay: `${idx * 0.3}s` }}
            >
              <span className="text-5xl mb-4 group-hover:scale-125 transition-transform duration-300 animate-pulse" aria-hidden="true">{step.icon}</span>
              <span className="text-sm font-bold text-blue-400 mb-1">Step {idx + 1}</span>
              <h3 className="text-xl font-bold text-blue-700 mb-2">{step.title}</h3>
              <p className="text-slate-600 text-center">{step.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ───────── Interactive Demo ───────── */}
      <section id="demo" className="py-20 px-6 md:px-0 bg-white flex flex-col items-center" aria-label="Interactive demo">
        <h2 className="text-3xl md:text-5xl font-extrabold text-center text-blue-700 mb-10 drop-shadow">See It In Action</h2>
        <div className="relative w-full max-w-md mx-auto rounded-3xl border-4 border-blue-200 bg-gradient-to-br from-blue-50 via-white to-green-50 shadow-2xl p-8 flex flex-col gap-6 animate-glow">
          <div className="bg-white rounded-xl p-4 shadow text-left">
            <span className="text-xs text-blue-400 font-semibold">Symptom Input</span>
            <DemoTyping />
          </div>
          <div className="w-full bg-blue-100 rounded-full h-3 overflow-hidden" role="progressbar" aria-label="Analysis progress">
            <DemoProgressBar />
          </div>
          <div className="flex items-center justify-center">
            <DemoRiskBadge />
          </div>
        </div>
      </section>

      {/* ───────── Features Grid ───────── */}
      <section id="features" className="py-20 px-6 md:px-0 bg-gradient-to-r from-blue-50 via-white to-green-50" aria-label="Features">
        <h2 className="text-3xl md:text-5xl font-extrabold text-center text-blue-700 mb-14 drop-shadow">Features</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-10 max-w-5xl mx-auto">
          {[
            { icon: "⚡", title: "Instant Results", color: "text-yellow-500" },
            { icon: "🛡️", title: "Safe & Secure", color: "text-blue-500" },
            { icon: "🧬", title: "AI-Based Analysis", color: "text-green-500" },
            { icon: "👩‍⚕️", title: "Doctor-Friendly Guidance", color: "text-pink-500" },
            { icon: "📱", title: "Mobile Responsive", color: "text-indigo-500" },
            { icon: "🌍", title: "Easy Access", color: "text-teal-500" },
          ].map((feat, idx) => {
            const CardWrapper = feat.link ? Link : "div";
            const extraProps = feat.link ? { to: feat.link } : {};
            return (
            <CardWrapper
              key={feat.title}
              {...extraProps}
              className="flex flex-col items-center bg-white rounded-2xl shadow-lg p-8 transition-all duration-500 hover:scale-105 hover:shadow-2xl group no-underline"
              style={{ animationDelay: `${idx * 0.15}s`, textDecoration: "none" }}
            >
              <span className={`text-5xl mb-4 ${feat.color} group-hover:rotate-12 transition-transform duration-300`} aria-hidden="true">{feat.icon}</span>
              <h3 className="text-lg font-bold text-blue-700 mb-1">{feat.title}</h3>
              {feat.link && <span className="text-xs text-blue-400 mt-1">Click to open →</span>}
            </CardWrapper>
            );
          })}
        </div>
      </section>

      {/* ───────── CTA Section ───────── */}
      <section id="cta" className="relative py-20 px-6 md:px-0 text-center bg-gradient-to-r from-blue-600 via-blue-500 to-green-500 overflow-hidden" aria-label="Call to action">
        <div className="absolute inset-0 opacity-20 animate-pulse bg-gradient-to-r from-blue-400 via-green-400 to-blue-400 bg-[length:200%_200%] animate-gradient z-0" aria-hidden="true" />
        <h2 className="relative z-10 text-3xl md:text-5xl font-extrabold text-white mb-4 drop-shadow-xl">Don&apos;t Ignore Your Symptoms.</h2>
        <p className="relative z-10 text-xl md:text-2xl text-white/90 mb-8">Let AI Guide You.</p>
        <Link
          to="/symptom-check"
          className="relative z-10 inline-block px-12 py-4 rounded-full bg-white text-blue-700 font-bold text-xl shadow-lg hover:scale-110 active:scale-95 transition-transform duration-200 animate-bounce focus:outline-none focus:ring-2 focus:ring-blue-300"
        >
          👉 Start Symptom Check
        </Link>
      </section>

      {/* ───────── Footer ───────── */}
      <footer id="contact" className="w-full py-8 bg-white border-t border-blue-100" role="contentinfo">
        <div className="max-w-4xl mx-auto flex flex-col items-center gap-3">
          <div className="w-24 h-1 rounded-full bg-gradient-to-r from-blue-400 via-green-400 to-blue-400 mb-3 animate-pulse" aria-hidden="true" />
          <div className="flex items-center mb-1">
            <img src={logo} alt="SymptoCare" className="h-8 w-auto" />
          </div>
          <span className="text-sm text-slate-500 text-center">AI-powered symptom analysis for smarter health decisions.</span>
          <span className="text-xs text-slate-400 text-center">⚠️ Disclaimer: SymptoCare does not provide medical diagnoses. Always consult a professional.</span>
          <span className="text-xs text-slate-400">Built with React, Tailwind CSS, FastAPI &amp; AI</span>
          <span className="text-xs text-slate-400">&copy; {new Date().getFullYear()} SymptoCare. All rights reserved.</span>
        </div>
      </footer>
    </div>
  );
}

/* ─────────────────────────────────────────────
   Helper Components (below default export)
   ───────────────────────────────────────────── */

// Demo Typing Animation — loops continuously
function DemoTyping() {
  const text = "I have a headache and feel dizzy...";
  const [displayed, setDisplayed] = useState("");

  useEffect(() => {
    let i = 0;
    let timeout = null;
    let interval = null;

    const startTyping = () => {
      i = 0;
      interval = setInterval(() => {
        i++;
        setDisplayed(text.slice(0, i));
        if (i >= text.length) {
          clearInterval(interval);
          timeout = setTimeout(() => {
            setDisplayed("");
            startTyping();
          }, 2000);
        }
      }, 60);
    };

    startTyping();
    return () => {
      clearInterval(interval);
      clearTimeout(timeout);
    };
  }, []);

  return (
    <p className="text-slate-800 font-medium mt-1 min-h-[24px]" aria-live="polite">
      {displayed}
      <span className="inline-block w-0.5 h-5 bg-blue-500 ml-0.5 animate-pulse" aria-hidden="true" />
    </p>
  );
}

// Demo Progress Bar
function DemoProgressBar() {
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    const interval = setInterval(() => {
      setProgress((p) => (p >= 100 ? 0 : p + 2));
    }, 60);
    return () => clearInterval(interval);
  }, []);

  return (
    <div
      className="h-3 rounded-full bg-gradient-to-r from-blue-400 via-green-400 to-blue-500 transition-all duration-200"
      style={{ width: `${progress}%` }}
    />
  );
}

// Demo Risk Badge
function DemoRiskBadge() {
  const levels = [
    { label: "Low Risk", color: "bg-green-400 text-green-900" },
    { label: "Moderate Risk", color: "bg-yellow-400 text-yellow-900" },
    { label: "High Risk", color: "bg-red-400 text-red-900" },
  ];
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setIdx((i) => (i + 1) % levels.length);
    }, 2000);
    return () => clearInterval(interval);
  }, [levels.length]);

  return (
    <span
      className={`px-6 py-2 rounded-full font-bold text-lg shadow transition-all duration-500 ${levels[idx].color}`}
      role="status"
      aria-live="polite"
    >
      {levels[idx].label}
    </span>
  );
}
