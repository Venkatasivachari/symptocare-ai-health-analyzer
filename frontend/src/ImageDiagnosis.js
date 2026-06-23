import React, { useCallback, useEffect, useRef, useState } from "react";
import { jsPDF } from "jspdf";
import { imageAPI } from "./api";

/* ─────────────────────────────────────────────
   AI Image Disease Prediction Component
   Supports: X-Ray, Skin, CT/MRI, General
   Camera capture + file upload → AI Vision analysis
   ───────────────────────────────────────────── */

const URGENCY_COLORS = {
  low: "bg-green-100 text-green-700 border-green-300",
  moderate: "bg-amber-100 text-amber-700 border-amber-300",
  high: "bg-red-100 text-red-700 border-red-300",
  emergency: "bg-red-200 text-red-800 border-red-500",
};

const SEVERITY_DOTS = {
  mild: "bg-green-400",
  moderate: "bg-amber-400",
  severe: "bg-red-500",
};

const SCAN_TYPES = [
  {
    id: "xray",
    label: "X-Ray",
    icon: "🦴",
    color: "from-cyan-500 to-blue-600",
    border: "border-cyan-300",
    bg: "bg-cyan-50/50",
    hoverBg: "hover:bg-cyan-100/70",
    hoverBorder: "hover:border-cyan-400",
    textColor: "text-cyan-700",
    desc: "Chest, Bone, Dental X-rays",
    hint: "Upload chest X-ray, bone X-ray, dental X-ray, or any radiograph",
  },
  {
    id: "skin",
    label: "Skin / Rash",
    icon: "🔬",
    color: "from-purple-500 to-pink-500",
    border: "border-purple-300",
    bg: "bg-purple-50/50",
    hoverBg: "hover:bg-purple-100/70",
    hoverBorder: "hover:border-purple-400",
    textColor: "text-purple-700",
    desc: "Rashes, moles, wounds, skin conditions",
    hint: "Take a photo or upload image of skin condition, rash, mole, or wound",
  },
  {
    id: "ct_mri",
    label: "CT / MRI",
    icon: "🧠",
    color: "from-emerald-500 to-teal-600",
    border: "border-emerald-300",
    bg: "bg-emerald-50/50",
    hoverBg: "hover:bg-emerald-100/70",
    hoverBorder: "hover:border-emerald-400",
    textColor: "text-emerald-700",
    desc: "CT scans, MRI images",
    hint: "Upload CT scan or MRI image for AI analysis",
  },
  {
    id: "general",
    label: "General",
    icon: "📷",
    color: "from-slate-500 to-gray-600",
    border: "border-slate-300",
    bg: "bg-slate-50/50",
    hoverBg: "hover:bg-slate-100/70",
    hoverBorder: "hover:border-slate-400",
    textColor: "text-slate-700",
    desc: "Any medical image",
    hint: "Upload any medical image for AI analysis",
  },
];

