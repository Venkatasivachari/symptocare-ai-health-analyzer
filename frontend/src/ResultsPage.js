import React, { useState, useEffect, useMemo } from "react";
import { useLocation, useNavigate, Link } from "react-router-dom";
import Header from "./Header";
import { symptomAPI, medicationAPI, reportAPI } from "./api";
import { useLanguage } from "./LanguageContext";
import { jsPDF } from "jspdf";

// const API_BASE = process.env.REACT_APP_API_URL || "http://localhost:8000";

/* ─────────────────────────────────────────────
   Results / Medical Guidance Page — Step 3 of 3
   Risk-adaptive colors, glassmorphism, trust UX
   ───────────────────────────────────────────── */

// ─── Risk Configuration ───
const RISK_CONFIG = {
  low: {
    label: "Low Risk",
    emoji: "🟢",
    badge: "bg-green-100 text-green-800 border-green-300",
    glow: "shadow-green-300/50",
    border: "border-green-300",
    gradient: "from-green-50 via-white to-emerald-50",
    bgBlob1: "bg-green-200/30",
    bgBlob2: "bg-emerald-200/25",
    particle: "bg-green-300/20",
    ring: "text-green-500",
    iconBg: "bg-green-100",
    meterAngle: 30,
    meterColor: "#10B981",
    insight:
      "Your symptoms suggest a mild condition that is likely manageable at home. Monitor your symptoms and take standard self-care measures.",
    action: "Self-care & monitoring",
    actionIcon: "🏠",
    actionDesc: "Rest, stay hydrated, and track any changes over the next 48 hours.",
    timeline: "Monitor for 2–3 days",
  },
  medium: {
    label: "Medium Risk",
    emoji: "🟡",
    badge: "bg-amber-100 text-amber-800 border-amber-300",
    glow: "shadow-amber-300/50",
    border: "border-amber-300",
    gradient: "from-amber-50 via-white to-yellow-50",
    bgBlob1: "bg-amber-200/30",
    bgBlob2: "bg-yellow-200/25",
    particle: "bg-amber-300/20",
    ring: "text-amber-500",
    iconBg: "bg-amber-100",
    meterAngle: 90,
    meterColor: "#F59E0B",
    insight:
      "Your symptoms suggest a condition that may require medical attention. While it does not appear to be an immediate emergency, consulting a healthcare professional is recommended.",
    action: "Consult a general physician",
    actionIcon: "👨‍⚕️",
    actionDesc: "Schedule an appointment with your doctor to discuss your symptoms.",
    timeline: "Within 24–48 hours",
  },
  high: {
    label: "High Risk",
    emoji: "🔴",
    badge: "bg-red-100 text-red-800 border-red-300",
    glow: "shadow-red-300/50",
    border: "border-red-300",
    gradient: "from-red-50 via-white to-rose-50",
    bgBlob1: "bg-red-200/25",
    bgBlob2: "bg-rose-200/20",
    particle: "bg-red-300/15",
    ring: "text-red-500",
    iconBg: "bg-red-100",
    meterAngle: 150,
    meterColor: "#EF4444",
    insight:
      "Your symptoms indicate a potentially serious condition that requires prompt medical evaluation. Please seek professional medical attention as soon as possible.",
    action: "Seek immediate medical attention",
    actionIcon: "🚑",
    actionDesc: "Visit an urgent care center or emergency room without delay.",
    timeline: "As soon as possible",
  },
};

// ─── Risk Determination Logic ───
function determineRisk(data) {
  if (!data) return "low";
  const { severity, symptoms, duration } = data;
  let score = 0;

  // Severity
  if (severity === "severe") score += 3;
  else if (severity === "moderate") score += 2;
  else score += 1;

  // High-alert symptoms
  const critical = ["Chest Pain", "Shortness of Breath"];
  if (symptoms.some((s) => critical.includes(s))) score += 2;

  // Symptom count
  if (symptoms.length >= 5) score += 2;
  else if (symptoms.length >= 3) score += 1;

  // Duration
  if (duration === "1 week+" || duration === "1 week") score += 1;

  if (score >= 6) return "high";
  if (score >= 4) return "medium";
  return "low";
}

// ─── Precautions ───
const PRECAUTIONS = [
  { icon: "💧", text: "Stay well hydrated — drink fluids regularly" },
  { icon: "😴", text: "Rest adequately and avoid overexertion" },
  { icon: "📋", text: "Monitor symptom changes and note new ones" },
  { icon: "💊", text: "Avoid self-medication without professional advice" },
  { icon: "🌡️", text: "Track your temperature if you have a fever" },
  { icon: "📞", text: "Call emergency services if symptoms worsen suddenly" },
];

