/**
 * SymptoCare API Service
 * Handles all communication between React frontend and FastAPI backend.
 */

const API_BASE = process.env.REACT_APP_API_URL || "http://localhost:8000";

// Simple in-memory cache for GET requests
const cache = new Map();
const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

// ─── Token Management ──────────────────────────────────────

function getToken() {
  return localStorage.getItem("symptocare_token");
}

function setToken(token) {
  localStorage.setItem("symptocare_token", token);
}

function removeToken() {
  localStorage.removeItem("symptocare_token");
}

// ─── Base Fetch Wrapper ────────────────────────────────────

async function apiFetch(endpoint, options = {}) {
  const token = getToken();
  const headers = {
    "Content-Type": "application/json",
    ...(token && { Authorization: `Bearer ${token}` }),
    ...options.headers,
  };

  // Check cache for GET requests
  const cacheKey = `${endpoint}_${JSON.stringify(options)}`;
  if (options.method === 'GET' || !options.method) {
    const cached = cache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < CACHE_DURATION) {
      return cached.data;
    }
  }

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  // Handle 401 — token expired or invalid
  if (response.status === 401) {
    removeToken();
    localStorage.removeItem("symptocare_user");
    // Don't redirect here — let the component handle it
  }

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    const error = new Error(errorData.detail || `API Error ${response.status}`);
    error.status = response.status;
    error.data = errorData;
    throw error;
  }

  // 204 No Content
  if (response.status === 204) return null;

  const data = await response.json();
  
  // Cache successful GET responses
  if ((options.method === 'GET' || !options.method) && response.ok) {
    cache.set(cacheKey, { data, timestamp: Date.now() });
    // Clear old cache entries
    if (cache.size > 100) {
      const firstKey = cache.keys().next().value;
      cache.delete(firstKey);
    }
  }

  return data;
}

// ─── Auth API ──────────────────────────────────────────────

export const authAPI = {
  async signup(name, email, password) {
    const data = await apiFetch("/api/auth/signup", {
      method: "POST",
      body: JSON.stringify({ name, email, password }),
    });
    setToken(data.token);
    localStorage.setItem("symptocare_user", JSON.stringify(data.user));
    return data;
  },

  async login(email, password) {
    const data = await apiFetch("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    setToken(data.token);
    localStorage.setItem("symptocare_user", JSON.stringify(data.user));
    return data;
  },

  async getProfile() {
    return apiFetch("/api/auth/me");
  },

  logout() {
    removeToken();
    localStorage.removeItem("symptocare_user");
  },
};

// ─── Image Analysis API ────────────────────────────────────

const API_BASE_URL = process.env.REACT_APP_API_URL || "http://localhost:8000";

export const imageAPI = {
  /**
   * Analyze a medical image using AI Vision (file upload).
   * @param {File} file - Image file
   * @param {string} context - Optional context text
   * @param {string} imageCategory - "xray" | "ct_mri" | "skin" | "general"
   */
  async analyzeFile(file, context = "", imageCategory = "general") {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("context", context);
    formData.append("image_category", imageCategory);

    const response = await fetch(`${API_BASE_URL}/api/image/analyze`, {
      method: "POST",
      body: formData,
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ detail: "Image analysis failed" }));
      throw new Error(error.detail || "Image analysis failed");
    }

    return response.json();
  },

  /**
   * Analyze a base64 image (from camera capture).
   * @param {string} base64Image - Base64 image string (with or without data URI prefix)
   * @param {string} context - Optional context text
   * @param {string} imageCategory - "xray" | "ct_mri" | "skin" | "general"
   */
  async analyzeBase64(base64Image, context = "", imageCategory = "general") {
    const response = await fetch(`${API_BASE_URL}/api/image/analyze-base64`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image: base64Image, context, image_category: imageCategory }),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ detail: "Image analysis failed" }));
      throw new Error(error.detail || "Image analysis failed");
    }

    return response.json();
  },

  /**
   * Real-time face detection (lightweight, for camera overlay).
   * Returns face bounding boxes + eye positions — no medical analysis.
   * @param {string} base64Image - Base64 frame from camera
   */
  async detectFaces(base64Image) {
    const response = await fetch(`${API_BASE_URL}/api/image/detect-faces`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image: base64Image }),
    });
    if (!response.ok) return { faces: [], count: 0 };
    return response.json();
  },
};

// ─── Symptom Analysis API ──────────────────────────────────