export default function ImageDiagnosis({ onSymptomsDetected }) {
  const [scanType, setScanType] = useState(null);
  const [, setMode] = useState(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [capturedImage, setCapturedImage] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [context, setContext] = useState("");

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const fileInputRef = useRef(null);
  const faceOverlayRef = useRef(null);
  const faceDetectIntervalRef = useRef(null);

  const activeScan = SCAN_TYPES.find((s) => s.id === scanType);
  const [liveFaces, setLiveFaces] = useState([]);

  // ─── Camera ───
  const pendingStreamRef = useRef(null);

  const startCamera = useCallback(async () => {
    setMode("camera");
    setError(null);
    setResult(null);
    setCapturedImage(null);
    try {
      let stream;
      // Try front camera first (laptop), then rear (mobile), then any
      const attempts = [
        { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } },
        { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } },
        { width: { ideal: 1280 }, height: { ideal: 720 } },
        true, // last resort: any camera, no constraints
      ];
      for (const videoConstraint of attempts) {
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: videoConstraint,
            audio: false,
          });
          break;
        } catch {
          continue;
        }
      }
      if (!stream) throw new Error("No camera available");
      streamRef.current = stream;
      pendingStreamRef.current = stream;
      // Set cameraActive first so the <video> element renders
      setCameraActive(true);
    } catch (err) {
      console.error("Camera error:", err);
      setError("Could not access camera. Please check permissions or try file upload.");
      setCameraActive(false);
    }
  }, []);

  // Attach the stream to the video element once it appears in the DOM
  useEffect(() => {
    if (cameraActive && pendingStreamRef.current && videoRef.current) {
      const video = videoRef.current;
      const stream = pendingStreamRef.current;
      pendingStreamRef.current = null;
      video.srcObject = stream;
      video.onloadedmetadata = () => {
        video.play().catch(() => {});
      };
      // Fallback if metadata already loaded
      if (video.readyState >= 1) {
        video.play().catch(() => {});
      }
    }
  }, [cameraActive]);

  const stopCamera = useCallback(() => {
    if (faceDetectIntervalRef.current) {
      clearInterval(faceDetectIntervalRef.current);
      faceDetectIntervalRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraActive(false);
    setLiveFaces([]);
  }, []);

  // ─── Real-time face detection on camera feed ───
  useEffect(() => {
    if (!cameraActive) return;
    let inFlight = false; // prevent overlapping requests
    let stopped = false;

    // Reusable offscreen canvas (avoids creating a new one every frame)
    const tmpCanvas = document.createElement("canvas");
    const CAPTURE_SZ = 160; // must match backend resize target

    const detectLoop = async () => {
      if (stopped || inFlight) return;
      const video = videoRef.current;
      if (!video || video.paused || video.ended || video.readyState < 2) return;

      const vw = video.videoWidth || 1;
      const vh = video.videoHeight || 1;

      inFlight = true;
      try {
        // Tiny frame for fast network + detection
        const ratio = vw / vh;
        tmpCanvas.width = CAPTURE_SZ;
        tmpCanvas.height = Math.round(CAPTURE_SZ / ratio) || CAPTURE_SZ;
        const ctx = tmpCanvas.getContext("2d");
        ctx.drawImage(video, 0, 0, tmpCanvas.width, tmpCanvas.height);
        const dataUrl = tmpCanvas.toDataURL("image/jpeg", 0.4);

        const res = await imageAPI.detectFaces(dataUrl);
        if (!stopped && res && res.faces) {
          // Backend returns coords in the 160px canvas space.
          // Scale them up to the camera's native resolution so
          // the overlay code can map native → display correctly.
          const upX = vw / tmpCanvas.width;
          const upY = vh / tmpCanvas.height;
          setLiveFaces(
            res.faces.map((f) => ({
              ...f,
              x: Math.round(f.x * upX),
              y: Math.round(f.y * upY),
              width: Math.round(f.width * upX),
              height: Math.round(f.height * upY),
              eyes: (f.eyes || []).map((e) => ({
                x: Math.round(e.x * upX),
                y: Math.round(e.y * upY),
                width: Math.round(e.width * upX),
                height: Math.round(e.height * upY),
              })),
            }))
          );
        }
      } catch {
        // Ignore errors during real-time detection
      } finally {
        inFlight = false;
      }
    };

    // Run face detection every 350ms (non-overlapping)
    faceDetectIntervalRef.current = setInterval(detectLoop, 350);
    detectLoop(); // first call immediately

    return () => {
      stopped = true;
      if (faceDetectIntervalRef.current) {
        clearInterval(faceDetectIntervalRef.current);
        faceDetectIntervalRef.current = null;
      }
    };
  }, [cameraActive]);

  const capturePhoto = useCallback(() => {
    if (!videoRef.current || !canvasRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(video, 0, 0);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
    setCapturedImage({ src: dataUrl, type: "base64" });
    stopCamera();
  }, [stopCamera]);

  // ─── File Upload ───
  const handleFileSelect = useCallback((e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMode("upload");
    setError(null);
    setResult(null);
    const reader = new FileReader();
    reader.onload = () => {
      setCapturedImage({ src: reader.result, type: "file", file });
    };
    reader.readAsDataURL(file);
  }, []);

  // ─── Analyze ───
  const analyzeImage = useCallback(async () => {
    if (!capturedImage || !scanType) return;
    setAnalyzing(true);
    setError(null);
    setResult(null);

    try {
      let res;
      if (capturedImage.type === "file" && capturedImage.file) {
        res = await imageAPI.analyzeFile(capturedImage.file, context, scanType);
      } else {
        res = await imageAPI.analyzeBase64(capturedImage.src, context, scanType);
      }
      setResult(res);

      if (onSymptomsDetected && res.suggested_symptoms?.length > 0) {
        onSymptomsDetected(res.suggested_symptoms, res.detected_condition);
      }
    } catch (err) {
      console.error("Image analysis error:", err);
      setError(err.message || "Failed to analyze image. Please try again.");
    } finally {
      setAnalyzing(false);
    }
  }, [capturedImage, context, scanType, onSymptomsDetected]);

  // ─── Download PDF Report ───
  const downloadPdfReport = useCallback(() => {
    if (!result) return;
    const doc = new jsPDF();
    const user = JSON.parse(localStorage.getItem("symptocare_user") || "{}");
    const reportDate = new Date().toLocaleString();
    const pageWidth = doc.internal.pageSize.getWidth();
    let y = 14;

    // ── Header ──
    doc.setFillColor(88, 28, 135); // purple-900
    doc.rect(0, 0, pageWidth, 38, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(20);
    doc.setFont(undefined, "bold");
    doc.text("SymptoCare AI Image Diagnosis Report", 14, y + 8);
    doc.setFontSize(10);
    doc.setFont(undefined, "normal");
    doc.text(`Generated: ${reportDate}`, 14, y + 16);
    const scanLabel = activeScan?.label || scanType || "Image";
    doc.text(`Scan Type: ${scanLabel}`, 14, y + 22);
    if (user?.name) doc.text(`Patient: ${user.name}`, pageWidth - 14, y + 16, { align: "right" });
    y = 48;

    doc.setTextColor(0, 0, 0);

    // ── Primary Diagnosis ──
    doc.setFillColor(245, 243, 255); // light purple bg
    doc.roundedRect(10, y, pageWidth - 20, 36, 3, 3, "F");
    doc.setFontSize(11);
    doc.setFont(undefined, "bold");
    doc.setTextColor(88, 28, 135);
    doc.text("PRIMARY DIAGNOSIS", 14, y + 8);
    doc.setFontSize(16);
    doc.setTextColor(30, 30, 30);
    doc.text(result.detected_condition || "N/A", 14, y + 18);
    doc.setFontSize(10);
    doc.setTextColor(100, 100, 100);
    doc.text(`Category: ${result.category || "N/A"}`, 14, y + 26);
    // Confidence on right
    doc.setFontSize(24);
    doc.setTextColor(88, 28, 135);
    doc.setFont(undefined, "bold");
    doc.text(`${Math.round(result.confidence || 0)}%`, pageWidth - 14, y + 18, { align: "right" });
    doc.setFontSize(8);
    doc.setTextColor(120, 120, 120);
    doc.text("confidence", pageWidth - 14, y + 24, { align: "right" });
    // Urgency
    const urgency = (result.urgency || "moderate").toUpperCase();
    doc.setFontSize(9);
    doc.setFont(undefined, "bold");
    if (urgency === "HIGH" || urgency === "EMERGENCY") {
      doc.setTextColor(220, 38, 38);
    } else if (urgency === "MODERATE") {
      doc.setTextColor(217, 119, 6);
    } else {
      doc.setTextColor(22, 163, 74);
    }
    doc.text(`${urgency} URGENCY`, pageWidth - 14, y + 32, { align: "right" });
    y += 42;

    // ── Description ──
    if (result.description) {
      doc.setTextColor(60, 60, 60);
      doc.setFontSize(10);
      doc.setFont(undefined, "normal");
      const descLines = doc.splitTextToSize(result.description, pageWidth - 28);
      doc.text(descLines, 14, y);
      y += descLines.length * 5 + 6;
    }

    // ── Visible Symptoms ──
    if (result.visible_symptoms?.length > 0) {
      doc.setFontSize(11);
      doc.setFont(undefined, "bold");
      doc.setTextColor(88, 28, 135);
      doc.text("VISIBLE SYMPTOMS / FINDINGS", 14, y);
      y += 6;
      doc.setFontSize(10);
      doc.setFont(undefined, "normal");
      doc.setTextColor(60, 60, 60);
      doc.text(result.visible_symptoms.join(", "), 14, y, { maxWidth: pageWidth - 28 });
      y += 8;
    }

    // ── Possible Conditions ──
    if (result.possible_conditions?.length > 0) {
      doc.setFontSize(11);
      doc.setFont(undefined, "bold");
      doc.setTextColor(88, 28, 135);
      doc.text("POSSIBLE CONDITIONS", 14, y);
      y += 7;
      result.possible_conditions.forEach((cond) => {
        if (y > 260) { doc.addPage(); y = 20; }
        doc.setFontSize(10);
        doc.setFont(undefined, "bold");
        doc.setTextColor(30, 30, 30);
        doc.text(`${cond.name}`, 16, y);
        doc.setTextColor(88, 28, 135);
        doc.text(`${Math.round(cond.confidence)}%`, pageWidth - 14, y, { align: "right" });
        y += 5;
        if (cond.description) {
          doc.setFont(undefined, "normal");
          doc.setFontSize(9);
          doc.setTextColor(100, 100, 100);
          const condLines = doc.splitTextToSize(cond.description, pageWidth - 36);
          doc.text(condLines, 18, y);
          y += condLines.length * 4 + 2;
        }
        doc.setFontSize(8);
        doc.setTextColor(120, 120, 120);
        doc.text(`Severity: ${(cond.severity || "N/A").toUpperCase()}   |   Specialist: ${cond.specialist || "N/A"}`, 18, y);
        y += 7;
      });
    }

    // ── Recommendations ──
    if (result.recommendations?.length > 0) {
      if (y > 250) { doc.addPage(); y = 20; }
      doc.setFontSize(11);
      doc.setFont(undefined, "bold");
      doc.setTextColor(37, 99, 235);
      doc.text("RECOMMENDATIONS", 14, y);
      y += 6;
      doc.setFontSize(10);
      doc.setFont(undefined, "normal");
      doc.setTextColor(60, 60, 60);
      result.recommendations.forEach((rec) => {
        if (y > 270) { doc.addPage(); y = 20; }
        const recLines = doc.splitTextToSize(`- ${rec}`, pageWidth - 28);
        doc.text(recLines, 16, y);
        y += recLines.length * 5 + 2;
      });
    }

    // ── When to See Doctor ──
    if (result.when_to_see_doctor?.length > 0) {
      if (y > 250) { doc.addPage(); y = 20; }
      y += 2;
      doc.setFontSize(11);
      doc.setFont(undefined, "bold");
      doc.setTextColor(217, 119, 6);
      doc.text("WHEN TO SEE A DOCTOR", 14, y);
      y += 6;
      doc.setFontSize(10);
      doc.setFont(undefined, "normal");
      doc.setTextColor(60, 60, 60);
      result.when_to_see_doctor.forEach((item) => {
        if (y > 270) { doc.addPage(); y = 20; }
        const itemLines = doc.splitTextToSize(`- ${item}`, pageWidth - 28);
        doc.text(itemLines, 16, y);
        y += itemLines.length * 5 + 2;
      });
    }

    // ── Suggested Symptoms ──
    if (result.suggested_symptoms?.length > 0) {
      if (y > 255) { doc.addPage(); y = 20; }
      y += 2;
      doc.setFontSize(11);
      doc.setFont(undefined, "bold");
      doc.setTextColor(22, 163, 74);
      doc.text("RELATED SYMPTOMS TO WATCH", 14, y);
      y += 6;
      doc.setFontSize(10);
      doc.setFont(undefined, "normal");
      doc.setTextColor(60, 60, 60);
      doc.text(result.suggested_symptoms.join(", "), 14, y, { maxWidth: pageWidth - 28 });
      y += 10;
    }

    // ── Footer / Disclaimer ──
    if (y > 260) { doc.addPage(); y = 20; }
    y = Math.max(y + 6, 260);
    doc.setDrawColor(200, 200, 200);
    doc.line(14, y, pageWidth - 14, y);
    y += 6;
    doc.setFontSize(8);
    doc.setFont(undefined, "italic");
    doc.setTextColor(150, 150, 150);
    doc.text(
      "DISCLAIMER: This AI image analysis is for preliminary guidance only. Always consult a healthcare professional for proper diagnosis.",
      14, y, { maxWidth: pageWidth - 28 }
    );
    y += 8;
    doc.text("Generated by SymptoCare - AI Medical Image Diagnosis", 14, y);

    const condName = (result.detected_condition || "diagnosis").replace(/[^a-zA-Z0-9]/g, "_").toLowerCase();
    doc.save(`symptocare-image-${condName}.pdf`);
  }, [result, activeScan, scanType]);

  // ─── Reset ───
  const resetAll = useCallback(() => {
    stopCamera();
    setMode(null);
    setScanType(null);
    setCapturedImage(null);
    setResult(null);
    setError(null);
    setContext("");
    setAnalyzing(false);
  }, [stopCamera]);

  const resetImage = useCallback(() => {
    stopCamera();
    setMode(null);
    setCapturedImage(null);
    setResult(null);
    setError(null);
    setContext("");
    setAnalyzing(false);
  }, [stopCamera]);

  return (
    <div className="w-full">
      {/* Header */}
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center shadow-lg shadow-purple-300/40">
          <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
        </div>
        <div>
          <h3 className="text-lg font-bold text-slate-800">AI Medical Image Diagnosis</h3>
          <p className="text-xs text-slate-500">
            Upload X-Ray, Skin photo, CT/MRI scan for real-time AI disease prediction
          </p>
        </div>
      </div>

      {/* ─── Step 1: Scan Type Selection ─── */}
      {!scanType && (
        <div className="mb-4">
          <p className="text-sm font-semibold text-slate-600 mb-3">Select image type for accurate diagnosis:</p>
          <div className="grid grid-cols-2 gap-3">
            {SCAN_TYPES.map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setScanType(st.id)}
                className={`flex flex-col items-center gap-2 p-4 rounded-2xl border-2 border-dashed ${st.border} ${st.bg} ${st.hoverBg} ${st.hoverBorder} transition-all duration-300 group`}
              >
                <div className={`w-12 h-12 rounded-full bg-gradient-to-br ${st.color} flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform text-xl`}>
                  {st.icon}
                </div>
                <span className={`text-sm font-bold ${st.textColor}`}>{st.label}</span>
                <span className="text-[10px] text-slate-400 text-center leading-tight">{st.desc}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ─── Step 2: Selected Type Badge + Upload Options ─── */}
      {scanType && !capturedImage && !cameraActive && (
        <div className="mb-4">
          {/* Selected type badge */}
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gradient-to-r ${activeScan?.color} text-white text-xs font-bold shadow`}>
                {activeScan?.icon} {activeScan?.label}
              </span>
              <span className="text-xs text-slate-400">{activeScan?.hint}</span>
            </div>
            <button
              type="button"
              onClick={() => setScanType(null)}
              className="text-xs text-slate-400 hover:text-red-500 transition-colors underline"
            >
              Change
            </button>
          </div>

          {/* Upload options */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={startCamera}
              className="flex flex-col items-center gap-2 p-5 rounded-2xl border-2 border-dashed border-purple-300 bg-purple-50/50 hover:bg-purple-100/70 hover:border-purple-400 transition-all duration-300 group"
            >
                <div className="w-12 h-12 rounded-full bg-purple-500 flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                  <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                  </svg>
                </div>
                <span className="text-sm font-semibold text-purple-700">Open Camera</span>
                <span className="text-xs text-slate-400">Take a photo</span>
              </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className={`flex flex-col items-center gap-2 p-5 rounded-2xl border-2 border-dashed border-blue-300 bg-blue-50/50 hover:bg-blue-100/70 hover:border-blue-400 transition-all duration-300 group`}
            >
              <div className="w-12 h-12 rounded-full bg-blue-500 flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </div>
              <span className="text-sm font-semibold text-blue-700">
                Upload {activeScan?.label} Image
              </span>
              <span className="text-xs text-slate-400">
                {scanType === "xray" ? "JPEG, PNG of X-ray film or digital X-ray" : "From gallery"}
              </span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileSelect}
              className="hidden"
            />
          </div>

          {/* X-ray tips */}
          {scanType === "xray" && (
            <div className="mt-3 p-3 rounded-xl bg-cyan-50 border border-cyan-200">
              <p className="text-xs font-bold text-cyan-700 mb-1">Tips for X-Ray Analysis:</p>
              <ul className="text-[11px] text-cyan-600 space-y-0.5">
                <li>• Upload a clear, well-lit photo of the X-ray film or digital X-ray</li>
                <li>• Chest X-rays: AI can detect pneumonia, TB, cardiomegaly, pleural effusion</li>
                <li>• Bone X-rays: AI can detect fractures, dislocations, arthritis</li>
                <li>• Make sure the entire X-ray is visible in the image</li>
              </ul>
            </div>
          )}

          {scanType === "ct_mri" && (
            <div className="mt-3 p-3 rounded-xl bg-emerald-50 border border-emerald-200">
              <p className="text-xs font-bold text-emerald-700 mb-1">Tips for CT/MRI Analysis:</p>
              <ul className="text-[11px] text-emerald-600 space-y-0.5">
                <li>• Upload a clear single slice or report image from CT/MRI scan</li>
                <li>• AI can identify tumors, hemorrhages, fractures, and more</li>
                <li>• Include body region in the context field for better accuracy</li>
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Camera View */}
      {cameraActive && (
        <div className="relative rounded-2xl overflow-hidden border-2 border-purple-300 shadow-lg mb-4">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-full h-64 sm:h-80 object-cover bg-black"
          />
          {/* Real-time face detection green boxes overlay */}
          <div className="absolute inset-0 pointer-events-none" ref={faceOverlayRef}>
            {liveFaces.map((face, idx) => {
              // Scale face coords from video natural size to displayed element size
              const video = videoRef.current;
              if (!video) return null;
              const vw = video.videoWidth || 1;
              const vh = video.videoHeight || 1;
              const el = video.getBoundingClientRect();
              const displayW = el.width;
              const displayH = el.height;
              const sx = displayW / vw;
              const sy = displayH / vh;

              return (
                <React.Fragment key={idx}>
                  {/* Face bounding box - green dotted */}
                  <div
                    style={{
                      position: "absolute",
                      left: face.x * sx,
                      top: face.y * sy,
                      width: face.width * sx,
                      height: face.height * sy,
                      transition: "left 0.15s ease-out, top 0.15s ease-out, width 0.15s ease-out, height 0.15s ease-out",
                      border: "2.5px dashed #00ff80",
                      borderRadius: 6,
                      boxShadow: "0 0 12px rgba(0,255,128,0.4), inset 0 0 8px rgba(0,255,128,0.1)",
                    }}
                  >
                    {/* Corner brackets */}
                    <div style={{ position: "absolute", top: -2, left: -2, width: 18, height: 18, borderTop: "3px solid #00ff80", borderLeft: "3px solid #00ff80" }} />
                    <div style={{ position: "absolute", top: -2, right: -2, width: 18, height: 18, borderTop: "3px solid #00ff80", borderRight: "3px solid #00ff80" }} />
                    <div style={{ position: "absolute", bottom: -2, left: -2, width: 18, height: 18, borderBottom: "3px solid #00ff80", borderLeft: "3px solid #00ff80" }} />
                    <div style={{ position: "absolute", bottom: -2, right: -2, width: 18, height: 18, borderBottom: "3px solid #00ff80", borderRight: "3px solid #00ff80" }} />

                    {/* Face label */}
                    <div style={{
                      position: "absolute",
                      top: -22,
                      left: 0,
                      background: "#00ff80",
                      color: "#000",
                      fontSize: 10,
                      fontWeight: 800,
                      padding: "2px 8px",
                      borderRadius: 4,
                      whiteSpace: "nowrap",
                    }}>
                      {liveFaces.length > 1 ? `Face ${idx + 1}` : "Face Detected"}
                    </div>

                    {/* Smile indicator */}
                    {face.smile && (
                      <div style={{
                        position: "absolute",
                        bottom: -20,
                        left: "50%",
                        transform: "translateX(-50%)",
                        background: "rgba(255,255,0,0.85)",
                        color: "#000",
                        fontSize: 9,
                        fontWeight: 700,
                        padding: "1px 6px",
                        borderRadius: 3,
                        whiteSpace: "nowrap",
                      }}>
                        😊 Smile
                      </div>
                    )}
                  </div>

                  {/* Eye circles */}
                  {(face.eyes || []).map((eye, eidx) => (
                    <div
                      key={`eye-${idx}-${eidx}`}
                      style={{
                        position: "absolute",
                        left: eye.x * sx + (eye.width * sx) / 2 - Math.max(eye.width, eye.height) * sx / 2,
                        top: eye.y * sy + (eye.height * sy) / 2 - Math.max(eye.width, eye.height) * sy / 2,
                        width: Math.max(eye.width, eye.height) * sx,
                        height: Math.max(eye.width, eye.height) * sy,
                        border: "2px solid #00ffff",
                        borderRadius: "50%",
                        transition: "left 0.15s ease-out, top 0.15s ease-out",
                        boxShadow: "0 0 6px rgba(0,255,255,0.5)",
                      }}
                    />
                  ))}
                </React.Fragment>
              );
            })}

            {/* OpenCV Detection watermark */}
            {liveFaces.length > 0 && (
              <div style={{
                position: "absolute",
                bottom: 8,
                left: 10,
                color: "#00ff80",
                fontSize: 11,
                fontWeight: 700,
                textShadow: "0 0 6px rgba(0,0,0,0.8)",
                letterSpacing: 0.5,
              }}>
                OpenCV Face Detection — {liveFaces.length} face(s)
              </div>
            )}
          </div>
          <div className="absolute inset-0 pointer-events-none">
            {liveFaces.length === 0 && <div className="absolute inset-4 border-2 border-white/30 rounded-xl" />}
            <div className="absolute top-2 left-1/2 -translate-x-1/2 px-3 py-1 bg-black/50 rounded-full">
              <span className="text-white text-xs flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-full ${liveFaces.length > 0 ? "bg-green-400" : "bg-red-500"} animate-pulse`} />
                {liveFaces.length > 0 ? `${liveFaces.length} Face${liveFaces.length > 1 ? "s" : ""} Detected` : "Camera Active"}
              </span>
            </div>
          </div>
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-3">
            <button
              type="button"
              onClick={capturePhoto}
              className="w-16 h-16 rounded-full bg-white border-4 border-purple-500 shadow-xl hover:scale-110 active:scale-95 transition-transform flex items-center justify-center"
            >
              <div className="w-12 h-12 rounded-full bg-purple-500" />
            </button>
            <button
              type="button"
              onClick={() => { stopCamera(); setMode(null); }}
              className="w-10 h-10 rounded-full bg-slate-800/70 flex items-center justify-center text-white self-center hover:bg-red-600 transition-colors"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Hidden canvas for capture */}
      <canvas ref={canvasRef} className="hidden" />

      {/* Captured Image Preview */}
      {capturedImage && (
        <div className="mb-4">
          <div className="relative rounded-2xl overflow-hidden border-2 border-slate-200 shadow-md">
            {/* Scan type badge on image */}
            <div className="absolute top-3 left-3 z-10">
              <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-gradient-to-r ${activeScan?.color} text-white text-[10px] font-bold shadow-lg`}>
                {activeScan?.icon} {activeScan?.label} Scan
              </span>
            </div>
            {/* Show annotated image with green face boxes if available */}
            {result?.annotated_image ? (
              <div className="relative">
                <img
                  src={result.annotated_image}
                  alt="Analyzed with face detection"
                  className={`w-full h-64 sm:h-80 object-contain ${scanType === "xray" ? "bg-black" : "bg-slate-900"}`}
                />
                {/* Face detection badge */}
                <div className="absolute bottom-3 left-3 z-10">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/70 text-[#00ff80] text-[11px] font-bold shadow-lg border border-[#00ff8033]">
                    <span className="w-2 h-2 rounded-full bg-[#00ff80] animate-pulse" />
                    OpenCV Face Detection — {result.face_detections?.length || 0} face(s)
                  </span>
                </div>
              </div>
            ) : (
              <img
                src={capturedImage.src}
                alt="Captured for analysis"
                className={`w-full h-64 sm:h-80 object-contain ${scanType === "xray" ? "bg-black" : "bg-slate-100"}`}
              />
            )}
            {analyzing && (
              <div className="absolute inset-0 bg-black/50 flex flex-col items-center justify-center backdrop-blur-sm">
                <div className="w-16 h-16 border-4 border-white/30 border-t-white rounded-full animate-spin mb-3" />
                <p className="text-white font-semibold text-sm">
                  {scanType === "xray" ? "Analyzing X-Ray with AI Radiology..." : scanType === "ct_mri" ? "Analyzing CT/MRI with AI..." : "Analyzing image with AI..."}
                </p>
                <p className="text-white/70 text-xs mt-1">Detecting conditions & diseases</p>
              </div>
            )}
            {!analyzing && (
              <button
                type="button"
                onClick={resetImage}
                className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/50 text-white flex items-center justify-center hover:bg-red-600 transition-colors"
              >
                ✕
              </button>
            )}
          </div>

          {/* Context Input */}
          {!result && (
            <div className="mt-3">
              <input
                type="text"
                value={context}
                onChange={(e) => setContext(e.target.value)}
                placeholder={
                  scanType === "xray"
                    ? "E.g.: 'chest pain for 2 days', 'fell and hurt wrist', 'persistent cough 2 weeks'"
                    : scanType === "ct_mri"
                    ? "E.g.: 'headache for 1 week', 'abdominal pain'"
                    : "Optional: describe what you see (e.g., 'rash on arm for 3 days')"
                }
                className="w-full px-4 py-2.5 rounded-xl border-2 border-slate-200 bg-white text-slate-700 placeholder-slate-400 focus:border-purple-400 focus:ring-2 focus:ring-purple-200 outline-none transition-all duration-300 text-sm"
              />
            </div>
          )}

          {/* Analyze Button */}
          {!result && !analyzing && (
            <button
              type="button"
              onClick={analyzeImage}
              className={`mt-3 w-full py-3.5 rounded-xl bg-gradient-to-r ${
                scanType === "xray"
                  ? "from-cyan-600 via-blue-500 to-indigo-600"
                  : scanType === "ct_mri"
                  ? "from-emerald-600 via-teal-500 to-cyan-600"
                  : "from-purple-600 via-pink-500 to-red-500"
              } text-white font-bold text-sm shadow-lg hover:shadow-xl hover:scale-[1.02] active:scale-[0.98] transition-all duration-300 flex items-center justify-center gap-2`}
            >
              {scanType === "xray" ? (
                <span>🦴 Analyze X-Ray &amp; Predict Disease</span>
              ) : scanType === "ct_mri" ? (
                <span>🧠 Analyze CT/MRI Scan</span>
              ) : (
                <>
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                  </svg>
                  Predict Disease from Image
                </>
              )}
            </button>
          )}
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="mb-4 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm animate-fadeIn">
          <p className="font-semibold">⚠️ {error}</p>
        </div>
      )}

      {/* ─── Results ─── */}
      {result && (
        <div className="space-y-4 animate-fadeIn">
          {/* Main Prediction Card */}
          <div className={`p-5 rounded-2xl border shadow-lg ${
            scanType === "xray"
              ? "bg-gradient-to-br from-white to-cyan-50 border-cyan-200"
              : scanType === "ct_mri"
              ? "bg-gradient-to-br from-white to-emerald-50 border-emerald-200"
              : "bg-gradient-to-br from-white to-purple-50 border-purple-200"
          }`}>
            <div className="flex items-start justify-between mb-3">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-gradient-to-r ${activeScan?.color} text-white`}>
                    {activeScan?.icon} {activeScan?.label}
                  </span>
                  <p className="text-xs text-slate-500 font-medium uppercase tracking-wider">AI Diagnosis</p>
                </div>
                <h4 className="text-xl font-extrabold text-slate-800 mt-1">{result.detected_condition}</h4>
                <span className="text-xs text-slate-500">{result.category}</span>
              </div>
              <div className="flex flex-col items-end gap-2">
                <div className="text-right">
                  <p className={`text-3xl font-black ${
                    scanType === "xray" ? "text-cyan-600" : scanType === "ct_mri" ? "text-emerald-600" : "text-purple-600"
                  }`}>{Math.round(result.confidence)}%</p>
                  <p className="text-xs text-slate-400">confidence</p>
                </div>
                <span className={`px-3 py-1 rounded-full text-xs font-bold border ${URGENCY_COLORS[result.urgency] || URGENCY_COLORS.moderate}`}>
                  {result.urgency?.toUpperCase()} URGENCY
                </span>
              </div>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">{result.description}</p>
          </div>

          {/* Visible Symptoms / Radiological Findings */}
          {result.visible_symptoms?.length > 0 && (
            <div className="p-4 rounded-xl bg-white border border-slate-200">
              <p className="text-sm font-bold text-slate-700 mb-2">
                {scanType === "xray" ? "🩻 Radiological Findings" : scanType === "ct_mri" ? "🔍 Imaging Findings" : "👁️ Visible Symptoms Detected"}
              </p>
              <div className="flex flex-wrap gap-2">
                {result.visible_symptoms.map((s, i) => (
                  <span key={i} className={`px-3 py-1.5 rounded-full text-xs font-semibold ${
                    scanType === "xray"
                      ? "bg-cyan-100 text-cyan-700"
                      : scanType === "ct_mri"
                      ? "bg-emerald-100 text-emerald-700"
                      : "bg-purple-100 text-purple-700"
                  }`}>
                    {s}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Possible Conditions */}
          {result.possible_conditions?.length > 0 && (
            <div className="p-4 rounded-xl bg-white border border-slate-200">
              <p className="text-sm font-bold text-slate-700 mb-3">🔬 Possible Conditions</p>
              <div className="space-y-3">
                {result.possible_conditions.map((cond, i) => (
                  <div key={i} className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-2">
                        <span className={`w-2.5 h-2.5 rounded-full ${SEVERITY_DOTS[cond.severity] || "bg-amber-400"}`} />
                        <span className="text-sm font-bold text-slate-800">{cond.name}</span>
                      </div>
                      <span className={`text-sm font-bold ${
                        scanType === "xray" ? "text-cyan-600" : scanType === "ct_mri" ? "text-emerald-600" : "text-purple-600"
                      }`}>{Math.round(cond.confidence)}%</span>
                    </div>
                    <p className="text-xs text-slate-500 ml-5">{cond.description}</p>
                    <div className="flex items-center gap-3 mt-2 ml-5">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                        SEVERITY_DOTS[cond.severity] === "bg-red-500"
                          ? "bg-red-100 text-red-600"
                          : SEVERITY_DOTS[cond.severity] === "bg-green-400"
                          ? "bg-green-100 text-green-600"
                          : "bg-amber-100 text-amber-600"
                      }`}>
                        {cond.severity}
                      </span>
                      <span className="text-[10px] text-slate-400">Specialist: {cond.specialist}</span>
                    </div>
                    <div className="ml-5 mt-2 h-1.5 rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-1000 ${
                          scanType === "xray"
                            ? "bg-gradient-to-r from-cyan-500 to-blue-500"
                            : scanType === "ct_mri"
                            ? "bg-gradient-to-r from-emerald-500 to-teal-500"
                            : "bg-gradient-to-r from-purple-500 to-pink-500"
                        }`}
                        style={{ width: `${cond.confidence}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Recommendations */}
          {result.recommendations?.length > 0 && (
            <div className="p-4 rounded-xl bg-blue-50 border border-blue-200">
              <p className="text-sm font-bold text-blue-700 mb-2">💡 Recommendations</p>
              <ul className="space-y-1.5">
                {result.recommendations.map((rec, i) => (
                  <li key={i} className="text-xs text-blue-800 flex items-start gap-2">
                    <span className="text-blue-400 mt-0.5">•</span>
                    {rec}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* When to See Doctor */}
          {result.when_to_see_doctor?.length > 0 && (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200">
              <p className="text-sm font-bold text-amber-700 mb-2">🏥 When to See a Doctor</p>
              <ul className="space-y-1.5">
                {result.when_to_see_doctor.map((item, i) => (
                  <li key={i} className="text-xs text-amber-800 flex items-start gap-2">
                    <span className="text-amber-400 mt-0.5">⚡</span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Suggested Symptoms */}
          {result.suggested_symptoms?.length > 0 && (
            <div className="p-4 rounded-xl bg-green-50 border border-green-200">
              <p className="text-sm font-bold text-green-700 mb-2">📋 Related Symptoms to Watch</p>
              <div className="flex flex-wrap gap-2">
                {result.suggested_symptoms.map((s, i) => (
                  <span key={i} className="px-3 py-1.5 rounded-full bg-green-100 text-green-700 text-xs font-semibold border border-green-200">
                    {s}
                  </span>
                ))}
              </div>
              {onSymptomsDetected && (
                <p className="text-[10px] text-green-500 mt-2">✓ These symptoms have been added to your symptom list above</p>
              )}
            </div>
          )}

          {/* Action Buttons */}
          <div className="space-y-3">
            {/* Download PDF Report */}
            <button
              type="button"
              onClick={downloadPdfReport}
              className={`w-full py-3.5 rounded-xl bg-gradient-to-r ${
                scanType === "xray"
                  ? "from-cyan-600 to-blue-600"
                  : scanType === "ct_mri"
                  ? "from-emerald-600 to-teal-600"
                  : "from-purple-600 to-pink-600"
              } text-white font-bold text-sm shadow-lg hover:shadow-xl hover:scale-[1.02] active:scale-[0.98] transition-all duration-300 flex items-center justify-center gap-2`}
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              Download PDF Report
            </button>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={resetImage}
                className="flex-1 py-3 rounded-xl bg-slate-100 text-slate-700 font-semibold text-sm hover:bg-slate-200 transition-colors"
              >
                Scan Another Image
              </button>
              <button
                type="button"
                onClick={resetAll}
                className="flex-1 py-3 rounded-xl bg-slate-100 text-slate-700 font-semibold text-sm hover:bg-slate-200 transition-colors"
              >
                Change Scan Type
              </button>
            </div>
          </div>

          {/* Disclaimer */}
          <p className="text-center text-[10px] text-slate-400 px-4">
            ⚠️ AI image analysis is for preliminary guidance only. Always consult a healthcare professional for proper diagnosis.
            {scanType === "xray" && " X-ray analysis is not a substitute for a certified radiologist report."}
          </p>
        </div>
      )}
    </div>
  );
}
