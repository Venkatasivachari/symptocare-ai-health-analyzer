import React, { useEffect, useRef, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { MapContainer, TileLayer, Marker, Popup, Polyline, Circle, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const API_BASE = process.env.REACT_APP_API_URL || "http://localhost:8000";

/* ───────── Custom Map Icons ───────── */
const userIcon = new L.DivIcon({
  className: "",
  html: `<div style="
    width:40px;height:40px;display:flex;align-items:center;justify-content:center;
    background:radial-gradient(circle,#ff0000 40%,transparent 70%);
    border-radius:50%;font-size:22px;
  ">🧑</div>`,
  iconSize: [40, 40],
  iconAnchor: [20, 20],
});

const ambulanceIcon = new L.DivIcon({
  className: "",
  html: `<div style="
    width:46px;height:46px;display:flex;align-items:center;justify-content:center;
    background:rgba(255,255,255,0.95);border-radius:50%;
    box-shadow:0 0 18px rgba(255,0,0,0.7);font-size:28px;
  ">🚑</div>`,
  iconSize: [46, 46],
  iconAnchor: [23, 23],
});

const hospitalIcon = new L.DivIcon({
  className: "",
  html: `<div style="
    width:36px;height:36px;display:flex;align-items:center;justify-content:center;
    background:rgba(255,255,255,0.95);border-radius:8px;
    box-shadow:0 0 10px rgba(0,100,255,0.5);font-size:22px;border:2px solid #0066ff;
  ">🏥</div>`,
  iconSize: [36, 36],
  iconAnchor: [18, 18],
});

/* ───────── Map auto-center helper ───────── */
const MapUpdater = ({ center, zoom }) => {
  const map = useMap();
  useEffect(() => {
    if (center) map.setView(center, zoom || map.getZoom(), { animate: true });
  }, [center, zoom, map]);
  return null;
};

/* ───────── Interpolate two points ───────── */
function interpolate(from, to, t) {
  return [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
}

/* ═══════════════════════════════════════════════════════════ */
const RealtimeEmergency = () => {
  const navigate = useNavigate();
  const [status, setStatus] = useState("READY");
  const [emergencyActive, setEmergencyActive] = useState(false);
  const [location, setLocation] = useState(null);
  const [nearestHospital, setNearestHospital] = useState(null);
  const [hospitals, setHospitals] = useState([]);
  const [dispatchStatus, setDispatchStatus] = useState("PENDING");
  const [elapsedTime, setElapsedTime] = useState(0);
  const [shakeSensitivity, setShakeSensitivity] = useState(15);
  const [showAutoSoS, setShowAutoSoS] = useState(true);
  const [ambulancePos, setAmbulancePos] = useState(null);
  const [ambulanceETA, setAmbulanceETA] = useState(null);
  const [ambulanceProgress, setAmbulanceProgress] = useState(0);
  const [ambulanceRoute, setAmbulanceRoute] = useState([]);
  const [smsSent, setSmsSent] = useState(false);

  const locationWatchRef = useRef(null);
  const websocketRef = useRef(null);
  const timerRef = useRef(null);
  const ambulanceTimerRef = useRef(null);
  const shakeCountRef = useRef(0);
  const lastShakeRef = useRef(Date.now());
  const token = localStorage.getItem("symptocare_token");
  const sessionIdRef = useRef(Math.floor(Math.random() * 900000) + 100000);

  /* ─── Sound ─── */
  const playEmergencySound = () => {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.linearRampToValueAtTime(440, ctx.currentTime + 0.3);
      osc.frequency.linearRampToValueAtTime(880, ctx.currentTime + 0.6);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.8);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.8);
    } catch (e) {
      // Audio not supported
    }
  };

  /* ─── Shake detect ─── */
  const handleShake = useCallback(
    (event) => {
      if (!event.acceleration) return;
      const { x, y, z } = event.acceleration;
      const accel = Math.sqrt((x || 0) ** 2 + (y || 0) ** 2 + (z || 0) ** 2);
      if (accel > shakeSensitivity) {
        const now = Date.now();
        if (now - lastShakeRef.current > 500) {
          shakeCountRef.current++;
          lastShakeRef.current = now;
          if (shakeCountRef.current >= 3 && !emergencyActive) {
            startEmergency();
            shakeCountRef.current = 0;
          }
        }
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [emergencyActive, shakeSensitivity]
  );

  /* ─── Fetch hospitals for map ─── */
  const fetchHospitals = async (lat, lon) => {
    try {
      const res = await fetch(
        `${API_BASE}/api/emergency/nearby-hospitals?latitude=${lat}&longitude=${lon}&radius_km=10`
      );
      if (res.ok) {
        const data = await res.json();
        const list = data.hospitals || [];
        setHospitals(list);
        if (list.length > 0) setNearestHospital(list[0]);
        return list;
      }
    } catch (e) {
      console.error("Hospital fetch:", e);
    }
    return [];
  };

  /* ─── Haversine distance ─── */
  function haversine(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  /* ─── Start ambulance simulation ─── */
  const startAmbulanceTracking = (hospitalLat, hospitalLon, userLat, userLon) => {
    const startPos = [hospitalLat, hospitalLon];
    const endPos = [userLat, userLon];
    setAmbulancePos(startPos);
    setAmbulanceRoute([startPos]);

    const totalSteps = 60;
    const distKm = haversine(startPos[0], startPos[1], endPos[0], endPos[1]);
    setAmbulanceETA(Math.max(1, Math.round(distKm * 3)));

    let step = 0;
    if (ambulanceTimerRef.current) clearInterval(ambulanceTimerRef.current);

    ambulanceTimerRef.current = setInterval(() => {
      step++;
      const t = Math.min(step / totalSteps, 1);
      const jitter = () => (Math.random() - 0.5) * 0.0003;
      const pos = interpolate(startPos, endPos, t);
      const jitteredPos = [pos[0] + jitter(), pos[1] + jitter()];

      setAmbulancePos(jitteredPos);
      setAmbulanceProgress(Math.round(t * 100));
      setAmbulanceRoute((prev) => [...prev, jitteredPos]);
      setAmbulanceETA(Math.max(0, Math.round((1 - t) * distKm * 3)));

      if (t >= 1) {
        clearInterval(ambulanceTimerRef.current);
        setAmbulanceETA(0);
        setStatus("🚑 Ambulance has ARRIVED!");
        setDispatchStatus("ARRIVED");
      }
    }, 1000);
  };

  /* ─── Send emergency SMS ─── */
  const sendEmergencySMS = async (lat, lon) => {
    if (smsSent) return;
    try {
      const res = await fetch(`${API_BASE}/api/emergency/send-sms`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone_numbers: ["+919490139354"],
          latitude: lat,
          longitude: lon,
          message: `EMERGENCY ALERT from SymptoCare! A user needs immediate help. Location: Lat ${lat.toFixed(6)}, Lon ${lon.toFixed(6)}. Please respond urgently or call 108 for ambulance.`,
        }),
      });
      if (res.ok) setSmsSent(true);
    } catch (e) {
      // SMS send failed silently
    }
  };

  /* ═══ START EMERGENCY ═══ */
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const startEmergency = async () => {
    setStatus("STARTING...");
    playEmergencySound();

    if (!navigator.geolocation) {
      setStatus("GEOLOCATION NOT SUPPORTED");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const loc = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
          timestamp: new Date().toISOString(),
        };

        setLocation(loc);
        setEmergencyActive(true);
        setStatus("🔴 EMERGENCY ACTIVE");

        const hosp = await fetchHospitals(loc.latitude, loc.longitude);

        try {
          const startHeaders = { "Content-Type": "application/json" };
          if (token) startHeaders["Authorization"] = `Bearer ${token}`;

          const response = await fetch(`${API_BASE}/api/emergency/start`, {
            method: "POST",
            headers: startHeaders,
            body: JSON.stringify({ location: loc, symptoms: "", session_id: sessionIdRef.current }),
          });

          if (response.ok) {
            const result = await response.json();
            sessionIdRef.current = result.session_id || sessionIdRef.current;
          } else {
            console.warn("Emergency session start failed", response.status);
            setStatus("Emergency session could not be started.");
            return;
          }
        } catch (e) {
          console.warn("Emergency session start failed", e);
          setStatus("Emergency session could not be started.");
          return;
        }

        startLocationTracking();
        connectWebSocket(loc);
        sendEmergencySMS(loc.latitude, loc.longitude);
        setTimeout(() => dispatchEmergency(hosp, loc), 3000);
      },
      () => setStatus("LOCATION DENIED")
    );
  };

  /* ─── Location tracking ─── */
  const startLocationTracking = () => {
    if (locationWatchRef.current) navigator.geolocation.clearWatch(locationWatchRef.current);
    locationWatchRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const loc = {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          timestamp: new Date().toISOString(),
        };
        setLocation(loc);
        if (websocketRef.current && websocketRef.current.readyState === WebSocket.OPEN) {
          websocketRef.current.send(JSON.stringify({ type: "location_update", location: loc }));
        }
        fetch(
          `${API_BASE}/api/emergency/location-update?latitude=${loc.latitude}&longitude=${loc.longitude}&accuracy=${loc.accuracy}&session_id=${sessionIdRef.current}`,
          {
            method: "POST",
            headers: token ? { Authorization: `Bearer ${token}` } : {},
          }
        ).catch(() => {});
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 1000, timeout: 5000 }
    );
  };

  /* ─── WebSocket ─── */
  const connectWebSocket = (initLoc) => {
    const clientId = sessionIdRef.current;
    if (!clientId) {
      console.warn("WebSocket connection skipped: no emergency session id available yet.");
      return;
    }

    try {
      const wsHost = API_BASE.replace(/^http/, "ws");
      const ws = new WebSocket(`${wsHost}/api/emergency/ws/${clientId}`);
      websocketRef.current = ws;

      ws.onopen = () => {
        setStatus("WebSocket connected — streaming location.");
        setTimeout(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: "location_update", location: initLoc }));
          }
        }, 100);
      };

      ws.onmessage = (event) => {
        const d = JSON.parse(event.data);
        if (d.type === "location_update" && d.hospitals && d.hospitals.length) {
          setHospitals(d.hospitals);
          setNearestHospital(d.hospitals[0]);
        }
        if (d.type === "dispatch_confirmed") {
          setDispatchStatus("DISPATCHED");
          setStatus("🚑 Ambulance Dispatched!");
        }
      };

      ws.onerror = (error) => {
        console.warn("WebSocket error:", error);
        setStatus("WebSocket connection error.");
      };

      ws.onclose = () => {
        console.log("WebSocket closed");
      };
    } catch (e) {
      console.warn("WebSocket failed", e);
      setStatus("Failed to connect real-time stream.");
    }
  };

  /* ═══ DISPATCH ═══ */
  const dispatchEmergency = async (hosp, loc) => {
    setDispatchStatus("DISPATCHING");
    try {
      const dispatchHeaders = token ? { Authorization: `Bearer ${token}` } : {};
      const res = await fetch(`${API_BASE}/api/emergency/dispatch?session_id=${sessionIdRef.current}`, {
        method: "POST",
        headers: dispatchHeaders,
      });
      if (res.ok) {
        const data = await res.json();
        setDispatchStatus("DISPATCHED");
        setStatus("🚑 Ambulance Dispatched! Tracking live...");

        const dispHospitals = data.nearest_hospitals && data.nearest_hospitals.length
          ? data.nearest_hospitals
          : hosp || hospitals;
        const target = dispHospitals && dispHospitals[0];
        const userLoc = loc || location;

        if (target && userLoc) {
          startAmbulanceTracking(
            target.latitude,
            target.longitude,
            userLoc.latitude,
            userLoc.longitude
          );
        }

        if (websocketRef.current && websocketRef.current.readyState === WebSocket.OPEN) {
          websocketRef.current.send(JSON.stringify({ type: "dispatch" }));
        }
      }
    } catch (e) {
      setDispatchStatus("FAILED");
    }
  };

  /* ═══ STOP ═══ */
  const stopEmergency = async () => {
    if (locationWatchRef.current) navigator.geolocation.clearWatch(locationWatchRef.current);
    if (ambulanceTimerRef.current) clearInterval(ambulanceTimerRef.current);
    if (websocketRef.current && websocketRef.current.readyState === WebSocket.OPEN) {
      websocketRef.current.send(JSON.stringify({ type: "end" }));
      websocketRef.current.close();
    }
    await fetch(`${API_BASE}/api/emergency/end?session_id=${sessionIdRef.current}`, {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    }).catch(() => {});

    setEmergencyActive(false);
    setStatus("EMERGENCY ENDED");
    setTimeout(() => navigate(-1), 2000);
  };

  /* ─── Timer ─── */
  useEffect(() => {
    if (!emergencyActive) return;
    timerRef.current = setInterval(() => setElapsedTime((p) => p + 1), 1000);
    return () => clearInterval(timerRef.current);
  }, [emergencyActive]);

  /* ─── Shake listener ─── */
  useEffect(() => {
    if (showAutoSoS) {
      window.addEventListener("devicemotion", handleShake);
      return () => window.removeEventListener("devicemotion", handleShake);
    }
  }, [showAutoSoS, handleShake]);

  /* ─── Cleanup ─── */
  useEffect(() => {
    return () => {
      if (locationWatchRef.current) navigator.geolocation.clearWatch(locationWatchRef.current);
      if (websocketRef.current) websocketRef.current.close();
      if (timerRef.current) clearInterval(timerRef.current);
      if (ambulanceTimerRef.current) clearInterval(ambulanceTimerRef.current);
    };
  }, []);

  const formatTime = (s) => {
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  };

  const mapCenter = location
    ? [location.latitude, location.longitude]
    : [17.385, 78.4867];

  const googleMapsEmbedUrl = location
    ? nearestHospital
      ? `https://www.google.com/maps/dir/?api=1&origin=${location.latitude},${location.longitude}&destination=${nearestHospital.latitude},${nearestHospital.longitude}&travelmode=driving&embed=true`
      : `https://www.google.com/maps?q=${location.latitude},${location.longitude}&z=15&output=embed`
    : null;

  /* ═══════════════════ RENDER ═══════════════════ */
  return (
    <div style={styles.page}>
      <style>{`
        @keyframes userPulse { 0%,100%{box-shadow:0 0 0 0 rgba(255,0,0,0.6)} 50%{box-shadow:0 0 0 20px rgba(255,0,0,0)} }
        @keyframes ambulancePulse { from{transform:scale(1)} to{transform:scale(1.15)} }
        @keyframes borderGlow { 0%,100%{border-color:#ff0000;box-shadow:0 0 20px rgba(255,0,0,0.5)} 50%{border-color:#ff6600;box-shadow:0 0 40px rgba(255,100,0,0.7)} }
        @keyframes slideUp { from{opacity:0;transform:translateY(20px)} to{opacity:1;transform:translateY(0)} }
        @keyframes progressStripe { 0%{background-position:0 0} 100%{background-position:40px 0} }
        .leaflet-container { background: #1a1a2e !important; }
      `}</style>

      {/* ─── Header ─── */}
      <div style={styles.header}>
        <h1 style={styles.title}>🚨 REAL-TIME EMERGENCY MODE 🚨</h1>
        <button onClick={() => navigate(-1)} style={styles.closeBtn}>✕</button>
      </div>

      {/* ─── Status Bar ─── */}
      <div style={{
        ...styles.statusBar,
        background: emergencyActive
          ? "linear-gradient(90deg, #ff0000, #ff4400, #ff0000)"
          : "linear-gradient(90deg, #333, #555, #333)",
        animation: emergencyActive ? "borderGlow 2s infinite" : "none",
      }}>
        <div style={styles.statusLeft}>
          <span style={{ fontSize: 28 }}>{emergencyActive ? "🔴" : "⚫"}</span>
          <div>
            <div style={styles.statusLabel}>
              {emergencyActive ? "EMERGENCY ACTIVE" : "Ready"}
            </div>
            <div style={styles.statusMsg}>{status}</div>
          </div>
        </div>
        <div style={styles.timer}>⏱️ {formatTime(elapsedTime)}</div>
      </div>

      {/* ─── Controls ─── */}
      <div style={styles.controls}>
        <button onClick={startEmergency} disabled={emergencyActive} style={{
          ...styles.btn, ...styles.btnSOS,
          opacity: emergencyActive ? 0.4 : 1,
        }}>
          🆘 START SOS
        </button>
        <button
          onClick={() => dispatchEmergency(hospitals, location)}
          disabled={!emergencyActive || dispatchStatus === "DISPATCHED" || dispatchStatus === "ARRIVED"}
          style={{
            ...styles.btn, ...styles.btnDispatch,
            opacity: (!emergencyActive || dispatchStatus === "DISPATCHED" || dispatchStatus === "ARRIVED") ? 0.4 : 1,
          }}
        >
          🚑 DISPATCH
        </button>
        <button onClick={stopEmergency} disabled={!emergencyActive} style={{
          ...styles.btn, ...styles.btnStop,
          opacity: !emergencyActive ? 0.4 : 1,
        }}>
          ⏹️ STOP
        </button>
      </div>

      {/* ═══ LIVE MAP ═══ */}
      <div style={styles.mapContainer}>
        <div style={styles.mapTitle}>
          🗺️ Live Emergency Map
          {ambulanceETA !== null && ambulanceETA > 0 && (
            <span style={styles.etaBadge}>🚑 ETA: {ambulanceETA} min</span>
          )}
          {dispatchStatus === "ARRIVED" && (
            <span style={{ ...styles.etaBadge, background: "#00cc44" }}>🚑 ARRIVED!</span>
          )}
        </div>
        <MapContainer
          center={mapCenter}
          zoom={14}
          style={{ height: "420px", width: "100%", borderRadius: "0 0 12px 12px" }}
          zoomControl={true}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/">OSM</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <MapUpdater center={mapCenter} zoom={14} />

          {/* User location */}
          {location && (
            <React.Fragment>
              <Circle
                center={[location.latitude, location.longitude]}
                radius={location.accuracy || 50}
                pathOptions={{ color: "#ff0000", fillColor: "#ff0000", fillOpacity: 0.15, weight: 1 }}
              />
              <Marker position={[location.latitude, location.longitude]} icon={userIcon}>
                <Popup>
                  <strong>📍 Your Location</strong><br />
                  Lat: {location.latitude.toFixed(5)}<br />
                  Lon: {location.longitude.toFixed(5)}<br />
                  Accuracy: ±{Math.round(location.accuracy || 0)}m
                </Popup>
              </Marker>
            </React.Fragment>
          )}

          {/* Hospital markers */}
          {hospitals.map((h, i) => (
            <Marker key={i} position={[h.latitude, h.longitude]} icon={hospitalIcon}>
              <Popup>
                <strong>🏥 {h.name}</strong><br />
                {h.address || ""}<br />
                📏 {h.distance_km} km away<br />
                {h.phone && h.phone !== "Not available" && (
                  <a href={`tel:${h.phone}`}>📞 {h.phone}</a>
                )}
              </Popup>
            </Marker>
          ))}

          {/* Ambulance marker & route */}
          {ambulancePos && (
            <React.Fragment>
              <Marker position={ambulancePos} icon={ambulanceIcon}>
                <Popup>
                  <strong>🚑 Ambulance</strong><br />
                  {nearestHospital && (
                    <span>From: <strong>{nearestHospital.name}</strong><br /></span>
                  )}
                  {ambulanceETA > 0 ? `ETA: ${ambulanceETA} min` : "ARRIVED!"}
                </Popup>
              </Marker>
              {ambulanceRoute.length > 1 && (
                <Polyline
                  positions={ambulanceRoute}
                  pathOptions={{ color: "#ff0000", weight: 4, opacity: 0.7, dashArray: "10, 8" }}
                />
              )}
              {location && (
                <Polyline
                  positions={[ambulancePos, [location.latitude, location.longitude]]}
                  pathOptions={{ color: "#ffaa00", weight: 2, opacity: 0.5, dashArray: "5, 10" }}
                />
              )}
            </React.Fragment>
          )}
        </MapContainer>
      </div>

      {googleMapsEmbedUrl && (
        <div style={styles.googleMapsWrapper}>
          <h3 style={{ margin: "0 0 10px", color: "#4da6ff" }}>🌍 Live Google Maps View</h3>
          <iframe
            title="Live Google Maps"
            src={googleMapsEmbedUrl}
            style={styles.googleMapsEmbed}
            loading="lazy"
          />
        </div>
      )}

      {/* ─── Ambulance Tracking Card ─── */}
      {dispatchStatus !== "PENDING" && (
        <div style={{
          ...styles.card,
          borderColor: dispatchStatus === "ARRIVED" ? "#00cc44" : "#ff6600",
          animation: "slideUp 0.4s ease-out",
        }}>
          <h3 style={{ margin: "0 0 12px", color: "#fff", fontSize: 18 }}>
            🚑 Ambulance Live Tracking
          </h3>

          {/* Hospital dispatch info */}
          {nearestHospital && (
            <div style={{
              background: "linear-gradient(135deg, rgba(0,102,255,0.15), rgba(0,204,68,0.10))",
              border: "1px solid #0066ff",
              borderRadius: 10,
              padding: "12px 16px",
              marginBottom: 14,
              display: "flex",
              alignItems: "center",
              gap: 14,
            }}>
              <div style={{ fontSize: 36 }}>🏥</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 11, color: "#88bbff", textTransform: "uppercase", letterSpacing: 1, marginBottom: 2 }}>
                  Ambulance Dispatched From
                </div>
                <div style={{ fontSize: 16, fontWeight: 800, color: "#fff" }}>
                  {nearestHospital.name}
                </div>
                {nearestHospital.address && nearestHospital.address !== "Address not available" && (
                  <div style={{ fontSize: 12, color: "#aaa", marginTop: 2 }}>📍 {nearestHospital.address}</div>
                )}
                <div style={{ display: "flex", gap: 10, marginTop: 8, flexWrap: "wrap", alignItems: "center" }}>
                  <span style={{ color: "#00ff88", fontWeight: 700, fontSize: 13 }}>📏 {nearestHospital.distance_km} km away</span>
                  {nearestHospital.phone && nearestHospital.phone !== "Not available" && (
                    <a href={`tel:${nearestHospital.phone}`} style={{
                      background: "#ff0000", color: "#fff", padding: "4px 12px",
                      borderRadius: 6, fontSize: 12, fontWeight: 700, textDecoration: "none",
                    }}>📞 {nearestHospital.phone}</a>
                  )}
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${nearestHospital.latitude},${nearestHospital.longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      background: "#0066ff", color: "#fff", padding: "4px 12px",
                      borderRadius: 6, fontSize: 12, fontWeight: 700, textDecoration: "none",
                    }}
                  >🗺️ Directions</a>
                </div>
              </div>
            </div>
          )}

          {/* Progress bar */}
          <div style={styles.progressOuter}>
            <div style={{
              ...styles.progressInner,
              width: `${Math.max(ambulanceProgress, 5)}%`,
              background: dispatchStatus === "ARRIVED"
                ? "#00cc44"
                : "repeating-linear-gradient(45deg, #ff4400, #ff4400 10px, #ff6600 10px, #ff6600 20px)",
              backgroundSize: "40px 40px",
              animation: dispatchStatus !== "ARRIVED" ? "progressStripe 1s linear infinite" : "none",
            }}>
              <span style={{ fontSize: 12, fontWeight: 700 }}>
                {ambulanceProgress}%
              </span>
            </div>
          </div>

          <div style={styles.trackingGrid}>
            <div style={styles.trackingItem}>
              <span style={styles.trackingLabel}>Status</span>
              <span style={{
                ...styles.trackingValue,
                color: dispatchStatus === "ARRIVED" ? "#00ff44" : "#ffaa00",
              }}>
                {dispatchStatus === "DISPATCHING" && "⏳ Dispatching..."}
                {dispatchStatus === "DISPATCHED" && "🚑 On the way!"}
                {dispatchStatus === "ARRIVED" && "✅ ARRIVED!"}
                {dispatchStatus === "FAILED" && "❌ Failed"}
              </span>
            </div>
            <div style={styles.trackingItem}>
              <span style={styles.trackingLabel}>ETA</span>
              <span style={styles.trackingValue}>
                {ambulanceETA !== null ? (ambulanceETA > 0 ? `${ambulanceETA} min` : "HERE!") : "--"}
              </span>
            </div>
            <div style={styles.trackingItem}>
              <span style={styles.trackingLabel}>Progress</span>
              <span style={styles.trackingValue}>{ambulanceProgress}%</span>
            </div>
            {nearestHospital && (
              <div style={styles.trackingItem}>
                <span style={styles.trackingLabel}>From Hospital</span>
                <span style={{ ...styles.trackingValue, fontSize: 13 }}>{nearestHospital.name}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ─── Location + Dispatch Row ─── */}
      <div style={styles.cardRow}>
        {location && (
          <div style={{ ...styles.card, flex: 1, borderColor: "#0066ff" }}>
            <h3 style={{ margin: "0 0 10px", color: "#4da6ff" }}>📍 Your Live Location</h3>
            <p style={styles.mono}>Lat: {location.latitude.toFixed(6)}</p>
            <p style={styles.mono}>Lon: {location.longitude.toFixed(6)}</p>
            <p style={styles.mono}>Accuracy: ±{Math.round(location.accuracy || 0)}m</p>
            <a
              href={`https://www.google.com/maps?q=${location.latitude},${location.longitude}`}
              target="_blank"
              rel="noopener noreferrer"
              style={styles.mapsBtn}
            >
              🗺️ Open in Google Maps
            </a>
          </div>
        )}

        <div style={{
          ...styles.card, flex: 1,
          borderColor: dispatchStatus === "DISPATCHED" || dispatchStatus === "ARRIVED" ? "#00cc44" : "#ff6600",
        }}>
          <h3 style={{ margin: "0 0 10px", color: "#ffaa00" }}>🚑 Dispatch Status</h3>
          <p style={{
            fontSize: 16, fontWeight: 700,
            color: dispatchStatus === "DISPATCHED" || dispatchStatus === "ARRIVED" ? "#00ff44" : "#ffaa00",
          }}>
            {dispatchStatus === "PENDING" && "⏳ Waiting to dispatch..."}
            {dispatchStatus === "DISPATCHING" && "⏳ Finding nearest hospital..."}
            {dispatchStatus === "DISPATCHED" && "✅ Ambulance dispatched & tracking!"}
            {dispatchStatus === "ARRIVED" && "🎉 Ambulance has ARRIVED!"}
            {dispatchStatus === "FAILED" && "❌ Dispatch failed — retry"}
          </p>
          {nearestHospital && (dispatchStatus === "DISPATCHED" || dispatchStatus === "ARRIVED") && (
            <div style={{
              marginTop: 10,
              padding: "10px 14px",
              background: "rgba(0,102,255,0.12)",
              border: "1px solid rgba(0,102,255,0.3)",
              borderRadius: 8,
            }}>
              <div style={{ fontSize: 11, color: "#88bbff", textTransform: "uppercase", letterSpacing: 1 }}>
                Ambulance From
              </div>
              <div style={{ fontSize: 15, fontWeight: 700, color: "#fff", marginTop: 2 }}>
                🏥 {nearestHospital.name}
              </div>
              <div style={{ fontSize: 12, color: "#aaa", marginTop: 2 }}>
                📏 {nearestHospital.distance_km} km away
                {nearestHospital.phone && nearestHospital.phone !== "Not available" && (
                  <span> &nbsp;|&nbsp; 📞 {nearestHospital.phone}</span>
                )}
              </div>
            </div>
          )}
          {smsSent && <p style={{ color: "#00cc88", fontSize: 13, marginTop: 8 }}>📱 Emergency SMS sent to contacts</p>}
        </div>
      </div>

      {/* ─── Hospitals List ─── */}
      {hospitals.length > 0 && (
        <div style={{ ...styles.card, borderColor: "#0066ff" }}>
          <h3 style={{ margin: "0 0 15px", color: "#4da6ff" }}>
            🏥 Nearby Hospitals ({hospitals.length})
          </h3>
          <div style={styles.hospitalGrid}>
            {hospitals.map((h, i) => (
              <div key={i} style={{
                ...styles.hospitalCard,
                borderColor: i === 0 ? "#00cc44" : "#333",
              }}>
                {i === 0 && <div style={styles.nearestBadge}>NEAREST</div>}
                <h4 style={{ margin: "0 0 6px", color: "#fff", fontSize: 14 }}>{h.name}</h4>
                <p style={{ margin: "2px 0", fontSize: 12, color: "#aaa" }}>
                  {h.address || "Address not available"}
                </p>
                <p style={{ margin: "4px 0", color: "#00ff88", fontWeight: 700, fontSize: 13 }}>
                  📏 {h.distance_km} km away
                </p>
                <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
                  {h.phone && h.phone !== "Not available" && (
                    <a href={`tel:${h.phone}`} style={{ ...styles.smallBtn, background: "#ff0000" }}>
                      📞 Call
                    </a>
                  )}
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${h.latitude},${h.longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ ...styles.smallBtn, background: "#0066ff" }}
                  >
                    🗺️ Directions
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ─── Settings Row ─── */}
      <div style={styles.cardRow}>
        <div style={{ ...styles.card, flex: 1, borderColor: "#9933ff" }}>
          <h3 style={{ margin: "0 0 10px", color: "#cc99ff" }}>🤖 Auto-SOS Settings</h3>
          <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer", color: "#ddd" }}>
            <input
              type="checkbox"
              checked={showAutoSoS}
              onChange={(e) => setShowAutoSoS(e.target.checked)}
              style={{ width: 18, height: 18 }}
            />
            Enable Shake Detection (shake 3x for auto SOS)
          </label>
          <div style={{ marginTop: 12 }}>
            <label style={{ color: "#aaa", fontSize: 13 }}>Sensitivity: {shakeSensitivity}g</label>
            <input
              type="range"
              min="5"
              max="50"
              value={shakeSensitivity}
              onChange={(e) => setShakeSensitivity(parseInt(e.target.value))}
              disabled={!showAutoSoS}
              style={{ width: "100%", marginTop: 6 }}
            />
          </div>
        </div>

        <div style={{ ...styles.card, flex: 1, borderColor: "#22c55e" }}>
          <h3 style={{ margin: "0 0 10px", color: "#4ade80" }}>ℹ️ Active Features</h3>
          {[
            "Live interactive map",
            "Real-time ambulance tracking",
            "Nearest hospital dispatch",
            "Live location streaming",
            "Emergency SMS alerts",
            "Shake detection for SOS",
          ].map((f, i) => (
            <div key={i} style={{
              padding: "6px 0",
              color: "#b1f0d8",
              fontSize: 13,
              borderBottom: "1px solid rgba(74,222,128,0.15)",
            }}>
              ✅ {f}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

/* ═══════════════════ STYLES ═══════════════════ */
const styles = {
  page: {
    minHeight: "100vh",
    background: "linear-gradient(135deg, #1a0033 0%, #330000 50%, #1a0033 100%)",
    color: "#fff",
    padding: "16px",
    fontFamily: "'Inter', system-ui, sans-serif",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
    paddingBottom: 12,
    borderBottom: "2px solid #ff0000",
  },
  title: {
    fontSize: 22,
    fontWeight: 800,
    background: "linear-gradient(90deg, #ff0000, #ff6600)",
    WebkitBackgroundClip: "text",
    WebkitTextFillColor: "transparent",
    margin: 0,
  },
  closeBtn: {
    background: "#ff0000",
    color: "#fff",
    border: "none",
    width: 36,
    height: 36,
    borderRadius: "50%",
    fontSize: 20,
    cursor: "pointer",
    fontWeight: 700,
  },
  statusBar: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "14px 20px",
    borderRadius: 12,
    marginBottom: 16,
    border: "2px solid #ff0000",
  },
  statusLeft: {
    display: "flex",
    alignItems: "center",
    gap: 12,
  },
  statusLabel: {
    fontSize: 18,
    fontWeight: 800,
    color: "#fff",
  },
  statusMsg: {
    fontSize: 13,
    color: "#ffcc00",
    marginTop: 2,
  },
  timer: {
    fontSize: 32,
    fontWeight: 800,
    color: "#00ff00",
    fontFamily: "'Courier New', monospace",
  },
  controls: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr 1fr",
    gap: 12,
    marginBottom: 16,
  },
  btn: {
    padding: "14px",
    border: "none",
    borderRadius: 10,
    fontSize: 15,
    fontWeight: 800,
    cursor: "pointer",
    color: "#fff",
    transition: "all 0.3s",
  },
  btnSOS: { background: "linear-gradient(135deg, #ff0000, #cc0000)" },
  btnDispatch: { background: "linear-gradient(135deg, #00aa00, #008800)" },
  btnStop: { background: "linear-gradient(135deg, #ff6600, #cc5500)" },
  mapContainer: {
    borderRadius: 12,
    overflow: "hidden",
    border: "2px solid #ff4400",
    marginBottom: 16,
    background: "#111",
  },
  googleMapsWrapper: {
    marginTop: 16,
    marginBottom: 24,
    borderRadius: 16,
    overflow: "hidden",
    border: "2px solid rgba(77, 170, 255, 0.25)",
    background: "#000",
  },
  googleMapsEmbed: {
    width: "100%",
    minHeight: 320,
    border: "none",
  },
  mapTitle: {
    background: "linear-gradient(90deg, #1a1a2e, #16213e)",
    padding: "10px 16px",
    fontSize: 15,
    fontWeight: 700,
    color: "#fff",
    display: "flex",
    alignItems: "center",
    gap: 12,
  },
  etaBadge: {
    background: "#ff4400",
    padding: "3px 10px",
    borderRadius: 20,
    fontSize: 12,
    fontWeight: 800,
    color: "#fff",
  },
  card: {
    background: "rgba(0,0,0,0.7)",
    border: "2px solid #444",
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  cardRow: {
    display: "flex",
    gap: 16,
    marginBottom: 0,
    flexWrap: "wrap",
  },
  mono: {
    fontFamily: "'Courier New', monospace",
    margin: "4px 0",
    fontSize: 13,
    color: "#ccc",
  },
  mapsBtn: {
    display: "inline-block",
    marginTop: 10,
    padding: "8px 16px",
    background: "#0066ff",
    color: "#fff",
    textDecoration: "none",
    borderRadius: 6,
    fontSize: 13,
    fontWeight: 600,
  },
  progressOuter: {
    height: 28,
    background: "#222",
    borderRadius: 14,
    overflow: "hidden",
    marginBottom: 14,
    border: "1px solid #444",
  },
  progressInner: {
    height: "100%",
    borderRadius: 14,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    color: "#fff",
    transition: "width 1s ease",
    minWidth: 30,
  },
  trackingGrid: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: 10,
  },
  trackingItem: {
    background: "rgba(255,255,255,0.05)",
    borderRadius: 8,
    padding: "8px 12px",
  },
  trackingLabel: {
    fontSize: 11,
    color: "#888",
    textTransform: "uppercase",
    letterSpacing: 1,
    display: "block",
  },
  trackingValue: {
    fontSize: 16,
    fontWeight: 700,
    color: "#fff",
    display: "block",
    marginTop: 2,
  },
  hospitalGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))",
    gap: 12,
  },
  hospitalCard: {
    background: "rgba(255,255,255,0.05)",
    border: "1px solid #333",
    borderRadius: 10,
    padding: 12,
    position: "relative",
  },
  nearestBadge: {
    position: "absolute",
    top: -8,
    right: 10,
    background: "#00cc44",
    color: "#000",
    fontSize: 10,
    fontWeight: 800,
    padding: "2px 8px",
    borderRadius: 10,
  },
  smallBtn: {
    display: "inline-block",
    padding: "6px 12px",
    borderRadius: 6,
    color: "#fff",
    textDecoration: "none",
    fontSize: 12,
    fontWeight: 600,
  },
};

export default RealtimeEmergency;
