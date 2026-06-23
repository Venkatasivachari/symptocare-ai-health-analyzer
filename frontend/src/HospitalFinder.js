import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import Header from './Header';
import { useLanguage } from './LanguageContext';

const BOOKING_STORAGE_KEY = 'symptocare_appointments';
const SLOT_TIMES = ['09:00 AM', '11:30 AM', '02:00 PM', '04:30 PM', '07:00 PM'];

function loadAppointments() {
  try {
    const saved = localStorage.getItem(BOOKING_STORAGE_KEY);
    if (!saved) return [];
    const parsed = JSON.parse(saved);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveAppointments(list) {
  localStorage.setItem(BOOKING_STORAGE_KEY, JSON.stringify(list));
}

function getMockAvailability(hospital) {
  const seed = (hospital?.id || hospital?.name || '').toString().length || 3;
  const days = [0, 1, 2].map((offset) => {
    const date = new Date();
    date.setDate(date.getDate() + offset);
    const available = SLOT_TIMES.filter((_, idx) => (idx + seed + offset) % 2 === 0);
    return { date: date.toISOString().slice(0, 10), slots: available };
  });
  return days;
}

export default function HospitalFinder() {
  const { t } = useLanguage();
  const location = useLocation();
  const diagnosisData = location.state?.diagnosis;
  
  const [userLocation, setUserLocation] = useState(null);
  const [hospitals, setHospitals] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState({
    radius: 10,
    specialty: '',
    emergencyOnly: false,
    hospitalType: ''
  });
  const [emergencyContacts, setEmergencyContacts] = useState(null);
  const [emergencyMode, setEmergencyMode] = useState(false);
  const [sosStatus, setSosStatus] = useState('');
  const [lastEmergencyUpdate, setLastEmergencyUpdate] = useState(null);
  const [localEmergencyNumbers, setLocalEmergencyNumbers] = useState([]);
  const [appointments, setAppointments] = useState(loadAppointments());
  const [bookingHospital, setBookingHospital] = useState(null);
  const [bookingSlot, setBookingSlot] = useState(null);
  const [bookingStatus, setBookingStatus] = useState('');
  const locationWatchIdRef = useRef(null);
  const refreshTimerRef = useRef(null);
  const lastEmergencyFetchRef = useRef(0);

  const openBooking = (hospital) => {
    const availability = getMockAvailability(hospital);
    const firstSlot = availability[0]?.slots[0] || null;
    setBookingHospital({ ...hospital, availability });
    setBookingSlot(firstSlot ? { date: availability[0].date, time: firstSlot } : null);
    setBookingStatus('');
  };

  const closeBooking = () => {
    setBookingHospital(null);
    setBookingSlot(null);
    setBookingStatus('');
  };

  const confirmBooking = () => {
    if (!bookingHospital || !bookingSlot) return;
    const newAppointment = {
      id: `${bookingHospital.id || bookingHospital.name}-${Date.now()}`,
      hospital: bookingHospital.name,
      date: bookingSlot.date,
      time: bookingSlot.time,
      address: bookingHospital.address,
      phone: bookingHospital.phone,
    };
    const updated = [newAppointment, ...appointments].slice(0, 10);
    setAppointments(updated);
    saveAppointments(updated);
    setBookingStatus('Appointment confirmed. You will receive a reminder.');
  };

  useEffect(() => {
    getUserLocation();
  }, []);

  const getUserLocation = () => {
    if (navigator.geolocation) {
      setLoading(true);
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setUserLocation({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude
          });
          setLoading(false);
        },
        (error) => {
          console.error('Geolocation error:', error);
          setUserLocation({ latitude: 17.4400, longitude: 78.4482 });
          setError('Could not get your location. Showing hospitals near Hyderabad.');
          setLoading(false);
        }
      );
    } else {
      setUserLocation({ latitude: 17.4400, longitude: 78.4482 });
      setError('Geolocation not supported. Showing hospitals near Hyderabad.');
    }
  };

  const searchHospitals = useCallback(async () => {
    if (!userLocation) return;
    
    setLoading(true);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000);

    try {
      const params = new URLSearchParams({
        latitude: userLocation.latitude,
        longitude: userLocation.longitude,
        radius_km: filters.radius,
        emergency_only: filters.emergencyOnly
      });
      
      if (filters.specialty) params.append('specialty', filters.specialty);
      if (filters.hospitalType) params.append('hospital_type', filters.hospitalType);

      const response = await fetch(`http://127.0.0.1:8000/api/hospitals/nearby?${params}`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('symptocare_token')}`
        },
        signal: controller.signal
      });

      if (response.ok) {
        const data = await response.json();
        setHospitals(data.hospitals);
      } else {
        setError('Failed to load hospitals. Please try again.');
      }
    } catch (error) {
      console.error('Error fetching hospitals:', error);
      if (error.name === 'AbortError') {
        setError('Request timed out. Please try again.');
      } else {
        setError('Failed to connect to server. Check your internet connection.');
      }
    } finally {
      clearTimeout(timeoutId);
      setLoading(false);
    }
  }, [filters, userLocation]);

  useEffect(() => {
    if (userLocation && !emergencyMode) {
      searchHospitals();
    }
  }, [userLocation, searchHospitals, emergencyMode]);

  useEffect(() => {
    const emergencyMap = {
      IN: [
        { label: 'National Emergency', number: '112', description: 'All-in-one emergency' },
        { label: 'Ambulance', number: '108', description: 'Medical emergency' },
        { label: 'Police', number: '100', description: 'Police' },
        { label: 'Fire', number: '101', description: 'Fire' }
      ],
      US: [
        { label: 'Emergency', number: '911', description: 'Police, fire, ambulance' }
      ],
      GB: [
        { label: 'Emergency', number: '999', description: 'Police, fire, ambulance' },
        { label: 'Emergency (EU)', number: '112', description: 'EU emergency' }
      ],
      EU: [
        { label: 'Emergency', number: '112', description: 'EU emergency' }
      ]
    };

    const locale = navigator.language || '';
    const countryCode = locale.split('-')[1] || '';
    const defaultNumbers = emergencyMap[countryCode] || emergencyMap.EU;
    setLocalEmergencyNumbers(defaultNumbers);
  }, []);

  const loadEmergencyFacilities = useCallback(async (coords) => {
    const locationToUse = coords || userLocation;
    if (!locationToUse) return;

    const now = Date.now();
    if (now - lastEmergencyFetchRef.current < 8000) {
      return;
    }
    lastEmergencyFetchRef.current = now;

    setLoading(true);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000);

    try {
      const response = await fetch(
        `http://127.0.0.1:8000/api/hospitals/emergency?latitude=${locationToUse.latitude}&longitude=${locationToUse.longitude}`,
        {
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('symptocare_token')}`
          },
          signal: controller.signal
        }
      );

      if (response.ok) {
        const data = await response.json();
        setHospitals(data.nearest_hospitals);
        setEmergencyContacts(data.emergency_contacts);
        setLastEmergencyUpdate(new Date());
      } else {
        setSosStatus('Emergency data unavailable. Showing last results.');
      }
    } catch (error) {
      console.error('Error:', error);
      if (error.name === 'AbortError') {
        setSosStatus('Emergency request timed out.');
      } else {
        setSosStatus('Unable to reach the server. Showing last results.');
      }
    } finally {
      clearTimeout(timeoutId);
      setLoading(false);
    }
  }, [userLocation]);

  const playSosTone = () => {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;

      const audioContext = new AudioContext();
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();

      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(880, audioContext.currentTime);
      gainNode.gain.setValueAtTime(0.001, audioContext.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.2, audioContext.currentTime + 0.05);
      gainNode.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + 0.35);

      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);
      oscillator.start();
      oscillator.stop(audioContext.currentTime + 0.4);

      oscillator.onended = () => {
        audioContext.close();
      };
    } catch (error) {
      console.warn('Audio playback failed:', error);
    }
  };

  const startEmergencyMode = () => {
    playSosTone();
    setEmergencyMode(true);
    setSosStatus('Emergency mode active. Sharing live location.');
    setFilters((prev) => ({ ...prev, emergencyOnly: true }));
    loadEmergencyFacilities();

    if (navigator.geolocation) {
      if (locationWatchIdRef.current !== null) {
        navigator.geolocation.clearWatch(locationWatchIdRef.current);
      }

      locationWatchIdRef.current = navigator.geolocation.watchPosition(
        (position) => {
          const nextLocation = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude
          };
          setUserLocation(nextLocation);
          loadEmergencyFacilities(nextLocation);
        },
        (error) => {
          console.error('Live location error:', error);
          setSosStatus('Unable to access live location.');
        },
        {
          enableHighAccuracy: true,
          maximumAge: 5000,
          timeout: 15000
        }
      );
    } else {
      setSosStatus('Live location not supported in this browser.');
    }
  };

  const stopEmergencyMode = () => {
    setEmergencyMode(false);
    setSosStatus('Emergency mode stopped.');
    if (locationWatchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(locationWatchIdRef.current);
      locationWatchIdRef.current = null;
    }
    if (refreshTimerRef.current) {
      clearInterval(refreshTimerRef.current);
      refreshTimerRef.current = null;
    }
  };

  const shareLocationLink = userLocation
    ? `https://www.google.com/maps?q=${userLocation.latitude},${userLocation.longitude}`
    : '';

  const shareLocation = async () => {
    if (!shareLocationLink) return;

    const shareText = `My live location: ${shareLocationLink}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Emergency Location', text: shareText, url: shareLocationLink });
        setSosStatus('Location shared successfully.');
        return;
      } catch (error) {
        console.warn('Share failed:', error);
      }
    }

    if (navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(shareText);
        setSosStatus('Location copied to clipboard.');
      } catch (error) {
        console.warn('Clipboard failed:', error);
      }
    }
  };

  useEffect(() => {
    if (!emergencyMode) return;

    refreshTimerRef.current = setInterval(() => {
      loadEmergencyFacilities();
    }, 20000);

    return () => {
      if (refreshTimerRef.current) {
        clearInterval(refreshTimerRef.current);
        refreshTimerRef.current = null;
      }
    };
  }, [emergencyMode, loadEmergencyFacilities]);

  useEffect(() => {
    return () => {
      if (locationWatchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(locationWatchIdRef.current);
      }
      if (refreshTimerRef.current) {
        clearInterval(refreshTimerRef.current);
      }
    };
  }, []);

  return (
    <>
      <Header />
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 py-8 px-4">
        <div className="max-w-6xl mx-auto">
          
          <div className="text-center mb-8">
            <h1 className="text-4xl font-bold text-slate-800 mb-2">🏥 Find Nearby Healthcare</h1>
            <p className="text-slate-600">Locate hospitals, clinics, and emergency services near you</p>
          </div>

          {diagnosisData?.risk_level === 'high' && (
            <div className="bg-red-50 border-2 border-red-500 rounded-xl p-4 mb-6 flex items-start gap-3">
              <span className="text-3xl">🚨</span>
              <div className="flex-1">
                <h3 className="font-bold text-red-800 mb-1">High Risk Detected</h3>
                <p className="text-sm text-red-700 mb-3">
                  Your symptoms suggest a serious condition. We recommend seeking immediate medical attention.
                </p>
                <div className="flex flex-wrap gap-3">
                  <button
                    onClick={startEmergencyMode}
                    className="px-4 py-2 bg-red-600 text-white font-bold rounded-lg hover:bg-red-700"
                  >
                    🚨 Activate Emergency Mode
                  </button>
                  <Link
                    to="/emergency"
                    className="px-4 py-2 bg-slate-900 text-white font-semibold rounded-lg hover:bg-slate-800"
                  >
                    Open Fullscreen SOS
                  </Link>
                </div>
              </div>
            </div>
          )}

          <div className="bg-white rounded-xl shadow-lg p-6 mb-6 border border-red-100">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
              <div>
                <h3 className="text-xl font-bold text-red-700">Emergency Mode</h3>
                <p className="text-sm text-slate-600">
                  One-tap SOS, live location sharing, and nearest emergency care.
                </p>
                {sosStatus && (
                  <p className="mt-2 text-sm text-red-600">{sosStatus}</p>
                )}
                {lastEmergencyUpdate && (
                  <p className="mt-1 text-xs text-slate-500">
                    Last updated: {lastEmergencyUpdate.toLocaleTimeString()}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap gap-3">
                <button
                  onClick={startEmergencyMode}
                  className="px-5 py-3 bg-red-600 text-white font-bold rounded-xl hover:bg-red-700 shadow-lg"
                >
                  🔊 SOS + Live Mode
                </button>
                <button
                  onClick={stopEmergencyMode}
                  className="px-5 py-3 bg-slate-200 text-slate-700 font-semibold rounded-xl hover:bg-slate-300"
                >
                  Stop
                </button>
                <button
                  onClick={shareLocation}
                  className="px-5 py-3 bg-blue-600 text-white font-semibold rounded-xl hover:bg-blue-700"
                  disabled={!shareLocationLink}
                >
                  Share Location
                </button>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="bg-red-50 border border-red-200 rounded-xl p-4">
                <h4 className="font-bold text-red-700 mb-2">Local Emergency Numbers</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {localEmergencyNumbers.map((item) => (
                    <a
                      key={item.number}
                      href={`tel:${item.number}`}
                      className="p-3 bg-white rounded-lg border border-red-200 hover:bg-red-100 transition"
                    >
                      <p className="font-bold text-red-700 text-lg">{item.number}</p>
                      <p className="text-xs text-red-600">{item.label} · {item.description}</p>
                    </a>
                  ))}
                </div>
              </div>

              <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
                <h4 className="font-bold text-blue-700 mb-2">Live Location Link</h4>
                {shareLocationLink ? (
                  <div className="flex flex-col gap-2">
                    <a
                      href={shareLocationLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-700 underline break-all text-sm"
                    >
                      {shareLocationLink}
                    </a>
                    <p className="text-xs text-slate-600">
                      Share this link with family or emergency responders.
                    </p>
                  </div>
                ) : (
                  <p className="text-sm text-slate-600">Waiting for location access...</p>
                )}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-lg p-6 mb-6 border border-blue-100">
            <div className="flex items-center justify-between gap-4 mb-4">
              <div>
                <h3 className="text-xl font-bold text-slate-800">{t("booking.my")}</h3>
                <p className="text-sm text-slate-600">Upcoming appointments saved on this device.</p>
              </div>
              <span className="px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-600 border border-blue-200">
                {appointments.length} total
              </span>
            </div>
            {appointments.length === 0 ? (
              <p className="text-sm text-slate-500">No appointments booked yet.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {appointments.map((appt) => (
                  <div key={appt.id} className="border border-slate-200 rounded-lg p-3">
                    <p className="text-sm font-semibold text-slate-800">{appt.hospital}</p>
                    <p className="text-xs text-slate-500 mt-1">{appt.date} · {appt.time}</p>
                    <p className="text-xs text-slate-500 mt-1">{appt.address}</p>
                    <p className="text-xs text-slate-500 mt-1">📞 {appt.phone}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {emergencyContacts && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-6 mb-6">
              <h3 className="font-bold text-red-800 mb-4 flex items-center gap-2">
                <span className="text-2xl">📞</span>
                Emergency Contact Numbers
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {Object.entries(emergencyContacts).map(([key, contact]) => (
                  <a
                    key={key}
                    href={`tel:${contact.number}`}
                    className="p-3 bg-white rounded-lg border border-red-200 hover:bg-red-50 transition"
                  >
                    <p className="font-bold text-red-700 text-xl">{contact.number}</p>
                    <p className="text-xs text-red-600">{contact.description}</p>
                  </a>
                ))}
              </div>
            </div>
          )}

          <div className="bg-white rounded-xl shadow-lg p-6 mb-6">
            <h3 className="font-bold text-slate-800 mb-4">Search Filters</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">Radius (km)</label>
                <input
                  type="range"
                  min="1"
                  max="100"
                  value={filters.radius}
                  onChange={(e) => setFilters({ ...filters, radius: e.target.value })}
                  className="w-full"
                />
                <p className="text-center text-sm text-slate-600 mt-1">{filters.radius} km</p>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">Specialty</label>
                <select
                  value={filters.specialty}
                  onChange={(e) => setFilters({ ...filters, specialty: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500"
                >
                  <option value="">All Specialties</option>
                  <option value="Emergency">Emergency</option>
                  <option value="Cardiology">Cardiology</option>
                  <option value="Neurology">Neurology</option>
                  <option value="Orthopedics">Orthopedics</option>
                  <option value="General Medicine">General Medicine</option>
                  <option value="Pediatrics">Pediatrics</option>
                  <option value="Gynecology">Gynecology</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">Type</label>
                <select
                  value={filters.hospitalType}
                  onChange={(e) => setFilters({ ...filters, hospitalType: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500"
                >
                  <option value="">All Types</option>
                  <option value="General Hospital">General Hospital</option>
                  <option value="Multi-specialty Hospital">Multi-specialty</option>
                  <option value="Clinic">Clinic</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">Filter</label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={filters.emergencyOnly}
                    onChange={(e) => setFilters({ ...filters, emergencyOnly: e.target.checked })}
                    className="w-5 h-5"
                  />
                  <span className="text-sm">Emergency Only</span>
                </label>
              </div>
            </div>
          </div>

          {loading ? (
            <div className="text-center py-12">
              <div className="animate-spin text-6xl mb-4">🔄</div>
              <p className="text-xl text-slate-600">Finding healthcare facilities...</p>
            </div>
          ) : hospitals.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-6xl mb-4">🏥</p>
              <p className="text-xl text-slate-600">No hospitals found in your area</p>
              <p className="text-sm text-slate-500 mt-2">Try increasing the search radius</p>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-sm text-slate-600 mb-4">
                Found {hospitals.length} healthcare {hospitals.length === 1 ? 'facility' : 'facilities'} near you
              </p>
              
              {hospitals.map((hospital) => {
                const availability = getMockAvailability(hospital);
                const nextSlots = availability[0]?.slots || [];
                return (
                <div key={hospital.id} className="bg-white rounded-xl shadow-lg overflow-hidden hover:shadow-xl transition">
                  {/* Emergency Banner */}
                  {hospital.emergency && (
                    <div className="bg-gradient-to-r from-red-600 to-red-500 text-white px-4 py-2 flex items-center justify-center gap-2 font-bold text-sm">
                      <span className="text-lg animate-pulse">🚨</span>
                      <span>EMERGENCY SERVICES AVAILABLE 24/7</span>
                      <span className="text-lg animate-pulse">🚨</span>
                    </div>
                  )}
                  
                  <div className="p-6">
                    <div className="flex items-start justify-between gap-4 mb-4">
                      <div className="flex-1">
                        <div className="flex items-start gap-3 mb-2">
                          <span className="text-3xl">{hospital.emergency ? '🚑' : '🏥'}</span>
                          <div>
                            <h3 className="text-xl font-bold text-slate-800">{hospital.name}</h3>
                            <p className="text-sm text-slate-600">{hospital.type}</p>
                          </div>
                        </div>
                      
                      <div className="flex items-center gap-3 mb-2">
                        <span className="text-sm font-semibold text-blue-600">
                          📍 {hospital.distance_km} km ({hospital.distance_mi} mi)
                        </span>
                        {hospital.open_24x7 && (
                          <span className="px-2 py-1 bg-green-50 text-green-700 rounded-full text-xs font-bold border border-green-300">
                            ⏰ Open 24/7
                          </span>
                        )}
                        {hospital.route_info && (
                          <span className="text-sm text-slate-500">
                            · ~{hospital.route_info.estimated_time_minutes} min drive
                          </span>
                        )}
                      </div>

                      <p className="text-sm text-slate-600 mb-3">{hospital.address}</p>

                      <div className="flex flex-wrap gap-2 mb-3">
                        {hospital.specialties.slice(0, 4).map((spec) => (
                          <span key={spec} className="px-2 py-1 bg-blue-50 text-blue-700 rounded-full text-xs font-medium">
                            {spec}
                          </span>
                        ))}
                        {hospital.specialties.length > 4 && (
                          <span className="px-2 py-1 bg-slate-100 text-slate-600 rounded-full text-xs">
                            +{hospital.specialties.length - 4} more
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-3 text-sm">
                        {hospital.emergency && (
                          <span className="flex items-center gap-1 text-red-600 font-bold px-2 py-1 bg-red-50 rounded-md border border-red-200">
                            <span className="text-base">🚨</span> Emergency 24x7
                          </span>
                        )}
                        {hospital.has_icu && (
                          <span className="flex items-center gap-1 text-purple-600 font-medium px-2 py-1 bg-purple-50 rounded-md">
                            <span className="text-base">🏥</span> ICU Available
                          </span>
                        )}
                        {hospital.has_ambulance && (
                          <span className="flex items-center gap-1 text-orange-600 font-medium px-2 py-1 bg-orange-50 rounded-md">
                            <span className="text-base">🚑</span> Ambulance
                          </span>
                        )}
                      </div>

                      <div className="mt-4">
                        <p className="text-xs font-semibold text-slate-500">Doctor availability (mocked)</p>
                        <div className="flex flex-wrap gap-2 mt-2">
                          {nextSlots.length > 0 ? (
                            nextSlots.map((slot) => (
                              <span key={slot} className="px-2 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-medium border border-blue-200">
                                {slot}
                              </span>
                            ))
                          ) : (
                            <span className="text-xs text-slate-500">Call for availability</span>
                          )}
                        </div>
                      </div>
                    </div>

                    {hospital.rating && (
                      <div className="text-center">
                        <div className="px-3 py-2 bg-gradient-to-br from-yellow-50 to-amber-50 border-2 border-yellow-300 rounded-lg shadow-sm">
                          <p className="text-2xl mb-1">⭐</p>
                          <p className="font-bold text-yellow-700">{hospital.rating}</p>
                          <p className="text-xs text-yellow-600">Rating</p>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-4 pt-4 border-t border-slate-200 flex-wrap">
                    <div className="flex gap-4 text-sm flex-wrap">
                      <span className="text-slate-600 flex items-center gap-1">
                        <span className="text-base">📞</span>
                        <a href={`tel:${hospital.phone}`} className="hover:text-blue-600 hover:underline">
                          {hospital.phone}
                        </a>
                      </span>
                      {hospital.beds_available && hospital.beds_available > 0 && (
                        <span className="text-green-600 font-semibold flex items-center gap-1">
                          <span className="text-base">🛏️</span>
                          {hospital.beds_available} beds available
                        </span>
                      )}
                      {hospital.average_wait_time && (
                        <span className="text-slate-500 flex items-center gap-1">
                          <span className="text-base">⏱️</span>
                          {hospital.average_wait_time} wait
                        </span>
                      )}
                      {hospital.operator && (
                        <span className="text-slate-500 flex items-center gap-1">
                          <span className="text-base">🏢</span>
                          {hospital.operator}
                        </span>
                      )}
                    </div>

                    <div className="flex gap-2">
                      <a
                        href={`tel:${hospital.phone.replace(/[^0-9+]/g, '')}`}
                        className="px-4 py-2 bg-gradient-to-r from-green-500 to-green-600 text-white font-semibold rounded-lg hover:from-green-600 hover:to-green-700 shadow-md hover:shadow-lg transition-all flex items-center gap-2"
                        title="Call this hospital"
                      >
                        <span className="text-lg">📞</span>
                        <span>Call</span>
                      </a>
                      <a
                        href={hospital.maps_link || `https://www.google.com/maps/dir/?api=1&destination=${hospital.latitude},${hospital.longitude}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-4 py-2 bg-gradient-to-r from-blue-500 to-blue-600 text-white font-semibold rounded-lg hover:from-blue-600 hover:to-blue-700 shadow-md hover:shadow-lg transition-all flex items-center gap-2"
                        title="Get directions on Google Maps"
                      >
                        <span className="text-lg">🗺️</span>
                        <span>Directions</span>
                      </a>
                      {hospital.website && (
                        <a
                          href={hospital.website}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-4 py-2 bg-gradient-to-r from-purple-500 to-purple-600 text-white font-semibold rounded-lg hover:from-purple-600 hover:to-purple-700 shadow-md hover:shadow-lg transition-all flex items-center gap-2"
                          title="Visit hospital website"
                        >
                          <span className="text-lg">🌐</span>
                          <span>Website</span>
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => openBooking(hospital)}
                        className="px-4 py-2 bg-gradient-to-r from-indigo-500 to-indigo-600 text-white font-semibold rounded-lg hover:from-indigo-600 hover:to-indigo-700 shadow-md hover:shadow-lg transition-all flex items-center gap-2"
                      >
                        <span className="text-lg">📅</span>
                        <span>{t("booking.title")}</span>
                      </button>
                    </div>
                  </div>
                  </div>
                </div>
              );
              })}
            </div>
          )}

          {error && (
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mt-4">
              <p className="text-sm text-yellow-700">⚠️ {error}</p>
            </div>
          )}

          {bookingHospital && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
              <div className="bg-white rounded-2xl shadow-2xl max-w-xl w-full p-6">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="text-xl font-bold text-slate-800">{t("booking.title")}</h3>
                    <p className="text-sm text-slate-500">{bookingHospital.name}</p>
                  </div>
                  <button
                    type="button"
                    onClick={closeBooking}
                    className="text-slate-500 hover:text-slate-700"
                  >
                    ✕
                  </button>
                </div>

                <div className="mt-4 space-y-4">
                  {bookingHospital.availability.map((day) => (
                    <div key={day.date}>
                      <p className="text-sm font-semibold text-slate-600">{day.date}</p>
                      <div className="flex flex-wrap gap-2 mt-2">
                        {day.slots.map((slot) => {
                          const active = bookingSlot?.date === day.date && bookingSlot?.time === slot;
                          return (
                            <button
                              key={`${day.date}-${slot}`}
                              type="button"
                              onClick={() => setBookingSlot({ date: day.date, time: slot })}
                              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all ${
                                active
                                  ? "bg-blue-600 text-white border-blue-600"
                                  : "bg-white text-slate-600 border-slate-200 hover:border-blue-300"
                              }`}
                            >
                              {slot}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>

                {bookingStatus && (
                  <p className="text-sm text-green-600 mt-4">{bookingStatus}</p>
                )}

                <div className="mt-6 flex flex-wrap gap-3 justify-end">
                  <button
                    type="button"
                    onClick={closeBooking}
                    className="px-4 py-2 rounded-lg bg-slate-200 text-slate-700 font-semibold hover:bg-slate-300"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    onClick={confirmBooking}
                    disabled={!bookingSlot}
                    className="px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700 disabled:opacity-60"
                  >
                    {t("booking.confirm")}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
