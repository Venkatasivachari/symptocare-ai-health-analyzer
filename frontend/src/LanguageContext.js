import React, { createContext, useContext, useMemo, useState } from "react";

const LanguageContext = createContext({
  language: "en",
  setLanguage: () => {},
  t: (key) => key,
});

const TRANSLATIONS = {
  en: {
    "nav.home": "Home",
    "nav.symptomCheck": "Symptom Check",
    "nav.hospitals": "Find Hospitals",
    "nav.pharmacies": "Find Pharmacies",
    "nav.emergency": "Emergency Mode",
    "nav.timeline": "Symptom Timeline",
    "nav.about": "About",
    "auth.login": "Login",
    "auth.signup": "Sign Up",
    "hero.title": "AI-Powered Symptom Analysis for Smarter Health Decisions",
    "hero.subtitle": "Instantly understand your symptoms and know what to do next — powered by Artificial Intelligence.",
    "hero.cta": "Check Symptoms",
    "hero.learn": "Learn How It Works",
    "timeline.title": "Daily Symptom Timeline",
    "timeline.subtitle": "Log symptoms daily and visualize trends over time.",
    "timeline.add": "Add Daily Log",
    "timeline.save": "Save Log",
    "timeline.noLogs": "No logs yet. Add your first entry.",
    "booking.title": "Book Appointment",
    "booking.confirm": "Confirm Booking",
    "booking.my": "My Appointments",
    "meds.title": "Medication Safety Check",
    "meds.check": "Check Safety",
    "meds.safe": "No contraindications detected with your conditions.",
    "meds.warn": "Potential medication cautions found.",
    "pdf.export": "Download Doctor Report",
  },
  hi: {
    "nav.home": "होम",
    "nav.symptomCheck": "लक्षण जांच",
    "nav.hospitals": "अस्पताल खोजें",
    "nav.pharmacies": "मेडिकल शॉप खोजें",
    "nav.emergency": "आपातकाल मोड",    "nav.timeline": "लक्षण टाइमलाइन",
    "nav.about": "परिचय",
    "auth.login": "लॉगिन",
    "auth.signup": "साइन अप",
    "hero.title": "बेहतर स्वास्थ्य निर्णयों के लिए एआई लक्षण विश्लेषण",
    "hero.subtitle": "अपने लक्षण तुरंत समझें और अगला कदम जानें — एआई की मदद से।",
    "hero.cta": "लक्षण जांचें",
    "hero.learn": "कैसे काम करता है",
    "timeline.title": "दैनिक लक्षण टाइमलाइन",
    "timeline.subtitle": "लक्षण रोज़ लॉग करें और ट्रेंड देखें।",
    "timeline.add": "दैनिक लॉग जोड़ें",
    "timeline.save": "लॉग सेव करें",
    "timeline.noLogs": "अभी कोई लॉग नहीं है। पहला एंट्री जोड़ें।",
    "booking.title": "अपॉइंटमेंट बुक करें",
    "booking.confirm": "बुकिंग पुष्टि करें",
    "booking.my": "मेरी अपॉइंटमेंट्स",
    "meds.title": "दवा सुरक्षा जांच",
    "meds.check": "सुरक्षा जांचें",
    "meds.safe": "आपकी स्थितियों के साथ कोई समस्या नहीं मिली।",
    "meds.warn": "दवा संबंधी सावधानियां मिलीं।",
    "pdf.export": "डॉक्टर रिपोर्ट डाउनलोड करें",
  },
  te: {
    "nav.home": "హోమ్",
    "nav.symptomCheck": "లక్షణాల తనిఖీ",
    "nav.pharmacies": "మెడికల్ షాపులు",
    "nav.hospitals": "ఆసుపత్రులు",
    "nav.emergency": "అత్యవసర మోడ్",
    "nav.timeline": "లక్షణాల టైమ్‌లైన్",
    "nav.about": "గురించి",
    "auth.login": "లాగిన్",
    "auth.signup": "సైన్ అప్",
    "hero.title": "మేధో ఆధారిత లక్షణాల విశ్లేషణతో మెరుగైన ఆరోగ్య నిర్ణయాలు",
    "hero.subtitle": "మీ లక్షణాలను వెంటనే అర్థం చేసుకుని తదుపరి అడుగు తెలుసుకోండి — ఏఐ తో.",
    "hero.cta": "లక్షణాలు చూడండి",
    "hero.learn": "ఇది ఎలా పనిచేస్తుంది",
    "timeline.title": "రోజువారీ లక్షణాల టైమ్‌లైన్",
    "timeline.subtitle": "లక్షణాలను రోజూ నమోదు చేసి ట్రెండ్స్ చూడండి.",
    "timeline.add": "రోజువారీ లాగ్ జోడించండి",
    "timeline.save": "లాగ్ సేవ్ చేయండి",
    "timeline.noLogs": "ఇంకా లాగులు లేవు. మీ మొదటి ఎంట్రీని జోడించండి.",
    "booking.title": "అపాయింట్‌మెంట్ బుక్ చేయండి",
    "booking.confirm": "బుకింగ్ నిర్ధారించండి",
    "booking.my": "నా అపాయింట్‌మెంట్లు",
    "meds.title": "మందుల సురక్షితత తనిఖీ",
    "meds.check": "సురక్షితత తనిఖీ",
    "meds.safe": "మీ పరిస్థితులతో సమస్యలు కనిపించలేదు.",
    "meds.warn": "మందులపై జాగ్రత్తలు కనిపించాయి.",
    "pdf.export": "డాక్టర్ రిపోర్ట్ డౌన్‌లోడ్",
  },
};

export function LanguageProvider({ children }) {
  const [language, setLanguage] = useState("en");

  const value = useMemo(() => {
    const t = (key) => TRANSLATIONS[language]?.[key] || TRANSLATIONS.en[key] || key;
    return { language, setLanguage, t };
  }, [language]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  return useContext(LanguageContext);
}
