
import './App.css';
import { AuthProvider } from './AuthContext';
import ScrollToTop from './ScrollToTop';
import ProtectedRoute from './ProtectedRoute';
import LandingPage from './LandingPage';
import Login from './Login';
import Signup from './Signup';
import NotFound from './NotFound';
import ChatBot from './ChatBot';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { LanguageProvider } from './LanguageContext';
import { lazy, Suspense } from 'react';

// Lazy load heavy components for faster initial load
const SymptomCheck = lazy(() => import('./SymptomCheck'));
const AnalysisPage = lazy(() => import('./AnalysisPage'));
const ResultsPage = lazy(() => import('./ResultsPage'));
const AboutPage = lazy(() => import('./AboutPage'));
const HospitalFinder = lazy(() => import('./HospitalFinder'));
const PharmacyFinder = lazy(() => import('./PharmacyFinder'));
const EmergencyMode = lazy(() => import('./EmergencyMode'));
const SymptomTimeline = lazy(() => import('./SymptomTimeline'));
const ProfilePage = lazy(() => import('./ProfilePage'));
const AnalyticsDashboard = lazy(() => import('./AnalyticsDashboard'));
const RealtimeEmergency = lazy(() => import('./RealtimeEmergency'));

// Loading component
const LoadingFallback = () => (
  <div style={{ 
    display: 'flex', 
    justifyContent: 'center', 
    alignItems: 'center', 
    height: '100vh',
    fontSize: '1.2rem',
    color: '#4F46E5'
  }}>
    Loading...
  </div>
);

function App() {
  return (
    <BrowserRouter>
      <LanguageProvider>
        <AuthProvider>
          <ScrollToTop />
          <Suspense fallback={<LoadingFallback />}>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/symptom-check" element={<ProtectedRoute><SymptomCheck /></ProtectedRoute>} />
              <Route path="/symptom-check/analysis" element={<ProtectedRoute><AnalysisPage /></ProtectedRoute>} />
              <Route path="/symptom-check/results" element={<ProtectedRoute><ResultsPage /></ProtectedRoute>} />
              <Route path="/hospitals" element={<ProtectedRoute><HospitalFinder /></ProtectedRoute>} />
              <Route path="/pharmacies" element={<ProtectedRoute><PharmacyFinder /></ProtectedRoute>} />
              <Route path="/emergency" element={<ProtectedRoute><EmergencyMode /></ProtectedRoute>} />
              <Route path="/emergency-realtime" element={<ProtectedRoute><RealtimeEmergency /></ProtectedRoute>} />
              <Route path="/timeline" element={<ProtectedRoute><SymptomTimeline /></ProtectedRoute>} />
              <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
              <Route path="/analytics" element={<ProtectedRoute><AnalyticsDashboard /></ProtectedRoute>} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/login" element={<Login />} />
              <Route path="/signup" element={<Signup />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
          <ChatBot />
        </AuthProvider>
      </LanguageProvider>
    </BrowserRouter>
  );
}

export default App;
