import React, { useState, useCallback } from "react";
import { NavLink, Link, useNavigate } from "react-router-dom";
import { useAuth } from "./AuthContext";
import { useLanguage } from "./LanguageContext";
import logo from "./ChatGPT Image Feb 1, 2026, 10_11_27 AM.png";

/* ──────────────────────────────────────────
   Shared Header — single source of truth
   Props:
     step     — 1 | 2 | 3 (shows step pill)
     minimal  — hides nav links (for analysis)
   ────────────────────────────────────────── */

const NAV_LINKS = [
  { key: "nav.home", to: "/" },
  { key: "nav.symptomCheck", to: "/symptom-check" },
  { key: "nav.hospitals", to: "/hospitals" },
  { key: "nav.pharmacies", to: "/pharmacies" },
  { key: "nav.emergency", to: "/emergency" },
  { key: "nav.timeline", to: "/timeline" },
  { key: "nav.about", to: "/about" },
];

export default function Header({ step, minimal = false }) {
  const { user, logout } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const closeMobile = useCallback(() => setMobileMenuOpen(false), []);

  // Step pill config
  const stepPillBg = step === 3 ? "bg-green-50 border-green-200" : "bg-blue-50 border-blue-200";
  const stepPillText = step === 3 ? "text-green-600" : "text-blue-600";
  const stepBarGradient = step === 3
    ? "from-blue-500 via-green-400 to-green-500"
    : "from-blue-500 to-green-400";
  const stepBarWidth = step === 1 ? "33%" : step === 2 ? "66%" : "100%";

  return (
    <header className="fixed top-0 left-0 w-full z-50 bg-white/80 backdrop-blur-md border-b border-blue-100/60 shadow-sm" role="banner">
      <nav className="max-w-7xl mx-auto flex items-center justify-between px-6 py-3" aria-label="Main navigation">

        {/* ─── Logo ─── */}
        <Link to="/" className="flex items-center focus:outline-none focus:ring-2 focus:ring-blue-400 rounded-lg">
          <img src={logo} alt="SymptoCare" className="h-14 w-auto" />
        </Link>

        {/* ─── Desktop Nav Links ─── */}
        {!minimal && (
          <ul className="hidden md:flex items-center gap-8">
            {NAV_LINKS.map((link) => (
              <li key={link.key}>
                <NavLink
                  to={link.to}
                  className={({ isActive }) => `text-slate-700 font-medium transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-blue-400 rounded px-2 py-1 ${isActive ? "text-blue-700 font-semibold" : "hover:text-blue-600"}`}
                  onClick={closeMobile}
                >
                  {t(link.key)}
                </NavLink>
              </li>
            ))}
          </ul>
        )}

        {/* ─── Right Section ─── */}
        <div className="flex items-center gap-3">
          {/* SOS Button - Always Visible for Logged In Users */}
          {user && (
            <button
              onClick={() => navigate('/emergency-realtime')}
              className="px-3 py-2 bg-red-600 text-white font-bold rounded-full hover:bg-red-700 shadow-lg text-xs md:text-sm animate-pulse"
              title="Real-time Emergency Mode"
            >
              🆘 SOS
            </button>
          )}

          <div className="hidden md:flex items-center gap-2">
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="text-sm bg-white/80 border border-blue-100 rounded-full px-3 py-1.5 text-slate-600 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
              aria-label="Select language"
            >
              <option value="en">English</option>
              <option value="hi">Hindi</option>
              <option value="te">Telugu</option>
            </select>
          </div>

          {/* Step Pill (when in symptom flow) */}
          {step && (
            <div className={`hidden sm:flex items-center gap-2 px-3 py-1 rounded-full border ${stepPillBg}`}>
              <span className={`text-xs font-semibold ${stepPillText}`}>Step {step} / 3</span>
              <div className="w-16 h-1.5 bg-blue-100 rounded-full overflow-hidden">
                <div
                  className={`h-full bg-gradient-to-r ${stepBarGradient} rounded-full transition-all duration-1000 ease-out`}
                  style={{ width: stepBarWidth }}
                />
              </div>
            </div>
          )}

          {/* Desktop: Auth-aware buttons */}
          <div className="hidden md:flex items-center gap-3">
            {user ? (
              /* ─── Logged In ─── */
              <div className="relative">
                <button
                  onClick={() => setProfileOpen((v) => !v)}
                  className="flex items-center gap-2 px-3 py-2 rounded-full hover:bg-blue-50 transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-blue-400"
                  aria-expanded={profileOpen}
                  aria-haspopup="true"
                >
                  {/* Avatar */}
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-green-400 flex items-center justify-center text-white text-sm font-bold shadow-sm">
                    {user.name ? user.name.charAt(0).toUpperCase() : "U"}
                  </div>
                  <span className="text-sm font-medium text-slate-700 max-w-[100px] truncate">
                    {user.name || "User"}
                  </span>
                  <svg className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${profileOpen ? "rotate-180" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                  </svg>
                </button>

                {/* Dropdown */}
                {profileOpen && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setProfileOpen(false)} />
                    <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-xl border border-slate-200 py-2 z-50 animate-fadeIn">
                      <div className="px-4 py-2 border-b border-slate-100">
                        <p className="text-sm font-semibold text-slate-800 truncate">{user.name}</p>
                        <p className="text-xs text-slate-400 truncate">{user.email}</p>
                      </div>
                      <Link
                        to="/symptom-check"
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-2 px-4 py-2.5 text-sm text-slate-700 hover:bg-blue-50 hover:text-blue-600 transition-colors"
                      >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                        Check Symptoms
                      </Link>
                      <Link
                        to="/profile"
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-2 px-4 py-2.5 text-sm text-slate-700 hover:bg-blue-50 hover:text-blue-600 transition-colors"
                      >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                          <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        </svg>
                        Profile Settings
                      </Link>
                      <Link
                        to="/analytics"
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-2 px-4 py-2.5 text-sm text-slate-700 hover:bg-blue-50 hover:text-blue-600 transition-colors"
                      >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                        </svg>
                        Health Analytics
                      </Link>
                      <Link
                        to="/about"
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-2 px-4 py-2.5 text-sm text-slate-700 hover:bg-blue-50 hover:text-blue-600 transition-colors"
                      >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        About
                      </Link>
                      <div className="border-t border-slate-100 mt-1 pt-1">
                        <button
                          onClick={() => { logout(); setProfileOpen(false); navigate("/"); }}
                          className="flex items-center gap-2 w-full px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 transition-colors"
                        >
                          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                          </svg>
                          Logout
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            ) : (
              /* ─── Not Logged In ─── */
              <>
                <Link
                  to="/login"
                  className="px-5 py-2 rounded-full text-blue-600 font-semibold hover:bg-blue-50 transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-blue-400"
                >
                  {t("auth.login")}
                </Link>
                <Link
                  to="/signup"
                  className="px-5 py-2 rounded-full bg-gradient-to-r from-blue-600 to-green-500 text-white font-semibold shadow hover:shadow-lg hover:scale-105 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-blue-400"
                >
                  {t("auth.signup")}
                </Link>
              </>
            )}
          </div>

          {/* ─── Mobile: Step Pill + Hamburger ─── */}
          <div className="md:hidden flex items-center gap-2">
            {step && (
              <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border ${stepPillBg}`}>
                <span className={`text-xs font-semibold ${stepPillText}`}>{step}/3</span>
                <div className="w-10 h-1.5 bg-blue-100 rounded-full overflow-hidden">
                  <div className={`h-full bg-gradient-to-r ${stepBarGradient} rounded-full`} style={{ width: stepBarWidth }} />
                </div>
              </div>
            )}
            <button
              className="flex flex-col gap-1.5 p-2 rounded-lg hover:bg-blue-50 transition focus:outline-none focus:ring-2 focus:ring-blue-400"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={mobileMenuOpen}
            >
              <span className={`block w-6 h-0.5 bg-slate-700 rounded transition-all duration-300 ${mobileMenuOpen ? "rotate-45 translate-y-2" : ""}`} />
              <span className={`block w-6 h-0.5 bg-slate-700 rounded transition-all duration-300 ${mobileMenuOpen ? "opacity-0" : ""}`} />
              <span className={`block w-6 h-0.5 bg-slate-700 rounded transition-all duration-300 ${mobileMenuOpen ? "-rotate-45 -translate-y-2" : ""}`} />
            </button>
          </div>
        </div>
      </nav>

      {/* ─── Mobile Dropdown ─── */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-white/95 backdrop-blur-lg border-t border-blue-100 shadow-lg animate-slideUp">
          <ul className="flex flex-col items-center gap-4 py-6">
            {NAV_LINKS.map((link) => (
              <li key={link.key}>
                <Link to={link.to} onClick={closeMobile} className="text-lg font-medium text-slate-700 hover:text-blue-600 transition-colors">
                  {t(link.key)}
                </Link>
              </li>
            ))}

            <li className="pt-2">
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="text-sm bg-white border border-blue-100 rounded-full px-3 py-1.5 text-slate-600 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
                aria-label="Select language"
              >
                <option value="en">English</option>
                <option value="hi">Hindi</option>
                <option value="te">Telugu</option>
              </select>
            </li>

            {user ? (
              <>
                <li className="flex items-center gap-2 pt-2 text-sm text-slate-500">
                  <div className="w-7 h-7 rounded-full bg-gradient-to-br from-blue-500 to-green-400 flex items-center justify-center text-white text-xs font-bold">
                    {user.name ? user.name.charAt(0).toUpperCase() : "U"}
                  </div>
                  <span className="font-medium text-slate-700">{user.name}</span>
                </li>
                <li>
                  <button
                    onClick={() => { logout(); closeMobile(); navigate("/"); }}
                    className="px-5 py-2 rounded-full text-red-600 font-semibold hover:bg-red-50 transition-colors"
                  >
                    Logout
                  </button>
                </li>
              </>
            ) : (
              <li className="flex gap-3 pt-2">
                <Link to="/login" onClick={closeMobile} className="px-5 py-2 rounded-full text-blue-600 font-semibold hover:bg-blue-50 transition-colors">
                  {t("auth.login")}
                </Link>
                <Link to="/signup" onClick={closeMobile} className="px-5 py-2 rounded-full bg-gradient-to-r from-blue-600 to-green-500 text-white font-semibold shadow">
                  {t("auth.signup")}
                </Link>
              </li>
            )}
          </ul>
        </div>
      )}
    </header>
  );
}