export const symptomAPI = {
  // AI-powered analysis (public, no login required)
  async analyzeAI(symptoms, severity, duration, conditions = [], additionalNotes = "") {
    return apiFetch("/api/symptoms/analyze-ai", {
      method: "POST",
      body: JSON.stringify({
        symptoms,
        severity,
        duration,
        conditions,
        additional_notes: additionalNotes,
      }),
    });
  },

  // Authenticated analysis (saves to history)
  async analyze(symptoms, severity, duration, conditions = [], additionalNotes = "") {
    return apiFetch("/api/symptoms/analyze", {
      method: "POST",
      body: JSON.stringify({
        symptoms,
        severity,
        duration,
        conditions,
        additional_notes: additionalNotes,
      }),
    });
  },

  async getHistory(limit = 10, offset = 0) {
    return apiFetch(`/api/symptoms/history?limit=${limit}&offset=${offset}`);
  },

  async getAnalysis(id) {
    return apiFetch(`/api/symptoms/history/${id}`);
  },

  async deleteAnalysis(id) {
    return apiFetch(`/api/symptoms/history/${id}`, { method: "DELETE" });
  },

  async createLog(payload) {
    return apiFetch("/api/symptoms/logs", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async listLogs(limit = 30, offset = 0) {
    return apiFetch(`/api/symptoms/logs?limit=${limit}&offset=${offset}`);
  },

  async deleteLog(id) {
    return apiFetch(`/api/symptoms/logs/${id}`, { method: "DELETE" });
  },

  async updateLog(id, payload) {
    return apiFetch(`/api/symptoms/logs/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  async getLogStats(days = 30) {
    return apiFetch(`/api/symptoms/logs/stats?days=${days}`);
  },
};

// ─── Health Check ──────────────────────────────────────────

export async function checkHealth() {
  try {
    const data = await apiFetch("/api/health");
    return data.status === "ok";
  } catch {
    return false;
  }
}

// ─── Chatbot API ───────────────────────────────────────────

export const chatAPI = {
  async sendMessage(message, history = []) {
    return apiFetch("/api/chat/send", {
      method: "POST",
      body: JSON.stringify({ message, history }),
    });
  },

  async getStatus() {
    return apiFetch("/api/chat/status");
  },
};

// ─── Emergency API ────────────────────────────────────────

export const emergencyAPI = {
  async logLocation(payload) {
    return apiFetch("/api/hospitals/emergency/location", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async listContacts() {
    return apiFetch("/api/hospitals/emergency/contacts");
  },

  async addContact(payload) {
    return apiFetch("/api/hospitals/emergency/contacts", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async deleteContact(contactId) {
    return apiFetch(`/api/hospitals/emergency/contacts/${contactId}`, {
      method: "DELETE",
    });
  },

  async startContactVerification(contactId) {
    return apiFetch(`/api/hospitals/emergency/contacts/${contactId}/verify/start`, {
      method: "POST",
    });
  },

  async confirmContactVerification(contactId, code) {
    return apiFetch(`/api/hospitals/emergency/contacts/${contactId}/verify/confirm`, {
      method: "POST",
      body: JSON.stringify({ code }),
    });
  },

  async broadcastSms(payload) {
    return apiFetch("/api/hospitals/emergency/broadcast", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async getLogs(limit = 50) {
    return apiFetch(`/api/hospitals/emergency/logs?limit=${limit}`);
  },
};

// ─── Medication Safety API ───────────────────────────────

export const medicationAPI = {
  async checkSafety(medicines, conditions = []) {
    return apiFetch("/api/medications/check", {
      method: "POST",
      body: JSON.stringify({ medicines, conditions }),
    });
  },
};

// ─── Report SMS API ──────────────────────────────────────

export const reportAPI = {
  /**
   * Send health report via SMS to specified phone numbers.
   * Includes nearest hospital and pharmacy based on user location.
   * @param {Array} phoneNumbers - [{name, phone}]
   * @param {Object} report - Report data (symptoms, risk_level, etc.)
   * @param {Object|null} location - {latitude, longitude} or null
   */
  async sendReportSMS(phoneNumbers, report, location = null) {
    return apiFetch("/api/symptoms/send-report-sms", {
      method: "POST",
      body: JSON.stringify({
        phone_numbers: phoneNumbers,
        report,
        location,
      }),
    });
  },
};

const api = { authAPI, symptomAPI, chatAPI, emergencyAPI, medicationAPI, reportAPI, checkHealth };
export default api;