export default function ResultsPage() {
  const { t } = useLanguage();
  const location = useLocation();
  const navigate = useNavigate();
  const data = location.state;

  // Extract API results if available (from AnalysisPage navigation)
  const [apiResult, setApiResult] = useState(data?.apiResult || null);
  const [apiError, setApiError] = useState(data?.apiError || null);
  const [medCheckLoading, setMedCheckLoading] = useState(false);
  const [medCheckResult, setMedCheckResult] = useState(null);
  const [medCheckError, setMedCheckError] = useState(null);

  // ── Share Report via SMS state ──
  const [smsPhoneNumbers, setSmsPhoneNumbers] = useState([{ name: "", phone: "" }]);
  const [smsSending, setSmsSending] = useState(false);
  const [smsResult, setSmsResult] = useState(null);
  const [smsError, setSmsError] = useState(null);
  const [smsExpanded, setSmsExpanded] = useState(false);
  const [userLocation, setUserLocation] = useState(null);
  // Commented out unused route-related state
  // const [routeLoading, setRouteLoading] = useState(false);
  // const [routeError, setRouteError] = useState(null);
  // const [routeHospitals] = useState([]);
  // const [setRouteHospitals, setRouteHospitals] = useState([]);
  // const [routeLocation, setRouteLocation] = useState(null);

  // If we don't have API data yet, fetch it directly (public AI endpoint)
  useEffect(() => {
    if (apiResult || !data?.symptoms) return;

    const durationMap = {
      "Today": "Just today",
      "2\u20133 days": "Few days",
      "1 week": "About a week",
      "1 week+": "More than 2 weeks",
    };

    symptomAPI
      .analyzeAI(
        data.symptoms,
        data.severity,
        durationMap[data.duration] || data.duration,
        data.conditions || [],
        ""
      )
      .then((result) => {
        console.log("[ResultsPage] Fetched AI result:", result);
        setApiResult(result);
      })
      .catch((err) => {
        console.error("[ResultsPage] AI API call failed:", err);
        setApiError(err.message);
      });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [cardVisible, setCardVisible] = useState(false);
  const [riskRevealed, setRiskRevealed] = useState(false);
  const [insightVisible, setInsightVisible] = useState(false);
  const [actionsVisible, setActionsVisible] = useState(false);
  const [precautionsVisible, setPrecautionsVisible] = useState(false);
  const [diseasesVisible, setDiseasesVisible] = useState(false);
  const [ctaVisible, setCtaVisible] = useState(false);
  const [disclaimerVisible, setDisclaimerVisible] = useState(false);
  const [meterAngle, setMeterAngle] = useState(0);

  // Redirect if no data
  useEffect(() => {
    if (!data) navigate("/symptom-check", { replace: true });
  }, [data, navigate]);

  // Show diseases section when API data arrives
  useEffect(() => {
    if (apiResult?.possible_diseases?.length > 0 && !diseasesVisible) {
      const t = setTimeout(() => setDiseasesVisible(true), 600);
      return () => clearTimeout(t);
    }
  }, [apiResult, diseasesVisible]);

  // Update riskLevel based on API or frontend logic
  const actualRiskLevel = useMemo(() => {
    // Use real API result if available, otherwise fallback to frontend logic
    if (apiResult?.risk_level) return apiResult.risk_level;
    return determineRisk(data);
  }, [data, apiResult]);
  const risk = RISK_CONFIG[actualRiskLevel];

  // Staggered reveal animations
  useEffect(() => {
    if (!data || !risk) return;
    const timers = [
      setTimeout(() => setCardVisible(true), 200),
      setTimeout(() => setRiskRevealed(true), 800),
      setTimeout(() => setMeterAngle(risk.meterAngle), 1200),
      setTimeout(() => setInsightVisible(true), 1600),
      setTimeout(() => setActionsVisible(true), 2200),
      setTimeout(() => setPrecautionsVisible(true), 2800),
      setTimeout(() => setCtaVisible(true), 3400),
      setTimeout(() => setDisclaimerVisible(true), 4000),
    ];
    return () => timers.forEach(clearTimeout);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, risk]);

  const visuals = useMemo(() => data?.visualChecklist || [], [data]);
  const photoNames = data?.photoNames || [];
  // Commented out unused baseline variable
  // const baseline = data?.baseline || JSON.parse(localStorage.getItem("symptocare_baseline") || "{}");

  const triageConfidence = useMemo(() => {
    const severityPoints = data?.severity === "severe" ? 50 : data?.severity === "moderate" ? 30 : 15;
    const symptomPoints = Math.min((data?.symptoms?.length || 0) * 5, 25);
    const criticalSymptoms = ["Chest Pain", "Shortness of Breath"];
    const criticalPoints = (data?.symptoms || []).filter((s) => criticalSymptoms.includes(s)).length * 10;
    const durationPoints = data?.duration === "1 week+" || data?.duration === "1 week" ? 10 : 5;
    const conditionPoints = (data?.conditions || []).filter((c) => c !== "None").length * 5;
    const ageValue = Number(data?.age || 0);
    const agePoints = ageValue >= 60 ? 10 : ageValue > 0 && ageValue <= 12 ? 5 : 0;
    const visualPoints = Math.min((visuals || []).length * 3, 12);

    const score = Math.min(
      severityPoints + symptomPoints + criticalPoints + durationPoints + conditionPoints + agePoints + visualPoints,
      100
    );
    const interval = 8;
    const min = Math.max(score - interval, 0);
    const max = Math.min(score + interval, 100);

    const factors = [
      { label: "Severity", value: severityPoints },
      { label: "Symptom count", value: symptomPoints },
      { label: "Critical symptoms", value: criticalPoints },
      { label: "Duration", value: durationPoints },
      { label: "Conditions", value: conditionPoints },
      { label: "Age", value: agePoints },
      { label: "Visual cues", value: visualPoints },
    ].filter((item) => item.value > 0);

    return { score, min, max, factors };
  }, [data, visuals]);

  // Define variables early before they're used in other useMemo hooks
  const possibleDiseases = useMemo(() => {
    const diseases = apiResult?.possible_diseases || [];
    // Show only the top 1 most likely condition
    return diseases.length > 0 ? [diseases[0]] : [];
  }, [apiResult]);
  const recommendations = useMemo(() => apiResult?.recommendations || [], [apiResult]);
  const displayPrecautions = useMemo(() => {
    if (apiResult?.precautions?.length) {
      return apiResult.precautions.map((text, i) => ({
        icon: ["⚠️", "🛡️", "📋", "💊", "🌡️", "📞"][i % 6],
        text,
      }));
    }
    return PRECAUTIONS || [];
  }, [apiResult]);
  const precautions = useMemo(() => displayPrecautions.map((p) => p.text), [displayPrecautions]);

  // Health twin baseline (commented as not currently used)
  // const healthTwinBaseline = useMemo(() => {
  //   const sleepHours = Number(baseline?.sleepHours || 0);
  //   const restingHeartRate = Number(baseline?.restingHeartRate || 0);
  //   const activity = baseline?.activityLevel || "";
  //   const sleepPoints = sleepHours > 0 && sleepHours < 6 ? 10 : sleepHours >= 6 && sleepHours < 7 ? 5 : 0;
  //   const hrPoints = restingHeartRate >= 90 ? 10 : restingHeartRate >= 80 ? 5 : 0;
  //   const activityPoints = activity === "Low" ? 5 : 0;
  //   const baselineScore = Math.min(sleepPoints + hrPoints + activityPoints, 40);
  //   const delta = triageConfidence.score - baselineScore;
  //   return { baselineScore, delta, sleepHours, restingHeartRate, activity };
  // }, [baseline, triageConfidence]);

  const clinicianNote = useMemo(() => {
    const subjective = [
      `Symptoms: ${(data?.symptoms || []).join(", ") || "N/A"}.`,
      data?.severity ? `Severity: ${data.severity}.` : "",
      data?.duration ? `Duration: ${data.duration}.` : "",
      data?.additionalNotes ? `Notes: ${data.additionalNotes}.` : "",
      visuals.length ? `Visuals: ${visuals.join(", ")}.` : "",
    ]
      .filter(Boolean)
      .join(" ");

    const objective = [
      `Risk score: ${apiResult?.risk_score ?? "N/A"}.`,
      `Triage confidence: ${triageConfidence.score} (${triageConfidence.min}-${triageConfidence.max}).`,
      possibleDiseases.length
        ? `Top matches: ${possibleDiseases.slice(0, 3).map((d) => d.name).join(", ")}.`
        : "",
    ]
      .filter(Boolean)
      .join(" ");

    const assessment = [
      `Risk level: ${risk.label}.`,
      possibleDiseases[0]?.name ? `Most likely: ${possibleDiseases[0].name}.` : "",
    ]
      .filter(Boolean)
      .join(" ");

    const plan = [
      risk.actionDesc,
      recommendations.slice(0, 3).join(" "),
      precautions.slice(0, 2).join(" "),
    ]
      .filter(Boolean)
      .join(" ");

    return { subjective, objective, assessment, plan };
  }, [data, visuals, apiResult, possibleDiseases, risk, recommendations, precautions, triageConfidence]);

  // Care route (commented as not currently used)
  // const careRoute = useMemo(() => {
  //   const base = {
  //     title: actualRiskLevel === "high" ? "Emergency care" : actualRiskLevel === "medium" ? "Urgent care" : "Tele-consult",
  //     action: actualRiskLevel === "high"
  //       ? "Go to the nearest emergency room or call local emergency services."
  //       : actualRiskLevel === "medium"
  //       ? "Visit an urgent care center within 24 hours."
  //       : "Consider a tele-consult and monitor symptoms.",
  //     cost: actualRiskLevel === "high"
  //       ? "Estimated cost: High"
  //       : actualRiskLevel === "medium"
  //       ? "Estimated cost: Medium"
  //       : "Estimated cost: Low",
  //   };
  //   const nearest = routeHospitals[0];
  //   if (!nearest || !nearest.distance_km) {
  //     return { ...base, eta: "ETA unavailable" };
  //   }
  //   const etaMinutes = Math.max(Math.round((nearest.distance_km / 30) * 60), 10);
  //   return { ...base, eta: `ETA ~${etaMinutes} min`, nearest };
  // }, [actualRiskLevel, routeHospitals]);

  // Care route (commented as not currently used - using actualRiskLevel instead of riskLevel)
  // const careRoute = useMemo(() => {
  //   const base = {
  //     title: actualRiskLevel === "high" ? "Emergency care" : actualRiskLevel === "medium" ? "Urgent care" : "Tele-consult",
  //     action: actualRiskLevel === "high"
  //       ? "Go to the nearest emergency room or call local emergency services."
  //       : actualRiskLevel === "medium"
  //       ? "Visit an urgent care center within 24 hours."
  //       : "Consider a tele-consult and monitor symptoms.",
  //     cost: actualRiskLevel === "high"
  //       ? "Estimated cost: High"
  //       : actualRiskLevel === "medium"
  //       ? "Estimated cost: Medium"
  //       : "Estimated cost: Low",
  //   };
  //   const nearest = routeHospitals[0];
  //   if (!nearest || !nearest.distance_km) {
  //     return { ...base, eta: "ETA unavailable" };
  //   }
  //   const etaMinutes = Math.max(Math.round((nearest.distance_km / 30) * 60), 10);
  //   return { ...base, eta: `ETA ~${etaMinutes} min`, nearest };
  // }, [actualRiskLevel, routeHospitals]);

  // const careRoute = useMemo(() => {
  //   const base = {
  //     title: actualRiskLevel === "high" ? "Emergency care" : actualRiskLevel === "medium" ? "Urgent care" : "Tele-consult",
  //     action:
  //       actualRiskLevel === "high"
  //         ? "Go to the nearest emergency room or call local emergency services."
  //         : actualRiskLevel === "medium"
  //         ? "Visit an urgent care center within 24 hours."
  //         : "Consider a tele-consult and monitor symptoms.",
  //     cost:
  //       actualRiskLevel === "high"
  //         ? "Estimated cost: High"
  //         : actualRiskLevel === "medium"
  //         ? "Estimated cost: Medium"
  //         : "Estimated cost: Low",
  //   };

  //   const nearest = routeHospitals[0];
  //   if (!nearest || !nearest.distance_km) {
  //     return { ...base, eta: "ETA unavailable" };
  //   }
  //   const etaMinutes = Math.max(Math.round((nearest.distance_km / 30) * 60), 10);
  //   return { ...base, eta: `ETA ~${etaMinutes} min`, nearest };
  // }, [actualRiskLevel, routeHospitals]);

  const triageSummary = useMemo(() => {
    const symptomsText = data?.symptoms?.length ? data.symptoms.join(", ") : "not provided";
    const conditionsText = data?.conditions?.length ? data.conditions.join(", ") : "none";
    const severityText = data?.severity ? `Severity: ${data.severity}.` : "";
    const durationText = data?.duration ? `Duration: ${data.duration}.` : "";
    const topCondition = apiResult?.possible_diseases?.[0]?.name;
    const topConditionText = topCondition ? `Top match: ${topCondition}.` : "";
    const riskText = risk?.label ? `Risk level: ${risk.label}.` : "";

    return `Emergency alert from SymptoCare. ${riskText} Symptoms: ${symptomsText}. ${severityText} ${durationText} Pre-existing conditions: ${conditionsText}. ${topConditionText}`
      .replace(/\s+/g, " ")
      .trim();
  }, [data, apiResult, risk]);

  // Dynamic diagnosis summary
  const diagnosisSummary = apiResult?.diagnosis_summary || (risk ? risk.insight : "");

  // When to see doctor
  const whenToSeeDoctor = apiResult?.when_to_see_doctor || [];

  const medicineNames = useMemo(() => {
    const names = new Set();
    possibleDiseases.forEach((disease) => {
      (disease.medicines || []).forEach((med) => {
        if (med?.name) names.add(med.name);
      });
    });
    return Array.from(names);
  }, [possibleDiseases]);

  const runMedicationSafety = async () => {
    if (!medicineNames.length) return;
    setMedCheckLoading(true);
    setMedCheckError(null);
    try {
      const result = await medicationAPI.checkSafety(medicineNames, data?.conditions || []);
      setMedCheckResult(result);
    } catch (err) {
      setMedCheckError(err.message || "Failed to run medication safety check");
    } finally {
      setMedCheckLoading(false);
    }
  };

  // ── Get user location for hospital/pharmacy lookup ──
  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => setUserLocation({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
        () => setUserLocation(null),
        { timeout: 10000 }
      );
    }
  }, []);

  // ── SMS phone number helpers ──
  const addPhoneRow = () => {
    if (smsPhoneNumbers.length < 10) {
      setSmsPhoneNumbers([...smsPhoneNumbers, { name: "", phone: "" }]);
    }
  };

  const removePhoneRow = (idx) => {
    setSmsPhoneNumbers(smsPhoneNumbers.filter((_, i) => i !== idx));
  };

  const updatePhoneRow = (idx, field, value) => {
    const updated = [...smsPhoneNumbers];
    updated[idx] = { ...updated[idx], [field]: value };
    setSmsPhoneNumbers(updated);
  };

  const sendReportSMS = async () => {
    const validNumbers = smsPhoneNumbers.filter((p) => p.phone.trim().length >= 5);
    if (!validNumbers.length) {
      setSmsError("Please enter at least one valid phone number.");
      return;
    }
    setSmsSending(true);
    setSmsError(null);
    setSmsResult(null);

    const reportData = {
      symptoms: data?.symptoms || [],
      severity: data?.severity || "",
      duration: data?.duration || "",
      risk_level: apiResult?.risk_level || actualRiskLevel,
      risk_score: apiResult?.risk_score || null,
      diagnosis_summary: apiResult?.diagnosis_summary || diagnosisSummary,
      possible_diseases: (apiResult?.possible_diseases || []).slice(0, 1).map((d) => ({
        name: d.name,
        confidence: d.confidence,
        category: d.category,
      })),
      recommendations: (apiResult?.recommendations || []).slice(0, 3),
      when_to_see_doctor: (apiResult?.when_to_see_doctor || []).slice(0, 2),
    };

    try {
      const result = await reportAPI.sendReportSMS(validNumbers, reportData, userLocation);
      setSmsResult(result);
    } catch (err) {
      setSmsError(err.message || "Failed to send report SMS. Please try again.");
    } finally {
      setSmsSending(false);
    }
  };

  const downloadPdfReport = () => {
    const doc = new jsPDF();
    const user = JSON.parse(localStorage.getItem("symptocare_user") || "{}");
    const reportDate = new Date().toLocaleString();

    doc.setFontSize(16);
    doc.text("SymptoCare Doctor Report", 14, 18);
    doc.setFontSize(10);
    doc.text(`Generated: ${reportDate}`, 14, 26);
    if (user?.name) doc.text(`Patient: ${user.name}`, 14, 32);
    if (user?.email) doc.text(`Email: ${user.email}`, 14, 38);

    doc.setFontSize(12);
    doc.text("Summary", 14, 48);
    doc.setFontSize(10);
    doc.text(`Risk: ${risk.label} (${apiResult?.risk_score || "N/A"})`, 14, 55);
    doc.text(`Severity: ${data?.severity || "N/A"}`, 14, 61);
    doc.text(`Duration: ${data?.duration || "N/A"}`, 14, 67);
    doc.text(`Symptoms: ${(data?.symptoms || []).join(", ")}`, 14, 73, { maxWidth: 180 });

    doc.setFontSize(12);
    doc.text("Diagnosis Summary", 14, 86);
    doc.setFontSize(10);
    doc.text(diagnosisSummary || "N/A", 14, 93, { maxWidth: 180 });

    doc.setFontSize(12);
    doc.text("Clinical Triage Confidence", 14, 108);
    doc.setFontSize(10);
    doc.text(
      `Score: ${triageConfidence.score} (range ${triageConfidence.min}-${triageConfidence.max})`,
      14,
      115,
      { maxWidth: 180 }
    );

    doc.setFontSize(12);
    doc.text("Clinician Note (SOAP)", 14, 128);
    doc.setFontSize(10);
    doc.text(`S: ${clinicianNote.subjective || "N/A"}`, 14, 135, { maxWidth: 180 });
    doc.text(`O: ${clinicianNote.objective || "N/A"}`, 14, 145, { maxWidth: 180 });
    doc.text(`A: ${clinicianNote.assessment || "N/A"}`, 14, 155, { maxWidth: 180 });
    doc.text(`P: ${clinicianNote.plan || "N/A"}`, 14, 165, { maxWidth: 180 });

    if (possibleDiseases.length > 0) {
      doc.setFontSize(12);
      doc.text("Most Likely Condition", 14, 182);
      doc.setFontSize(10);
      const lines = possibleDiseases
        .slice(0, 1)
        .map((d) => `${d.name} (${d.confidence}%)`)
        .join("; ");
      doc.text(lines, 14, 189, { maxWidth: 180 });
    }

    doc.save("symptocare-doctor-report.pdf");
  };

  if (!data) return null;

  return (
    <div className={`min-h-screen bg-gradient-to-br ${risk.gradient} font-sans flex flex-col relative overflow-hidden`}>

      {/* ═══════ 1. ANIMATED BACKGROUND ═══════ */}
      <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden" aria-hidden="true">
        {/* Floating particles */}
        {Array.from({ length: 10 }).map((_, i) => (
          <div
            key={i}
            className={`absolute rounded-full ${risk.particle} blur-sm animate-particle`}
            style={{
              width: `${3 + (i % 4) * 2}px`,
              height: `${3 + (i % 4) * 2}px`,
              left: `${5 + (i * 9) % 90}%`,
              bottom: `-8px`,
              animationDuration: `${10 + (i % 5) * 3}s`,
              animationDelay: `${i * 0.8}s`,
            }}
          />
        ))}
        {/* Floating medical icons */}
        {["💊", "❤️", "🩺", "🧬"].map((icon, i) => (
          <span
            key={icon}
            className="absolute text-4xl opacity-[0.06] animate-float"
            style={{
              left: `${10 + i * 22}%`,
              top: `${15 + (i % 3) * 25}%`,
              animationDelay: `${i * 1.5}s`,
            }}
          >
            {icon}
          </span>
        ))}
        <div className={`absolute -top-32 -left-32 w-[450px] h-[450px] ${risk.bgBlob1} rounded-full blur-3xl animate-float`} />
        <div className={`absolute top-1/2 -right-24 w-80 h-80 ${risk.bgBlob2} rounded-full blur-3xl animate-float`} style={{ animationDelay: "3s" }} />
      </div>

      {/* ═══════ HEADER ═══════ */}
      <Header step={3} />

      {/* ═══════ MAIN CONTENT ═══════ */}
      <main className="relative z-10 flex-1 flex flex-col items-center pt-24 pb-16 px-4 sm:px-6">

        {/* ─── Step Indicator ─── */}
        <div className="flex items-center gap-0 mb-10 mt-4 animate-fadeIn">
          {[
            { label: "Enter Symptoms", step: 1 },
            { label: "Analysis", step: 2 },
            { label: "Results", step: 3 },
          ].map((s, idx) => (
            <React.Fragment key={s.step}>
              {idx > 0 && (
                <div className="w-10 sm:w-16 h-0.5 relative mx-1">
                  <div className="absolute inset-0 h-full rounded-full bg-gradient-to-r from-green-400 to-green-500" style={{ width: "100%" }} />
                </div>
              )}
              <div className="flex flex-col items-center">
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold border-2 transition-all duration-500 ${
                    s.step < 3
                      ? "bg-green-500 text-white border-green-500 shadow-md"
                      : "bg-green-500 text-white border-green-500 shadow-lg shadow-green-300/50 animate-pulse-slow"
                  }`}
                >
                  {s.step < 3 ? (
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  ) : (
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  )}
                </div>
                <span className="text-xs mt-1.5 font-medium text-green-700">{s.label}</span>
              </div>
            </React.Fragment>
          ))}
        </div>

        {/* ═══════ 2. RESULT SUMMARY CARD ═══════ */}
        <div
          className={`w-full max-w-2xl transition-all duration-700 ${
            cardVisible ? "opacity-100 scale-100 translate-y-0" : "opacity-0 scale-95 translate-y-8"
          }`}
        >
          <div className={`relative bg-white/60 backdrop-blur-2xl rounded-2xl border-2 ${risk.border} ${risk.glow} shadow-2xl p-8 sm:p-10 overflow-hidden`}>
            {/* Animated glow border */}
            <div className={`absolute inset-0 rounded-2xl border-2 ${risk.border} opacity-30 animate-pulse-slow pointer-events-none`} />

            <div className="text-center mb-2">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-800 mb-1">Your Symptom Analysis Result</h1>
              <p className="text-slate-500 text-sm">Based on the information you provided</p>
            </div>

            {/* ═══════ 3. RISK LEVEL — CIRCULAR METER ═══════ */}
            <div className={`flex flex-col items-center my-8 transition-all duration-700 ${riskRevealed ? "opacity-100 scale-100" : "opacity-0 scale-75"}`}>
              {/* Semi-circular meter */}
              <div className="relative w-48 h-28 mb-4">
                <svg viewBox="0 0 200 110" className="w-full h-full">
                  {/* Background arc */}
                  <path
                    d="M 20 100 A 80 80 0 0 1 180 100"
                    fill="none"
                    stroke="#E2E8F0"
                    strokeWidth="12"
                    strokeLinecap="round"
                  />
                  {/* Color zones */}
                  <path d="M 20 100 A 80 80 0 0 1 73 30" fill="none" stroke="#10B981" strokeWidth="12" strokeLinecap="round" opacity="0.25" />
                  <path d="M 73 30 A 80 80 0 0 1 127 30" fill="none" stroke="#F59E0B" strokeWidth="12" strokeLinecap="round" opacity="0.25" />
                  <path d="M 127 30 A 80 80 0 0 1 180 100" fill="none" stroke="#EF4444" strokeWidth="12" strokeLinecap="round" opacity="0.25" />
                  {/* Needle */}
                  <line
                    x1="100"
                    y1="100"
                    x2={100 + 65 * Math.cos(Math.PI - (meterAngle * Math.PI) / 180)}
                    y2={100 - 65 * Math.sin(Math.PI - (meterAngle * Math.PI) / 180)}
                    stroke={risk.meterColor}
                    strokeWidth="3"
                    strokeLinecap="round"
                    style={{ transition: "all 1.2s cubic-bezier(0.34, 1.56, 0.64, 1)", filter: `drop-shadow(0 0 4px ${risk.meterColor}80)` }}
                  />
                  {/* Needle pivot */}
                  <circle cx="100" cy="100" r="6" fill={risk.meterColor} style={{ filter: `drop-shadow(0 0 6px ${risk.meterColor}60)` }} />
                </svg>
              </div>

              {/* Risk Badge */}
              <div className={`inline-flex items-center gap-2 px-6 py-3 rounded-full border-2 text-lg font-bold ${risk.badge} ${risk.glow} shadow-lg transition-all duration-500 ${riskRevealed ? "animate-riskPulse" : ""}`}>
                <span className="text-2xl">{risk.emoji}</span>
                {risk.label}
              </div>
            </div>

            {/* ─── Symptoms Analyzed ─── */}
            <div className="flex flex-wrap justify-center gap-2 mb-6">
              {data.symptoms.map((s) => (
                <span key={s} className="px-3 py-1 rounded-full bg-slate-100 text-slate-600 text-xs font-medium border border-slate-200">
                  {s}
                </span>
              ))}
              {data.severity && (
                <span className="px-3 py-1 rounded-full bg-blue-50 text-blue-600 text-xs font-medium border border-blue-200">
                  Severity: {data.severity}
                </span>
              )}
              {data.duration && (
                <span className="px-3 py-1 rounded-full bg-blue-50 text-blue-600 text-xs font-medium border border-blue-200">
                  Duration: {data.duration}
                </span>
              )}
              {visuals.length > 0 && (
                <span className="px-3 py-1 rounded-full bg-amber-50 text-amber-700 text-xs font-medium border border-amber-200">
                  Visuals: {visuals.join(", ")}
                </span>
              )}
              {photoNames.length > 0 && (
                <span className="px-3 py-1 rounded-full bg-slate-50 text-slate-600 text-xs font-medium border border-slate-200">
                  Photos: {photoNames.length}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* ═══════ 4. HEALTH INSIGHT ═══════ */}
        <div
          className={`w-full max-w-2xl mt-8 transition-all duration-700 ${
            insightVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"
          }`}
        >
          <div className={`bg-white/60 backdrop-blur-xl rounded-2xl border border-white/50 shadow-lg p-6 sm:p-8 border-l-4 ${risk.border}`}>
            <h2 className="text-lg font-bold text-slate-800 mb-3 flex items-center gap-2">
              <span className="text-xl" aria-hidden="true">💡</span>
              What this means
            </h2>
            <p className="text-slate-600 leading-relaxed">{diagnosisSummary}</p>
          </div>
        </div>

        {/* ═══════ 5. RECOMMENDED ACTION CARD ═══════ */}
        <div
          className={`w-full max-w-2xl mt-6 transition-all duration-700 ${
            actionsVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"
          }`}
        >
          <h2 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
            <span className="text-xl" aria-hidden="true">🎯</span>
            Recommended Action
          </h2>
          <div
            className={`relative bg-white/70 backdrop-blur-xl rounded-2xl border-2 ${risk.border} ${risk.glow} shadow-xl p-6 sm:p-8 transition-all duration-300 hover:shadow-2xl hover:-translate-y-0.5 group`}
          >
            <div className="flex items-start gap-5">
              <div className={`flex-shrink-0 w-14 h-14 rounded-2xl ${risk.iconBg} flex items-center justify-center text-3xl group-hover:scale-110 transition-transform duration-300`}>
                {risk.actionIcon}
              </div>
              <div className="flex-1">
                <h3 className="text-xl font-bold text-slate-800 mb-1">{risk.action}</h3>
                <p className="text-slate-600 mb-3">{risk.actionDesc}</p>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-xs font-semibold text-slate-600">
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  {risk.timeline}
                </div>
              </div>
            </div>
            {/* Subtle pulse overlay */}
            <div className={`absolute inset-0 rounded-2xl border-2 ${risk.border} opacity-20 animate-pulse-slow pointer-events-none`} />
          </div>
        </div>

        {/* ═══════ 6. PRECAUTIONS & NEXT STEPS ═══════ */}
        <div
          className={`w-full max-w-2xl mt-8 transition-all duration-700 ${
            precautionsVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"
          }`}
        >
          <h2 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
            <span className="text-xl" aria-hidden="true">📋</span>
            Precautions & Next Steps
          </h2>
          <div className="bg-white/60 backdrop-blur-xl rounded-2xl border border-white/50 shadow-lg p-6 sm:p-8">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {displayPrecautions.map((p, idx) => (
                <div
                  key={p.text}
                  className="flex items-start gap-3 p-3 rounded-xl hover:bg-white/80 transition-all duration-300 group cursor-default"
                  style={{ animationDelay: `${idx * 0.15}s` }}
                >
                  <span className="text-xl group-hover:scale-110 transition-transform duration-300" aria-hidden="true">
                    {p.icon}
                  </span>
                  <span className="text-sm text-slate-600 leading-relaxed">{p.text}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ═══════ 6B. RECOMMENDATIONS (from API) ═══════ */}
        {recommendations.length > 0 && (
          <div
            className={`w-full max-w-2xl mt-6 transition-all duration-700 ${
              precautionsVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"
            }`}
          >
            <h2 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
              <span className="text-xl" aria-hidden="true">✨</span>
              Personalized Recommendations
            </h2>
            <div className="bg-white/60 backdrop-blur-xl rounded-2xl border border-white/50 shadow-lg p-6 sm:p-8">
              <ul className="space-y-3">
                {recommendations.map((rec, idx) => (
                  <li key={idx} className="flex items-start gap-3 text-sm text-slate-600">
                    <span className="flex-shrink-0 w-6 h-6 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-xs font-bold mt-0.5">
                      {idx + 1}
                    </span>
                    <span className="leading-relaxed">{rec}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* ═══════ 6C. WHEN TO SEE A DOCTOR (from API) ═══════ */}
        {whenToSeeDoctor.length > 0 && (
          <div
            className={`w-full max-w-2xl mt-6 transition-all duration-700 ${
              precautionsVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"
            }`}
          >
            <h2 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
              <span className="text-xl" aria-hidden="true">🏥</span>
              When to See a Doctor
            </h2>
            <div className={`bg-white/60 backdrop-blur-xl rounded-2xl border-2 ${risk.border} shadow-lg p-6 sm:p-8`}>
              <ul className="space-y-3">
                {whenToSeeDoctor.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-3 text-sm text-slate-700">
                    <svg className={`w-5 h-5 flex-shrink-0 mt-0.5 ${risk.ring}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <span className="leading-relaxed">{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* ═══════ API Error Banner ═══════ */}
        {apiError && (
          <div
            className={`w-full max-w-2xl mt-6 transition-all duration-700 ${
              diseasesVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"
            }`}
          >
            <div className="bg-red-50/80 backdrop-blur-xl rounded-2xl border border-red-200 p-4 flex items-start gap-3">
              <span className="text-red-500 text-lg flex-shrink-0">⚠️</span>
              <div>
                <p className="text-sm font-semibold text-red-700">Analysis service temporarily unavailable</p>
                <p className="text-xs text-red-500 mt-1">
                  {apiError.includes("401") || apiError.includes("Unauthorized")
                    ? "Your session has expired. Please log out and log back in for full results."
                    : "Could not connect to the analysis engine. Showing basic results only."}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* ═══════ 6D. POSSIBLE CONDITIONS (from API) ═══════ */}
        {possibleDiseases.length > 0 && (
          <div
            className={`w-full max-w-2xl mt-8 transition-all duration-700 ${
              diseasesVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"
            }`}
          >
            <h2 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
              <span className="text-xl" aria-hidden="true">🎯</span>
              Most Likely Condition
            </h2>
            <div className="space-y-4">
              {possibleDiseases.map((disease, idx) => {
                const confidenceColor =
                  disease.confidence >= 70
                    ? "text-red-600 bg-red-50 border-red-200"
                    : disease.confidence >= 45
                    ? "text-amber-600 bg-amber-50 border-amber-200"
                    : "text-green-600 bg-green-50 border-green-200";
                const barColor =
                  disease.confidence >= 70
                    ? "bg-red-400"
                    : disease.confidence >= 45
                    ? "bg-amber-400"
                    : "bg-green-400";
                const urgencyBadge = {
                  high: "bg-red-100 text-red-700 border-red-200",
                  moderate: "bg-amber-100 text-amber-700 border-amber-200",
                  low: "bg-green-100 text-green-700 border-green-200",
                };
                const categoryIcons = {
                  Respiratory: "🫁", Cardiovascular: "❤️", Neurological: "🧠",
                  Gastrointestinal: "🫄", Musculoskeletal: "🦴", Infectious: "🦠",
                  Dermatological: "🩹", Endocrine: "⚗️", Hematological: "🩸",
                  Psychological: "🧘", General: "💊", Environmental: "🌡️",
                };

                return (
                  <div
                    key={disease.name}
                    className="bg-white/70 backdrop-blur-xl rounded-2xl border border-white/50 shadow-lg p-5 sm:p-6 hover:shadow-xl transition-all duration-300 hover:-translate-y-0.5"
                    style={{ animationDelay: `${idx * 0.15}s` }}
                  >
                    {/* Header row */}
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        <span className="text-2xl flex-shrink-0" aria-hidden="true">
                          {categoryIcons[disease.category] || "🏥"}
                        </span>
                        <div className="min-w-0">
                          <h3 className="text-base font-bold text-slate-800 truncate">{disease.name}</h3>
                          <span className="text-xs text-slate-500 font-medium">{disease.category}</span>
                        </div>
                      </div>
                      {/* Confidence badge */}
                      <div className={`flex-shrink-0 px-3 py-1.5 rounded-xl border font-bold text-sm ${confidenceColor}`}>
                        {disease.confidence}%
                      </div>
                    </div>

                    {/* Confidence bar */}
                    <div className="w-full h-2 rounded-full bg-slate-100 mb-3 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${barColor} transition-all duration-1000 ease-out`}
                        style={{ width: diseasesVisible ? `${disease.confidence}%` : "0%" }}
                      />
                    </div>

                    {/* Description */}
                    <p className="text-sm text-slate-600 leading-relaxed mb-3">{disease.description}</p>

                    {/* Matched symptoms */}
                    <div className="flex flex-wrap gap-1.5 mb-3">
                      {disease.matched_symptoms.map((s) => (
                        <span key={s} className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 text-xs font-medium border border-blue-200">
                          ✓ {s}
                        </span>
                      ))}
                      {disease.unmatched_symptoms.map((s) => (
                        <span key={s} className="px-2 py-0.5 rounded-full bg-slate-50 text-slate-400 text-xs font-medium border border-slate-200 line-through">
                          {s}
                        </span>
                      ))}
                    </div>

                    {/* Footer: specialist + urgency */}
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                      <div className="flex items-center gap-1.5 text-xs text-slate-500">
                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                        </svg>
                        <span className="font-medium">{disease.specialist}</span>
                      </div>
                      <span className={`px-2 py-0.5 rounded-full text-xs font-semibold border ${urgencyBadge[disease.urgency] || urgencyBadge.low}`}>
                        {disease.urgency === "high" ? "⚡ Urgent" : disease.urgency === "moderate" ? "⏱️ Moderate" : "🟢 Low"}
                      </span>
                    </div>

                    {/* ═══════ MEDICINES SECTION ═══════ */}
                    {disease.medicines && disease.medicines.length > 0 && (
                      <div className="mt-4 pt-4 border-t border-slate-200">
                        <h4 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2">
                          <span className="text-base">💊</span>
                          Recommended Medicines
                        </h4>
                        
                        <div className="space-y-3">
                          {disease.medicines.map((med, medIdx) => (
                            <div 
                              key={medIdx} 
                              className={`p-3 rounded-lg border ${
                                med.type === 'Prescription' 
                                  ? 'bg-purple-50 border-purple-200' 
                                  : med.type === 'OTC' 
                                  ? 'bg-green-50 border-green-200' 
                                  : 'bg-blue-50 border-blue-200'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2 mb-1">
                                <span className="font-semibold text-sm text-slate-800">{med.name}</span>
                                <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                                  med.type === 'Prescription' 
                                    ? 'bg-purple-200 text-purple-800' 
                                    : med.type === 'OTC' 
                                    ? 'bg-green-200 text-green-800' 
                                    : 'bg-blue-200 text-blue-800'
                                }`}>
                                  {med.type}
                                </span>
                              </div>
                              <p className="text-xs text-slate-600 mb-1">
                                <span className="font-medium">Dosage:</span> {med.dosage}
                              </p>
                              <p className="text-xs text-slate-600">
                                <span className="font-medium">Purpose:</span> {med.purpose}
                              </p>
                            </div>
                          ))}
                        </div>

                        {/* Home Remedies */}
                        {disease.home_remedies && disease.home_remedies.length > 0 && (
                          <div className="mt-3 p-3 bg-amber-50 border border-amber-200 rounded-lg">
                            <h5 className="text-xs font-bold text-amber-800 mb-2 flex items-center gap-1">
                              <span>🏡</span> Home Remedies
                            </h5>
                            <ul className="space-y-1">
                              {disease.home_remedies.map((remedy, rIdx) => (
                                <li key={rIdx} className="text-xs text-amber-700 flex items-start gap-1">
                                  <span className="mt-0.5">•</span>
                                  <span>{remedy}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {/* Medicine Precautions */}
                        {disease.medicine_precautions && (
                          <div className="mt-2 p-2 bg-red-50 border border-red-200 rounded-lg">
                            <p className="text-xs text-red-700">
                              <span className="font-bold">⚠️ Important:</span> {disease.medicine_precautions}
                            </p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Disclaimer for diseases */}
            <p className="text-xs text-slate-400 mt-3 text-center italic">
              This is the most likely condition based on your symptoms and does not constitute a clinical diagnosis. Please consult a healthcare professional.
            </p>
          </div>
        )}

        {/* ═══════ 6E. MEDICATION SAFETY + REPORT EXPORT ═══════ */}
        <div
          className={`w-full max-w-2xl mt-8 transition-all duration-700 ${
            diseasesVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"
          }`}
        >
          <div className="bg-white/70 backdrop-blur-xl rounded-2xl border border-white/60 shadow-lg p-6 sm:p-8">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                  <span className="text-xl" aria-hidden="true">💊</span>
                  {t("meds.title")}
                </h2>
                <p className="text-sm text-slate-500 mt-1">Checks for contraindications based on your conditions.</p>
              </div>
              <button
                type="button"
                onClick={runMedicationSafety}
                disabled={medCheckLoading || medicineNames.length === 0}
                className="px-5 py-2.5 rounded-full bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-colors disabled:opacity-60"
              >
                {medCheckLoading ? "Checking..." : t("meds.check")}
              </button>
            </div>

            {medicineNames.length === 0 && (
              <p className="text-sm text-slate-500 mt-4">No medicines detected from your analysis.</p>
            )}

            {medCheckError && <p className="text-sm text-red-600 mt-3">{medCheckError}</p>}

            {medCheckResult && (
              <div className="mt-4">
                {medCheckResult.warnings.length === 0 ? (
                  <p className="text-sm text-green-700">{t("meds.safe")}</p>
                ) : (
                  <div>
                    <p className="text-sm text-amber-700 font-semibold mb-3">{t("meds.warn")}</p>
                    <div className="space-y-3">
                      {medCheckResult.warnings.map((warning, idx) => (
                        <div key={`${warning.medicine}-${idx}`} className="border border-amber-200 bg-amber-50 rounded-xl p-3">
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-semibold text-amber-800">{warning.medicine}</span>
                            <span className="text-xs font-bold uppercase text-amber-700">{warning.severity}</span>
                          </div>
                          <p className="text-xs text-amber-700 mt-1">{warning.issue}</p>
                          <p className="text-xs text-slate-600 mt-1">{warning.guidance}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="mt-4 bg-white/70 backdrop-blur-xl rounded-2xl border border-white/60 shadow-lg p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                <span className="text-xl" aria-hidden="true">📄</span>
                {t("pdf.export")}
              </h2>
              <p className="text-sm text-slate-500 mt-1">Generate a printable report to share with a doctor.</p>
            </div>
            <button
              type="button"
              onClick={downloadPdfReport}
              className="px-5 py-2.5 rounded-full bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition-colors"
            >
              {t("pdf.export")}
            </button>
          </div>
        </div>

        {/* ═══════ SHARE REPORT VIA SMS ═══════ */}
        <div
          className={`w-full max-w-2xl mt-6 transition-all duration-700 ${
            diseasesVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"
          }`}
        >
          <div className="bg-white/70 backdrop-blur-xl rounded-2xl border border-white/60 shadow-lg p-6 sm:p-8">
            {/* Header - clickable to expand */}
            <div
              className="flex items-center justify-between cursor-pointer"
              onClick={() => setSmsExpanded(!smsExpanded)}
            >
              <div>
                <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                  <span className="text-xl" aria-hidden="true">📲</span>
                  Share Report via SMS
                </h2>
                <p className="text-sm text-slate-500 mt-1">
                  Send your health report with nearest hospital & pharmacy to phone numbers.
                </p>
              </div>
              <svg
                className={`w-5 h-5 text-slate-400 transition-transform duration-300 ${smsExpanded ? "rotate-180" : ""}`}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
              </svg>
            </div>

            {/* Expandable content */}
            {smsExpanded && (
              <div className="mt-5 space-y-4 animate-fadeIn">

                {/* Location status */}
                <div className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium ${
                  userLocation
                    ? "bg-green-50 text-green-700 border border-green-200"
                    : "bg-amber-50 text-amber-700 border border-amber-200"
                }`}>
                  <span>{userLocation ? "📍" : "⚠️"}</span>
                  {userLocation
                    ? "Location detected — nearest hospital & pharmacy will be included in SMS."
                    : "Location not available — SMS will be sent without hospital/pharmacy info. Allow location access for full report."}
                </div>

                {/* Phone numbers */}
                <div className="space-y-3">
                  <label className="block text-sm font-semibold text-slate-700">
                    Phone Numbers
                  </label>
                  {smsPhoneNumbers.map((entry, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        placeholder="Name (optional)"
                        value={entry.name}
                        onChange={(e) => updatePhoneRow(idx, "name", e.target.value)}
                        className="flex-[2] px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white/80 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-blue-400 placeholder:text-slate-400"
                      />
                      <input
                        type="tel"
                        placeholder="Phone number *"
                        value={entry.phone}
                        onChange={(e) => updatePhoneRow(idx, "phone", e.target.value)}
                        className="flex-[3] px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white/80 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-blue-400 placeholder:text-slate-400"
                      />
                      {smsPhoneNumbers.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removePhoneRow(idx)}
                          className="w-9 h-9 rounded-full flex items-center justify-center text-red-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                          title="Remove"
                        >
                          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                      )}
                    </div>
                  ))}

                  {smsPhoneNumbers.length < 10 && (
                    <button
                      type="button"
                      onClick={addPhoneRow}
                      className="flex items-center gap-1.5 text-sm text-blue-600 font-medium hover:text-blue-700 transition-colors"
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                      </svg>
                      Add another number
                    </button>
                  )}
                </div>

                {/* What will be sent */}
                <div className="bg-slate-50 rounded-xl p-4 border border-slate-200">
                  <h4 className="text-xs font-bold text-slate-600 uppercase tracking-wide mb-2">
                    What will be sent:
                  </h4>
                  <ul className="space-y-1.5 text-xs text-slate-500">
                    <li className="flex items-center gap-2">
                      <span>📋</span> Health report summary (risk level, symptoms, diagnosis)
                    </li>
                    <li className="flex items-center gap-2">
                      <span>🏥</span> Nearest hospital with address, phone & map link
                    </li>
                    <li className="flex items-center gap-2">
                      <span>💊</span> Nearest pharmacy with address, phone & map link
                    </li>
                    <li className="flex items-center gap-2">
                      <span>✨</span> Recommendations & when to see a doctor
                    </li>
                  </ul>
                </div>

                {/* Send button */}
                <button
                  type="button"
                  onClick={sendReportSMS}
                  disabled={smsSending || smsPhoneNumbers.every((p) => !p.phone.trim())}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 text-white font-bold text-sm shadow-lg hover:shadow-xl hover:scale-[1.01] active:scale-[0.99] transition-all disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {smsSending ? (
                    <>
                      <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
                      </svg>
                      Sending...
                    </>
                  ) : (
                    <>
                      <span>📲</span>
                      Send Report SMS
                    </>
                  )}
                </button>

                {/* Error message */}
                {smsError && (
                  <div className="bg-red-50 border border-red-200 rounded-xl p-3 flex items-start gap-2">
                    <span className="text-red-500 flex-shrink-0">⚠️</span>
                    <p className="text-sm text-red-700">{smsError}</p>
                  </div>
                )}

                {/* Success result */}
                {smsResult && (
                  <div className="bg-green-50 border border-green-200 rounded-xl p-4 space-y-3">
                    <div className="flex items-center gap-2">
                      <span className="text-green-600 text-lg">✅</span>
                      <p className="text-sm font-semibold text-green-800">
                        Report sent to {smsResult.sent} number{smsResult.sent !== 1 ? "s" : ""}
                        {smsResult.failed > 0 && ` (${smsResult.failed} failed)`}
                      </p>
                      {smsResult.demo && (
                        <span className="ml-auto px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 text-xs font-bold border border-blue-200">
                          DEMO MODE
                        </span>
                      )}
                    </div>

                    {smsResult.demo && (
                      <div className="flex items-start gap-2 bg-blue-50 border border-blue-200 rounded-lg px-3 py-2">
                        <span className="flex-shrink-0">ℹ️</span>
                        <p className="text-xs text-blue-700">
                          <strong>Demo mode:</strong> SMS was not actually delivered. The report below shows what would be sent to the recipients. 
                          To send real SMS, configure valid Twilio credentials with a purchased phone number.
                        </p>
                      </div>
                    )}

                    {/* Individual results */}
                    <div className="space-y-2">
                      {smsResult.results.map((r, idx) => (
                        <React.Fragment key={idx}>
                          <div
                            className={`flex items-center justify-between px-3 py-2 rounded-lg text-xs ${
                              r.status === "sent"
                                ? "bg-green-100/80 text-green-800"
                                : "bg-red-100/80 text-red-800"
                            }`}
                          >
                            <span className="font-medium">
                              {r.name !== "Unknown" ? r.name : ""} {r.phone}
                            </span>
                            <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                              r.status === "sent" ? "bg-green-200 text-green-800" : "bg-red-200 text-red-800"
                            }`}>
                              {r.status === "sent" ? "✓ Sent" : "✗ Failed"}
                            </span>
                          </div>
                          {r.status === "failed" && r.error && (
                            <div className="ml-3 -mt-1 mb-1 px-3 py-1 bg-red-50 border-l-2 border-red-300 text-xs text-red-600 rounded-r">
                              {r.error}
                            </div>
                          )}
                        </React.Fragment>
                      ))}
                    </div>

                    {/* Preview of what was sent */}
                    {smsResult.report_summary && (
                      <details className="mt-2">
                        <summary className="text-xs text-green-700 font-medium cursor-pointer hover:text-green-900">
                          Preview sent message
                        </summary>
                        <pre className="mt-2 text-xs text-slate-600 bg-white/80 rounded-lg p-3 border border-slate-200 whitespace-pre-wrap font-mono max-h-60 overflow-y-auto">
                          {smsResult.report_summary}
                        </pre>
                      </details>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* ═══════ 7. CTA SECTION ═══════ */}
        <div
          className={`w-full max-w-2xl mt-10 transition-all duration-700 ${
            ctaVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"
          }`}
        >
          <div className="flex flex-col sm:flex-row gap-4">
            {/* Primary: Re-check */}
            <Link
              to="/symptom-check"
              className="flex-1 py-4 rounded-xl text-lg font-bold shadow-lg transition-all duration-300 flex items-center justify-center gap-3 bg-gradient-to-r from-blue-600 via-blue-500 to-green-500 text-white hover:shadow-xl hover:shadow-blue-300/40 hover:scale-[1.02] active:scale-[0.98] focus:outline-none focus:ring-2 focus:ring-blue-400 group"
            >
              <svg className="w-5 h-5 group-hover:-rotate-180 transition-transform duration-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              Re-check Symptoms
            </Link>

            {actualRiskLevel !== "low" && (
              <Link
                to="/emergency"
                state={{ triageSummary }}
                className="flex-1 py-4 rounded-xl text-lg font-bold shadow-lg transition-all duration-300 flex items-center justify-center gap-3 bg-gradient-to-r from-red-600 via-rose-500 to-orange-500 text-white hover:shadow-xl hover:shadow-red-300/40 hover:scale-[1.02] active:scale-[0.98] focus:outline-none focus:ring-2 focus:ring-red-400"
              >
                Emergency Ready
              </Link>
            )}
            
            {/* Hospital Finder */}
            <Link
              to="/hospitals"
              state={{ diagnosis: apiResult }}
              className="flex-1 py-4 rounded-xl text-lg font-bold shadow-lg transition-all duration-300 flex items-center justify-center gap-3 bg-gradient-to-r from-purple-600 via-purple-500 to-pink-500 text-white hover:shadow-xl hover:shadow-purple-300/40 hover:scale-[1.02] active:scale-[0.98] focus:outline-none focus:ring-2 focus:ring-purple-400"
            >
              <span className="text-xl">🏥</span>
              Find Hospitals
            </Link>
            
            {/* Secondary: Home */}
            <Link
              to="/"
              className="flex-1 py-4 rounded-xl text-lg font-bold shadow-md transition-all duration-300 flex items-center justify-center gap-3 bg-white text-slate-700 border-2 border-slate-200 hover:border-blue-300 hover:shadow-lg hover:scale-[1.02] active:scale-[0.98] focus:outline-none focus:ring-2 focus:ring-blue-400"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
              </svg>
              Go to Home
            </Link>
          </div>
        </div>

        {/* ═══════ 8. MEDICAL DISCLAIMER ═══════ */}
        <div
          className={`w-full max-w-2xl mt-8 transition-all duration-700 ${
            disclaimerVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
          }`}
        >
          <div className="bg-slate-50/80 backdrop-blur-md rounded-2xl border border-slate-200 p-5 sm:p-6">
            <div className="flex items-start gap-3">
              <span className="flex-shrink-0 text-xl mt-0.5" aria-hidden="true">⚠️</span>
              <div>
                <p className="text-sm text-slate-600 font-medium leading-relaxed">
                  This application does not provide medical diagnosis or treatment. The information presented is for <strong>preliminary guidance only</strong>.
                </p>
                <p className="text-xs text-slate-400 mt-2">
                  Always consult a qualified healthcare professional for proper diagnosis and treatment. If you are experiencing a medical emergency, call your local emergency services immediately.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* ═══════ 9. TRUST REINFORCEMENT FOOTER ═══════ */}
        <div
          className={`w-full max-w-2xl mt-8 mb-4 transition-all duration-700 ${
            disclaimerVisible ? "opacity-100" : "opacity-0"
          }`}
        >
          <div className="w-20 h-0.5 mx-auto rounded-full bg-gradient-to-r from-blue-300 via-green-300 to-blue-300 mb-4 animate-pulse" aria-hidden="true" />
          <div className="flex flex-wrap justify-center gap-6 text-xs text-slate-400">
            <span className="flex items-center gap-1">
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
              AI-assisted guidance
            </span>
            <span className="flex items-center gap-1">
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
              Data processed securely
            </span>
            <span className="flex items-center gap-1">
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              For educational and informational use
            </span>
          </div>
        </div>
      </main>
    </div>
  );
}
