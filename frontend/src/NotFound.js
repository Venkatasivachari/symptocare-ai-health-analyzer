import React from "react";
import { Link } from "react-router-dom";
import Header from "./Header";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-green-50 font-sans flex flex-col">
      <Header />
      <main className="flex-1 flex flex-col items-center justify-center px-6 pt-24 pb-16 text-center">
        <span className="text-8xl mb-6 animate-float" aria-hidden="true">🔍</span>
        <h1 className="text-6xl font-extrabold text-slate-800 mb-3">404</h1>
        <p className="text-xl text-slate-500 mb-8 max-w-md">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="flex gap-4">
          <Link
            to="/"
            className="px-8 py-3 rounded-full bg-gradient-to-r from-blue-600 to-green-500 text-white font-semibold shadow-lg hover:shadow-xl hover:scale-105 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-blue-400"
          >
            Go Home
          </Link>
          <Link
            to="/symptom-check"
            className="px-8 py-3 rounded-full bg-white text-blue-600 font-semibold shadow-lg border border-blue-200 hover:scale-105 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-blue-400"
          >
            Check Symptoms
          </Link>
        </div>
      </main>
    </div>
  );
}
