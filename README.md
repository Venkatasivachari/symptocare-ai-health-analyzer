<div align="center">

# 🩺 SymptoCare

### AI-Powered Symptom Analysis & Medical Guidance Platform

[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white)](https://react.dev)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.100+-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.x-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![Python](https://img.shields.io/badge/Python-3.11-3776AB?logo=python&logoColor=white)](https://python.org)
[![License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

*Analyze symptoms intelligently. Get risk assessments, precautions, and possible condition matches — all in a premium, animated UI.*

</div>

---

## 📌 Problem Statement

Patients often struggle to understand the seriousness of their symptoms and whether immediate medical attention is required. Due to overcrowded hospitals, limited access to doctors, and unreliable online information, individuals may delay or misjudge treatment decisions.

**SymptoCare** provides a reliable, intelligent system that analyzes user-reported symptoms, delivers preliminary health insights, and guides patients toward appropriate next steps — while reducing unnecessary hospital visits.

---

## ✨ Features

### 🎯 Quick Links
- **🚨 NEW: Real-Time Emergency Mode** — implemented in the `frontend/src` and `backend/routes` code
- **Hospital Finder** — built into the API and UI
- **Medicine & Pharmacy Locator** — built into the API and UI
- **Project Status** — maintained in this README for the current project structure

### Core Features
- **3-Step Symptom Analysis Flow** — Intuitive input → animated AI processing → comprehensive results
- **Risk Assessment Engine** — Calculates risk scores (Low / Medium / High) based on symptoms, severity, duration & pre-existing conditions
- **Disease Matching** — Identifies top 5 possible conditions from a database of 30+ diseases across 12 medical categories with confidence scores
- **Smart Precautions** — Dynamic precautions and "When to See a Doctor" guidance based on risk level
- **JWT Authentication** — Secure sign-up/login with protected routes
- **Analysis History** — Save and review past symptom analyses
- **Premium UI/UX** — Glassmorphism, animated transitions, risk-adaptive color themes, and mobile-responsive design
- **About Page** — Project story, tech stack showcase, ethics section, and developer info

### Advanced Features
- **🚨 Real-Time Emergency Mode** — Live location streaming with WebSocket, auto-dispatch to nearest hospital, device shake detection for hands-free SOS activation, real-time ambulance tracking with GPS updates
- **🏥 Hospital Finder** — Find 8 nearest hospitals with distance, phone numbers, and Google Maps integration
- **💊 Medicine & Pharmacy Locator** — Search medicines and find nearby pharmacies
- **📊 Advanced Health Analytics** — Visual charts, health trends, and comprehensive health insights dashboard
- **🗣️ Multi-language Support** — Support for multiple languages
- **💬 AI Chat Assistant** — AI-powered chatbot for health guidance and follow-up questions
- **📋 Daily Health Check-in** — Track daily health status with reminders
- **📱 Medicine Tracker** — Track medicine intake with reminders
- **👨‍👩‍👧‍👦 Family Profiles** — Manage health profiles for family members
- **📄 Downloadable Health Reports** — Generate and download PDF health reports

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | React 18, Tailwind CSS, React Router v6 |
| **Backend** | FastAPI, SQLAlchemy 2.0, Pydantic v2 |
| **Database** | SQLite (auto-created on startup) |
| **Auth** | JWT (python-jose) + bcrypt password hashing |
| **AI Logic** | Rule-based analysis engine + disease matching algorithm |
| **Design** | Glassmorphism, CSS animations, risk-adaptive theming |

---

## 📁 Project Structure

```
SymptoCare/
├── backend/
│   ├── main.py                 # FastAPI app entry point + CORS
│   ├── database.py             # SQLite + SQLAlchemy engine
│   ├── models.py               # User & Analysis ORM models
│   ├── schemas.py              # Pydantic request/response schemas
│   ├── auth.py                 # JWT tokens, bcrypt hashing, auth dependency
│   ├── analysis_engine.py      # Rule-based symptom analysis (7 clusters)
│   ├── disease_db.py           # 30+ diseases, 12 categories, confidence scoring
│   ├── routes/
│   │   ├── auth_routes.py      # Signup, login, profile endpoints
│   │   └── symptom_routes.py   # Analyze, history CRUD endpoints
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── App.js              # Routes & providers
│   │   ├── LandingPage.js      # Hero, features, testimonials, CTA
│   │   ├── SymptomCheck.js     # Step 1: Symptom input (12 symptoms)
│   │   ├── AnalysisPage.js     # Step 2: AI processing animation + API call
│   │   ├── ResultsPage.js      # Step 3: Risk meter, diseases, precautions
│   │   ├── AboutPage.js        # Project info, tech stack, ethics
│   │   ├── Login.js            # Login page
│   │   ├── Signup.js           # Signup page
│   │   ├── Header.js           # Shared auth-aware header
│   │   ├── AuthContext.js      # React Context for auth state
│   │   ├── ProtectedRoute.js   # Route guard (requires login)
│   │   ├── api.js              # API service layer (fetch wrapper)
│   │   └── index.css           # Tailwind + custom animations
│   ├── tailwind.config.js
│   └── package.json
└── README.md
```

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** 18+ and npm
- **Python** 3.11+

### 1. Clone the Repository

```bash
git clone https://github.com/your-username/SymptoCare.git
cd SymptoCare
```

### 2. Backend Setup

```bash
# Create and activate virtual environment
python -m venv .venv

# Windows
.venv\Scripts\activate

# macOS/Linux
source .venv/bin/activate

# Install dependencies
pip install -r backend/requirements.txt

# Start the server
uvicorn backend.main:app --reload
```

> Backend runs at **http://127.0.0.1:8000** · API docs at **/docs**

### 3. Frontend Setup

```bash
cd frontend

# Install dependencies
npm install

# Start the dev server
npm start
```

> Frontend runs at **http://localhost:3000**

---

## 🔗 API Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `POST` | `/api/auth/signup` | — | Create a new account |
| `POST` | `/api/auth/login` | — | Login & receive JWT |
| `GET` | `/api/auth/me` | 🔒 | Get current user profile |
| `POST` | `/api/symptoms/analyze` | 🔒 | Analyze symptoms & get results |
| `GET` | `/api/symptoms/history` | 🔒 | Get analysis history |
| `GET` | `/api/symptoms/history/:id` | 🔒 | Get specific analysis |
| `DELETE` | `/api/symptoms/history/:id` | 🔒 | Delete an analysis |
| `GET` | `/api/health` | — | Health check |
| **Real-Time Emergency** | | | |
| `POST` | `/api/emergency/start` | 🔒 | Start emergency session with location |
| `POST` | `/api/emergency/dispatch` | 🔒 | Dispatch to nearest hospital |
| `GET` | `/api/emergency/status` | 🔒 | Get emergency session status |
| `POST` | `/api/emergency/location-update` | 🔒 | Update live location (streaming) |
| `GET` | `/api/emergency/nearby-hospitals` | 🔒 | Find hospitals near coordinates |
| `POST` | `/api/emergency/end` | 🔒 | End emergency session |
| `WS` | `/api/emergency/ws/{client_id}` | 🔒 | WebSocket for real-time updates |

---

## 🧠 How the Analysis Engine Works

1. **Symptom Collection** — User selects from 12 common symptoms
2. **Severity & Duration** — Mild / Moderate / Severe × 4 duration options
3. **Pre-existing Conditions** — Diabetes, Heart Disease, Asthma, etc.
4. **Risk Scoring** — `base_score × count_factor × severity_mult × duration_factor × condition_mult` normalized to 0–100
5. **Cluster Matching** — Maps symptoms to 7 medical clusters (respiratory, cardiac, neurological, GI, musculoskeletal, infection, dermatological)
6. **Disease Identification** — Matches against 30+ diseases across 12 categories with confidence scoring
7. **Guidance Generation** — Dynamic precautions, recommendations, and "when to see a doctor" based on risk level

---

## 🎨 Screenshots

| Landing Page | Symptom Input | Analysis | Results |
|:---:|:---:|:---:|:---:|
| Premium hero with animations | 12 symptoms, severity slider | AI processing animation | Risk meter + disease cards |

---

## ⚠️ Disclaimer

> **SymptoCare is NOT a substitute for professional medical advice, diagnosis, or treatment.** Always seek the advice of your physician or other qualified health provider with any questions you may have regarding a medical condition. Never disregard professional medical advice or delay seeking it because of information provided by this application.

---

## 📄 License

This project is licensed under the MIT License — see the [LICENSE](https://github.com/Venkatasivachari/symptocare-ai-health-analyzer/blob/main/LICENSE) file for details.

📧 **Contact:** [chandudevarinti72@gmail.com](mailto:chandudevarinti72@gmail.com)

---

<div align="center">

**Built with ❤️ for smarter healthcare decisions**

</div>
