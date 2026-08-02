import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import api from "./api";

const API_BASE = process.env.REACT_APP_API_URL || "http://localhost:8000";

const COUNTDOWN_SECONDS = 5;

const DEFAULT_EMERGENCY_MAP = {
  IN: [
    { label: "National Emergency", number: "112", description: "All-in-one emergency" },
    { label: "Ambulance", number: "108", description: "Medical emergency" },
    { label: "Police", number: "100", description: "Police" },
    { label: "Fire", number: "101", description: "Fire" },
  ],
  US: [{ label: "Emergency", number: "911", description: "Police, fire, ambulance" }],
  GB: [
    { label: "Emergency", number: "999", description: "Police, fire, ambulance" },
    { label: "Emergency (EU)", number: "112", description: "EU emergency" },
  ],
  EU: [{ label: "Emergency", number: "112", description: "EU emergency" }],
};

export default function EmergencyMode() {
  const location = useLocation();
  const navigate = useNavigate();
  const [countdown, setCountdown] = useState(COUNTDOWN_SECONDS);
  const [emergencyActive, setEmergencyActive] = useState(false);
  const [status, setStatus] = useState("Preparing emergency mode...");
  const [userLocation, setUserLocation] = useState(null);
  const [emergencyContacts, setEmergencyContacts] = useState({});
  const [nearestHospitals, setNearestHospitals] = useState([]);
  const [loadingHospitals, setLoadingHospitals] = useState(false);
  const [broadcasting, setBroadcasting] = useState(false);
  const [familyContacts, setFamilyContacts] = useState([]);
  const [newContact, setNewContact] = useState({ name: "", phone: "" });
  const [consent, setConsent] = useState(false);
  const [triageSummary, setTriageSummary] = useState(location.state?.triageSummary || "");
  const [lastSmsPayload, setLastSmsPayload] = useState(null);
  const [lastSmsResponse, setLastSmsResponse] = useState(null);
  const [verifyContact, setVerifyContact] = useState(null);
  const [verifyCode, setVerifyCode] = useState("");
  const [verifyStatus, setVerifyStatus] = useState("");

  const locationWatchIdRef = useRef(null);
  const sessionIdRef = useRef(null);
  const refreshTimerRef = useRef(null);
  const countdownTimerRef = useRef(null);
  const lastLogRef = useRef(0);
  const autoAddRef = useRef(false);
  const websocketRef = useRef(null);
  const shakeCountRef = useRef(0);
  const lastShakeRef = useRef(Date.now());
  const [dispatchedHospital, setDispatchedHospital] = useState(null);
  const [shakeSensitivity, setShakeSensitivity] = useState(15);
  const [shakeEnabled, setShakeEnabled] = useState(true);

  const localNumbers = useMemo(() => {
    const locale = navigator.language || "";
    const countryCode = locale.split("-")[1] || "";
    return DEFAULT_EMERGENCY_MAP[countryCode] || DEFAULT_EMERGENCY_MAP.EU;
  }, []);

  const shareLink = userLocation
    ? `https://www.google.com/maps?q=${userLocation.latitude},${userLocation.longitude}`
    : "";

  const composedMessage = useMemo(() => {
    const summary = triageSummary.trim();
    const locationText = shareLink ? `Location: ${shareLink}` : "";

    if (summary && locationText) return `${summary} ${locationText}`;
    if (summary) return summary;
    if (locationText) return `Emergency! My live location: ${shareLink}`;
    return "Emergency! Please call me back urgently.";
  }, [triageSummary, shareLink]);

  // Commented out unused primarySmsMessage variable
  // const primarySmsMessage = composedMessage;
  // Commented out unused primarySmsLink variable
  // const primarySmsLink = familyContacts[0]?.phone
  //   ? `sms:${familyContacts[0].phone}?&body=${encodeURIComponent(primarySmsMessage)}`
  //   : "";

  const playSosTone = () => {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;

      const audioContext = new AudioContext();
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();

      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(880, audioContext.currentTime);
      gainNode.gain.setValueAtTime(0.001, audioContext.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.2, audioContext.currentTime + 0.05);
      gainNode.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + 0.35);

      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);
      oscillator.start();
      oscillator.stop(audioContext.currentTime + 0.4);
      oscillator.onended = () => audioContext.close();
    } catch (error) {
      console.warn("Audio playback failed:", error);
    }
  };

  // Connect WebSocket for real-time location streaming
  const connectWebSocket = (initialLocation) => {
    const clientId = sessionIdRef.current;
    if (!clientId) {
      console.warn("WebSocket skipped: no emergency session ID available.");
      return;
    }

    try {
      const wsHost = API_BASE.replace(/^http/, "ws");
      const wsUrl = `${wsHost}/api/emergency/ws/${clientId}`;
      websocketRef.current = new WebSocket(wsUrl);

      websocketRef.current.onopen = () => {
        console.log("✅ WebSocket connected for real-time tracking");
        setStatus("WebSocket connected — streaming live location.");

        setTimeout(() => {
          if (websocketRef.current && websocketRef.current.readyState === WebSocket.OPEN) {
            websocketRef.current.send(JSON.stringify({
              type: "location_update",
              location: initialLocation,
            }));
          }
        }, 100);
      };

      websocketRef.current.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          console.log("📡 WebSocket message:", data);

          if (data.type === "location_update" && data.hospitals) {
            setNearestHospitals(data.hospitals || []);
          }

          if (data.type === "dispatch_confirmed") {
            setStatus("🚑 Ambulance Dispatched!");
          }

          if (data.type === "emergency_ended") {
            setStatus("Emergency session ended.");
          }
        } catch (e) {
          console.error("WebSocket parse error:", e);
        }
      };

      websocketRef.current.onerror = (error) => {
        console.error("❌ WebSocket error:", error);
        setStatus("WebSocket connection error.");
      };

      websocketRef.current.onclose = () => {
        console.log("🔌 WebSocket disconnected");
      };
    } catch (error) {
      console.error("WebSocket connection failed:", error);
      setStatus("Failed to connect real-time stream.");
    }
  };

  // Auto-dispatch emergency to nearest hospital
  const dispatchEmergency = async () => {
    if (!userLocation) {
      setStatus("Location required for dispatch");
      return;
    }

    try {
      const response = await fetch(`${API_BASE}/api/emergency/dispatch`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("symptocare_token")}`,
        },
        body: JSON.stringify({
          latitude: userLocation.latitude,
          longitude: userLocation.longitude
        })
      });

      if (response.ok) {
        const data = await response.json();
        const hospital = data.nearest_hospitals?.[0] || null;
        setDispatchedHospital(hospital);
        if (hospital) {
          setStatus(`🚑 Dispatched! Ambulance from ${hospital.name} on the way (${hospital.distance_km?.toFixed(2) ?? "?"}km)`);
        } else {
          setStatus("🚑 Dispatched! Waiting for hospital assignment.");
        }
        playSosTone();
      } else {
        setStatus("Unable to dispatch emergency");
      }
    } catch (error) {
      console.error("Dispatch error:", error);
      setStatus("Dispatch failed. Please call hospital directly.");
    }
  };

  const fetchEmergencyFacilities = useCallback(async (coords) => {
    const locationToUse = coords || userLocation;
    if (!locationToUse) return;

    setLoadingHospitals(true);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000);

    try {
      const response = await fetch(
        `${API_BASE}/api/hospitals/emergency?latitude=${locationToUse.latitude}&longitude=${locationToUse.longitude}`,
        {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("symptocare_token")}`,
          },
          signal: controller.signal,
        }
      );

      if (response.ok) {
        const data = await response.json();
        setNearestHospitals(data.nearest_hospitals || []);
        setEmergencyContacts(data.emergency_contacts || {});
      } else {
        setStatus("Emergency data unavailable. Showing last results.");
      }
    } catch (error) {
      console.error("Error fetching emergency facilities:", error);
      if (error.name === "AbortError") {
        setStatus("Emergency request timed out.");
      } else {
        setStatus("Unable to reach the server. Showing last results.");
      }
    } finally {
      clearTimeout(timeoutId);
      setLoadingHospitals(false);
    }
  }, [userLocation]);

  const logLocation = useCallback(async (coords) => {
    if (!coords) return;
    const now = Date.now();
    if (now - lastLogRef.current < 5000) return;
    lastLogRef.current = now;

    try {
      await api.emergencyAPI.logLocation({
        latitude: coords.latitude,
        longitude: coords.longitude,
        accuracy_m: coords.accuracy_m,
        speed_mps: coords.speed_mps,
        heading_deg: coords.heading_deg,
        source: "browser",
      });
    } catch (error) {
      console.error("Error logging location:", error);
    }
  }, []);

  const startEmergency = useCallback(() => {
    if (emergencyActive) return;

    playSosTone();
    setEmergencyActive(true);
    setStatus("Emergency mode active. Sharing live location.");

    if (navigator.geolocation) {
      if (locationWatchIdRef.current !== null) {
        navigator.geolocation.clearWatch(locationWatchIdRef.current);
      }

      // Get initial location and connect WebSocket
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const initialLocation = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy_m: position.coords.accuracy,
            speed_mps: position.coords.speed,
            heading_deg: position.coords.heading,
          };

          setUserLocation(initialLocation);
          fetchEmergencyFacilities(initialLocation);

          try {
            const response = await fetch(`${API_BASE}/api/emergency/start`, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                ...(localStorage.getItem("symptocare_token") ? { Authorization: `Bearer ${localStorage.getItem("symptocare_token")}` } : {}),
              },
              body: JSON.stringify({ location: initialLocation, symptoms: triageSummary || "" }),
            });

            if (response.ok) {
              const data = await response.json();
              sessionIdRef.current = data.session_id;
              connectWebSocket(initialLocation);
            } else {
              const errorData = await response.json().catch(() => ({}));
              console.error("Emergency start failed", response.status, errorData);
              setStatus("Unable to begin emergency session. Please try again.");
            }
          } catch (error) {
            console.error("Start emergency session request failed:", error);
            setStatus("Unable to begin emergency session. Please try again.");
          }
        },
        (error) => {
          console.error("Initial location error:", error);
          setStatus("Unable to access live location. Please allow GPS.");
        }
      );

      locationWatchIdRef.current = navigator.geolocation.watchPosition(
        (position) => {
          const nextLocation = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy_m: position.coords.accuracy,
            speed_mps: position.coords.speed,
            heading_deg: position.coords.heading,
          };
          setUserLocation(nextLocation);
          fetchEmergencyFacilities(nextLocation);
          logLocation(nextLocation);
          
          // Send location via WebSocket if connected
          if (websocketRef.current && websocketRef.current.readyState === WebSocket.OPEN) {
            websocketRef.current.send(JSON.stringify({
              type: "location_update",
              location: nextLocation
            }));
          }
        },
        (error) => {
          console.error("Live location error:", error);
          setStatus("Unable to access live location. Please allow GPS.");
        },
        {
          enableHighAccuracy: true,
          maximumAge: 5000,
          timeout: 15000,
        }
      );
    } else {
      setStatus("Live location not supported in this browser.");
    }
  }, [emergencyActive, fetchEmergencyFacilities, logLocation]);

  // Shake detection for hands-free SOS activation
  const handleShake = useCallback((event) => {
    if (!shakeEnabled) return;
    
    const { x, y, z } = event.acceleration;
    if (!x || !y || !z) return;
    
    const acceleration = Math.sqrt(x * x + y * y + z * z);

    if (acceleration > shakeSensitivity) {
      const now = Date.now();
      if (now - lastShakeRef.current > 500) {
        shakeCountRef.current++;
        lastShakeRef.current = now;

        if (shakeCountRef.current >= 3) {
          console.log("🚨 Auto-SOS triggered by device shake!");
          if (!emergencyActive) {
            startEmergency();
          }
          shakeCountRef.current = 0;
        }
      }
    }
  }, [shakeEnabled, shakeSensitivity, emergencyActive, startEmergency]);

  const stopEmergency = () => {
    setEmergencyActive(false);
    setStatus("Emergency mode stopped.");
    
    if (locationWatchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(locationWatchIdRef.current);
      locationWatchIdRef.current = null;
    }
    if (refreshTimerRef.current) {
      clearInterval(refreshTimerRef.current);
      refreshTimerRef.current = null;
    }
    
    // Close WebSocket connection
    if (websocketRef.current && websocketRef.current.readyState === WebSocket.OPEN) {
      websocketRef.current.close();
      websocketRef.current = null;
    }
  };

  const handleShare = async () => {
    if (!composedMessage) return;
    if (navigator.share) {
      try {
        await navigator.share({
          title: "Emergency Location",
          text: composedMessage,
          url: shareLink || undefined,
        });
        setStatus("Location shared successfully.");
        return;
      } catch (error) {
        console.warn("Share failed:", error);
      }
    }

    if (navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(composedMessage);
        setStatus("Location copied to clipboard.");
      } catch (error) {
        console.warn("Clipboard failed:", error);
      }
    }
  };

  const handleCopySummary = async () => {
    const summary = triageSummary.trim();
    if (!summary) {
      setStatus("Add a triage summary to copy.");
      return;
    }
    if (!navigator.clipboard) {
      setStatus("Clipboard not available in this browser.");
      return;
    }
    try {
      await navigator.clipboard.writeText(summary);
      setStatus("Triage summary copied.");
    } catch (error) {
      setStatus("Unable to copy summary.");
    }
  };

  const handleAddContact = (event) => {
    event.preventDefault();
    if (!newContact.name.trim() || !newContact.phone.trim()) return;

    api.emergencyAPI
      .addContact({
        name: newContact.name.trim(),
        phone: newContact.phone.trim(),
      })
      .then((created) => {
        setFamilyContacts((prev) => [created, ...prev]);
        setNewContact({ name: "", phone: "" });
      })
      .catch((error) => {
        setStatus(error.message || "Unable to save contact.");
      });
  };

  const handleRemoveContact = (id) => {
    api.emergencyAPI
      .deleteContact(id)
      .then(() => {
        setFamilyContacts((prev) => prev.filter((contact) => contact.id !== id));
      })
      .catch((error) => {
        setStatus(error.message || "Unable to remove contact.");
      });
  };

  const addPrimaryContact = () => {
    api.emergencyAPI
      .addContact({ name: "Primary Contact", phone: "9490139354" })
      .then((created) => {
        setFamilyContacts((prev) => [created, ...prev]);
        setStatus("Primary contact added.");
      })
      .catch((error) => {
        setStatus(error.message || "Unable to add primary contact.");
      });
  };

  const startVerification = (contact) => {
    setVerifyContact(contact);
    setVerifyCode("");
    setVerifyStatus("Sending verification code...");
    api.emergencyAPI
      .startContactVerification(contact.id)
      .then(() => {
        setVerifyStatus("Verification code sent via SMS.");
      })
      .catch((error) => {
        setVerifyStatus(error.message || "Unable to send verification code.");
      });
  };

  const confirmVerification = () => {
    if (!verifyContact || !verifyCode.trim()) return;
    setVerifyStatus("Verifying...");
    api.emergencyAPI
      .confirmContactVerification(verifyContact.id, verifyCode.trim())
      .then((response) => {
        if (response.verified) {
          setFamilyContacts((prev) =>
            prev.map((contact) =>
              contact.id === verifyContact.id ? { ...contact, verified: true } : contact
            )
          );
          setVerifyStatus("Contact verified successfully.");
        } else {
          setVerifyStatus("Code not approved. Please try again.");
        }
      })
      .catch((error) => {
        setVerifyStatus(error.message || "Unable to verify contact.");
      });
  };

  const broadcastSms = async () => {
    if (!composedMessage || familyContacts.length === 0) {
      setStatus("Add contacts to notify.");
      return;
    }
    if (!consent) {
      setStatus("Consent is required to send SMS alerts.");
      return;
    }

    const verifiedContacts = familyContacts.filter((contact) => contact.verified);
    if (verifiedContacts.length === 0) {
      setStatus("Verify at least one contact before sending SMS alerts.");
      return;
    }

    const payload = {
      message: composedMessage,
      contacts: verifiedContacts.map((contact) => ({
        name: contact.name,
        phone: contact.phone,
      })),
      consent,
    };

    setBroadcasting(true);
    setLastSmsPayload(payload);
    try {
      const response = await api.emergencyAPI.broadcastSms(payload);
      setLastSmsResponse(response);

      setStatus(`SMS sent: ${response.sent}, failed: ${response.failed}.`);
    } catch (error) {
      setStatus(error.message || "Unable to send SMS.");
    } finally {
      setBroadcasting(false);
    }
  };

  const sendSingleSms = async (contact) => {
    if (!contact) {
      setStatus("Add a contact to send SMS alerts.");
      return;
    }
    if (!consent) {
      setStatus("Consent is required to send SMS alerts.");
      return;
    }
    if (!contact.verified) {
      setStatus("Verify this contact before sending SMS alerts.");
      return;
    }

    const payload = {
      message: composedMessage,
      contacts: [{ name: contact.name, phone: contact.phone }],
      consent,
    };

    setBroadcasting(true);
    setLastSmsPayload(payload);
    try {
      const response = await api.emergencyAPI.broadcastSms(payload);
      setLastSmsResponse(response);
      setStatus(`SMS sent: ${response.sent}, failed: ${response.failed}.`);
    } catch (error) {
      setStatus(error.message || "Unable to send SMS.");
    } finally {
      setBroadcasting(false);
    }
  };


  useEffect(() => {
    countdownTimerRef.current = setInterval(() => {
      setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => {
      if (countdownTimerRef.current) {
        clearInterval(countdownTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    api.emergencyAPI
      .listContacts()
      .then((data) => {
        const contacts = data.contacts || [];
        setFamilyContacts(contacts);
        if (!autoAddRef.current && contacts.length === 0) {
          autoAddRef.current = true;
          addPrimaryContact();
        }
      })
      .catch((error) => {
        setStatus(error.message || "Unable to load contacts.");
      });
  }, []);

  useEffect(() => {
    if (countdown === 0 && !emergencyActive) {
      startEmergency();
    }
  }, [countdown, emergencyActive, startEmergency]);

  useEffect(() => {
    if (!emergencyActive) return;

    refreshTimerRef.current = setInterval(() => {
      fetchEmergencyFacilities();
    }, 20000);

    return () => {
      if (refreshTimerRef.current) {
        clearInterval(refreshTimerRef.current);
      }
    };
  }, [emergencyActive, fetchEmergencyFacilities]);

  useEffect(() => {
    return () => {
      if (locationWatchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(locationWatchIdRef.current);
      }
      if (refreshTimerRef.current) {
        clearInterval(refreshTimerRef.current);
      }
      if (countdownTimerRef.current) {
        clearInterval(countdownTimerRef.current);
      }
      if (websocketRef.current) {
        websocketRef.current.close();
      }
    };
  }, []);

  // Shake detection effect
  useEffect(() => {
    if (!shakeEnabled) return;

    const handleDeviceMotion = (event) => {
      if (event.acceleration) {
        handleShake(event);
      }
    };

    if (window.DeviceMotionEvent) {
      window.addEventListener("devicemotion", handleDeviceMotion);
      return () => window.removeEventListener("devicemotion", handleDeviceMotion);
    }
  }, [shakeEnabled, handleShake]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-red-950 to-slate-900 text-white">
      <div className="absolute inset-0 opacity-15 bg-[radial-gradient(circle_at_top,_rgba(255,255,255,0.2),_transparent_55%)]" />
      <div className="relative z-10 flex flex-col min-h-screen">
        <header className="flex items-center justify-between px-6 py-4">
          <Link to="/" className="text-sm uppercase tracking-[0.3em] text-red-200">
            SymptoCare
          </Link>
          <button
            onClick={() => navigate(-1)}
            className="text-sm font-semibold text-red-200 hover:text-white"
          >
            Exit
          </button>
        </header>

        <main className="flex-1 px-6 pb-8">
          <section className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-[1.2fr_0.8fr] gap-8">
            <div className="space-y-6">
              <div className="bg-red-600/20 border border-red-400/40 rounded-3xl p-8 shadow-2xl">
                <div className="flex items-start justify-between gap-6">
                  <div>
                    <p className="uppercase tracking-[0.4em] text-red-200 text-xs">Emergency Mode</p>
                    <h1 className="text-4xl sm:text-5xl font-black mt-3">One tap SOS</h1>
                    <p className="text-red-100 mt-3 text-sm sm:text-base">
                      We will send your live location, highlight nearby emergency care, and help you reach family fast.
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs uppercase text-red-200">Countdown</p>
                    <p className="text-5xl font-black text-white mt-2">{countdown}s</p>
                  </div>
                </div>

                <div className="mt-6 flex flex-wrap gap-3">
                  <button
                    onClick={startEmergency}
                    className="px-6 py-3 bg-red-600 text-white font-bold rounded-2xl shadow-lg hover:bg-red-500"
                  >
                    🔊 Activate SOS
                  </button>
                  <button
                    onClick={dispatchEmergency}
                    disabled={!emergencyActive || !userLocation || dispatchedHospital}
                    className={`px-6 py-3 text-white font-semibold rounded-2xl ${
                      emergencyActive && userLocation && !dispatchedHospital ? "bg-green-600 hover:bg-green-500" : "bg-white/10 text-red-100"
                    }`}
                  >
                    🚑 DISPATCH
                  </button>
                  <button
                    onClick={() => sendSingleSms(familyContacts[0])}
                    disabled={!familyContacts[0] || broadcasting}
                    className={`px-6 py-3 text-white font-semibold rounded-2xl ${
                      familyContacts[0] ? "bg-emerald-600 hover:bg-emerald-500" : "bg-white/10 text-red-100"
                    }`}
                  >
                    SMS Primary Contact
                  </button>
                  <button
                    onClick={stopEmergency}
                    className="px-6 py-3 bg-white/10 text-white font-semibold rounded-2xl hover:bg-white/20"
                  >
                    🛑 Stop
                  </button>
                  <button
                    onClick={handleShare}
                    className="px-6 py-3 bg-blue-600 text-white font-semibold rounded-2xl hover:bg-blue-500"
                    disabled={!composedMessage}
                  >
                    Share Location
                  </button>
                </div>

                <div className="mt-5 text-sm text-red-200">{status}</div>
                {shareLink && (
                  <a
                    href={shareLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-block text-xs text-red-100 underline break-all"
                  >
                    {shareLink}
                  </a>
                )}
                
                {dispatchedHospital && (
                  <div className="mt-4 p-4 bg-green-600/30 border border-green-400/50 rounded-2xl">
                    <p className="text-sm font-bold text-green-200">🚑 Ambulance Dispatched!</p>
                    <p className="text-xs text-green-100 mt-1">
                      {dispatchedHospital.name} - {dispatchedHospital.distance?.toFixed(2)}km away
                    </p>
                    {dispatchedHospital.phone && (
                      <a href={`tel:${dispatchedHospital.phone}`} className="text-xs text-green-300 underline mt-2 inline-block">
                        📞 {dispatchedHospital.phone}
                      </a>
                    )}
                  </div>
                )}
              </div>

              {/* Real-Time Features Display */}
              <div className="bg-gradient-to-br from-green-600/20 to-emerald-600/20 border border-green-400/40 rounded-3xl p-6">
                <h2 className="text-lg font-bold text-green-200 flex items-center gap-2">
                  📡 Real-Time Emergency Features
                </h2>
                <ul className="mt-4 space-y-3 text-sm">
                  <li className="flex items-start gap-3">
                    <span className="text-green-400 text-lg">✓</span>
                    <span>📍 Live location streaming via WebSocket</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="text-green-400 text-lg">✓</span>
                    <span>🚑 Auto-dispatch to nearest hospital</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="text-green-400 text-lg">✓</span>
                    <span>📱 Real-time ambulance tracking</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="text-green-400 text-lg">✓</span>
                    <span>🤳 Shake detection for hands-free activation</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="text-green-400 text-lg">✓</span>
                    <span>🔄 Continuous location updates</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="text-green-400 text-lg">✓</span>
                    <span>⏱️ Emergency status monitoring</span>
                  </li>
                </ul>
                <div className="mt-4 p-3 bg-white/5 rounded-xl">
                  <label className="flex items-center gap-3">
                    <input 
                      type="checkbox" 
                      checked={shakeEnabled}
                      onChange={(e) => setShakeEnabled(e.target.checked)}
                      className="w-5 h-5"
                    />
                    <span className="text-sm">Enable Shake Detection (shake phone 3x to auto-trigger SOS)</span>
                  </label>
                  <div className="mt-2">
                    <label className="text-xs text-red-200">Sensitivity: {shakeSensitivity}g</label>
                    <input 
                      type="range" 
                      min="5" 
                      max="25" 
                      value={shakeSensitivity}
                      onChange={(e) => setShakeSensitivity(Number(e.target.value))}
                      className="w-full mt-1"
                    />
                  </div>
                </div>
              </div>

              <div className="bg-white/5 border border-white/10 rounded-3xl p-6">
                <h2 className="text-lg font-bold">Triage Summary</h2>
                <p className="text-xs text-red-100 mt-2">
                  This summary will be included in SMS alerts and location shares.
                </p>
                <textarea
                  value={triageSummary}
                  onChange={(event) => setTriageSummary(event.target.value)}
                  rows={6}
                  className="mt-4 w-full px-4 py-3 rounded-2xl bg-white/10 border border-white/10 text-sm text-white placeholder:text-red-200"
                  placeholder="Add a short summary for responders and family."
                />
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleCopySummary}
                    className="px-3 py-2 text-xs rounded-full bg-white/10 hover:bg-white/20"
                  >
                    Copy Summary
                  </button>
                </div>
              </div>

              <div className="bg-white/5 border border-white/10 rounded-3xl p-6">
                <h2 className="text-lg font-bold">Local Emergency Numbers</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
                  {localNumbers.map((item) => (
                    <a
                      key={item.number}
                      href={`tel:${item.number}`}
                      className="p-4 bg-white/10 rounded-2xl border border-white/10 hover:bg-white/20"
                    >
                      <p className="text-xl font-bold">{item.number}</p>
                      <p className="text-xs text-red-100">{item.label} · {item.description}</p>
                    </a>
                  ))}
                </div>
              </div>

              <div className="bg-white/5 border border-white/10 rounded-3xl p-6">
                <h2 className="text-lg font-bold">Nearest Emergency Care</h2>
                {loadingHospitals ? (
                  <p className="text-sm text-red-200 mt-3">Fetching nearby emergency facilities...</p>
                ) : nearestHospitals.length === 0 ? (
                  <p className="text-sm text-red-200 mt-3">No emergency hospitals loaded yet.</p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {nearestHospitals.map((hospital) => (
                      <div key={hospital.id} className="bg-white/10 rounded-2xl p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="font-bold">{hospital.name}</p>
                            <p className="text-xs text-red-100">{hospital.address}</p>
                          </div>
                          <span className="text-xs text-red-100">{hospital.distance_km} km</span>
                        </div>
                        <div className="mt-3 flex flex-wrap gap-3 text-xs">
                          <a
                            href={`tel:${hospital.phone}`}
                            className="px-3 py-1 bg-red-600 rounded-full"
                          >
                            Call
                          </a>
                          <a
                            href={hospital.maps_link || `https://www.google.com/maps/dir/?api=1&destination=${hospital.latitude},${hospital.longitude}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-1 bg-blue-600 rounded-full"
                          >
                            Directions
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <aside className="space-y-6">
              <div className="bg-white/5 border border-white/10 rounded-3xl p-6">
                <h2 className="text-lg font-bold">Notify Family</h2>
                <p className="text-xs text-red-100 mt-2">
                  Add trusted contacts and send them your location via SMS.
                </p>

                <label className="mt-4 flex items-start gap-3 text-xs text-red-100">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(event) => setConsent(event.target.checked)}
                    className="mt-0.5"
                  />
                  I confirm I have consent to notify these contacts and share my location.
                </label>

                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    onClick={broadcastSms}
                    disabled={broadcasting}
                    className={`px-3 py-2 text-xs rounded-full ${
                      broadcasting ? "bg-green-300" : "bg-green-500"
                    }`}
                  >
                    {broadcasting ? "Sending SMS..." : "Send SMS to All"}
                  </button>
                </div>

                <form onSubmit={handleAddContact} className="mt-4 grid grid-cols-1 gap-3">
                  <input
                    type="text"
                    placeholder="Name"
                    value={newContact.name}
                    onChange={(event) => setNewContact((prev) => ({ ...prev, name: event.target.value }))}
                    className="w-full px-4 py-2 rounded-xl bg-white/10 border border-white/10 text-white placeholder:text-red-200"
                  />
                  <input
                    type="tel"
                    placeholder="Phone (include country code)"
                    value={newContact.phone}
                    onChange={(event) => setNewContact((prev) => ({ ...prev, phone: event.target.value }))}
                    className="w-full px-4 py-2 rounded-xl bg-white/10 border border-white/10 text-white placeholder:text-red-200"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 bg-white text-slate-900 font-semibold rounded-xl"
                  >
                    Add Contact
                  </button>
                </form>

                <div className="mt-5 space-y-3">
                  {familyContacts.length === 0 && (
                    <div className="bg-white/10 rounded-2xl p-4">
                      <p className="text-xs text-red-200">No contacts saved yet.</p>
                      <p className="text-[11px] text-red-200 mt-2">Adding your primary contact automatically.</p>
                    </div>
                  )}
                  {familyContacts.map((contact) => {
                    // const phoneDigits = contact.phone.replace(/[^0-9+]/g, "");

                    return (
                      <div key={contact.id} className="bg-white/10 rounded-2xl p-4">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <p className="font-semibold">{contact.name}</p>
                            <p className="text-xs text-red-100">{contact.phone}</p>
                            {!contact.verified && (
                              <p className="text-[10px] text-amber-200 mt-1">
                                Unverified — Twilio trial may require verified numbers.
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            {!contact.verified && (
                              <button
                                onClick={() => startVerification(contact)}
                                className="text-xs text-emerald-200 hover:text-white"
                              >
                                Verify
                              </button>
                            )}
                            <button
                              onClick={() => handleRemoveContact(contact.id)}
                              className="text-xs text-red-200 hover:text-white"
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                        <div className="mt-3 flex flex-wrap gap-2 text-xs">
                          <button
                            onClick={() => sendSingleSms(contact)}
                            className="px-3 py-1 bg-green-500 rounded-full"
                          >
                            SMS
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {verifyContact && (
                  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
                    <div className="bg-slate-900 rounded-2xl border border-white/10 p-6 w-full max-w-sm">
                      <h3 className="text-lg font-bold">Verify {verifyContact.name}</h3>
                      <p className="text-xs text-red-100 mt-2">
                        Enter the SMS code sent to {verifyContact.phone}.
                      </p>
                      <input
                        type="text"
                        value={verifyCode}
                        onChange={(event) => setVerifyCode(event.target.value)}
                        className="mt-4 w-full px-4 py-2 rounded-xl bg-white/10 border border-white/10 text-white placeholder:text-red-200"
                        placeholder="Verification code"
                      />
                      {verifyStatus && <p className="text-xs text-amber-200 mt-3">{verifyStatus}</p>}
                      <div className="mt-4 flex justify-end gap-2">
                        <button
                          onClick={() => setVerifyContact(null)}
                          className="px-3 py-2 text-xs bg-white/10 rounded-full"
                        >
                          Close
                        </button>
                        <button
                          onClick={() => startVerification(verifyContact)}
                          className="px-3 py-2 text-xs bg-blue-600 rounded-full"
                        >
                          Resend Code
                        </button>
                        <button
                          onClick={confirmVerification}
                          className="px-3 py-2 text-xs bg-emerald-600 rounded-full"
                        >
                          Confirm
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {lastSmsPayload && (
                <div className="bg-white/5 border border-white/10 rounded-3xl p-6">
                  <h2 className="text-lg font-bold">
                    Last SMS Payload{lastSmsResponse?.demo ? " (Demo)" : ""}
                  </h2>
                  <p className="text-xs text-red-100 mt-2">
                    {lastSmsResponse?.demo
                      ? "Demo mode detected. This is the exact payload sent to the API."
                      : "This is the exact payload sent to the API."}
                  </p>
                  <div className="mt-4 space-y-2 text-xs text-red-100">
                    <div className="p-3 bg-black/30 rounded-2xl border border-white/10">
                      <p className="font-semibold text-red-200">Message</p>
                      <p className="mt-1 whitespace-pre-wrap break-words">{lastSmsPayload.message}</p>
                    </div>
                    <div className="p-3 bg-black/30 rounded-2xl border border-white/10">
                      <p className="font-semibold text-red-200">Contacts</p>
                      <ul className="mt-1 space-y-1">
                        {lastSmsPayload.contacts.map((contact, idx) => (
                          <li key={`${contact.phone}-${idx}`}>
                            {contact.name} · {contact.phone}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}

              <div className="bg-white/5 border border-white/10 rounded-3xl p-6">
                <h2 className="text-lg font-bold">Official Emergency Contacts</h2>
                {emergencyContacts && Object.keys(emergencyContacts).length !== 0 ? (
                  <div className="grid grid-cols-1 gap-3 mt-4">
                    {Object.entries(emergencyContacts).map(([key, contact]) => (
                      <a
                        key={key}
                        href={`tel:${contact.number}`}
                        className="p-3 bg-white/10 rounded-2xl border border-white/10 hover:bg-white/20"
                      >
                        <p className="font-semibold">{contact.number}</p>
                        <p className="text-xs text-red-100">{contact.description}</p>
                      </a>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-red-200 mt-4">Emergency contacts will appear here.</p>
                )}
              </div>
            </aside>
          </section>
        </main>
      </div>
    </div>
  );
}
