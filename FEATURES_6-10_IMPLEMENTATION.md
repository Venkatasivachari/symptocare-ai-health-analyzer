# Features 6-10: PDF Reports, Multi-language, AI Features, Voice Input, Chat Assistant

## Feature 6: Downloadable PDF Health Report 📄

**Difficulty:** Medium | **Time:** 1.5 hours

### Backend

**Install dependency:**
```bash
pip install reportlab
```

**Add to `backend/requirements.txt`:**
```
reportlab>=4.0.0
```

**New Service (`backend/pdf_generator.py`):**

```python
from reportlab.lib.pagesizes import letter
from reportlab.lib.units import inch
from reportlab.lib import colors
from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer, Image
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from io import BytesIO
from datetime import datetime


def generate_health_report_pdf(analysis_data: dict, user_data: dict) -> BytesIO:
    """Generate PDF health report from analysis data."""
    buffer = BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=letter,
                          rightMargin=72, leftMargin=72,
                          topMargin=72, bottomMargin=18)
    
    # Container for PDF elements
    elements = []
    
    # Styles
    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        'CustomTitle',
        parent=styles['Heading1'],
        fontSize=24,
        textColor=colors.HexColor('#1e40af'),
        spaceAfter=30,
        alignment=1  # Center
    )
    
    heading_style = ParagraphStyle(
        'CustomHeading',
        parent=styles['Heading2'],
        fontSize=16,
        textColor=colors.HexColor('#1e40af'),
        spaceAfter=12,
        spaceBefore=12
    )
    
    # Title
    elements.append(Paragraph("🩺 SymptoCare Health Report", title_style))
    elements.append(Spacer(1, 0.2*inch))
    
    # Patient Info
    elements.append(Paragraph("Patient Information", heading_style))
    patient_data = [
        ['Name:', user_data.get('name', 'N/A')],
        ['Email:', user_data.get('email', 'N/A')],
        ['Report Date:', datetime.now().strftime('%B %d, %Y at %I:%M %p')],
        ['Report ID:', f"#{analysis_data.get('id', 'N/A')}"]
    ]
    
    patient_table = Table(patient_data, colWidths=[2*inch, 4*inch])
    patient_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (0, -1), colors.HexColor('#e0e7ff')),
        ('TEXTCOLOR', (0, 0), (-1, -1), colors.black),
        ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
        ('FONTNAME', (0, 0), (0, -1), 'Helvetica-Bold'),
        ('FONTNAME', (1, 0), (1, -1), 'Helvetica'),
        ('FONTSIZE', (0, 0), (-1, -1), 10),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 8),
        ('TOPPADDING', (0, 0), (-1, -1), 8),
        ('GRID', (0, 0), (-1, -1), 1, colors.grey)
    ]))
    
    elements.append(patient_table)
    elements.append(Spacer(1, 0.3*inch))
    
    # Risk Assessment
    elements.append(Paragraph("Risk Assessment", heading_style))
    
    risk_level = analysis_data.get('risk_level', 'unknown').upper()
    risk_score = analysis_data.get('risk_score', 0)
    
    risk_color = colors.green
    if risk_level == 'MEDIUM':
        risk_color = colors.orange
    elif risk_level == 'HIGH':
        risk_color = colors.red
    
    risk_data = [
        ['Risk Level:', risk_level],
        ['Risk Score:', f"{risk_score}/100"]
    ]
    
    risk_table = Table(risk_data, colWidths=[2*inch, 4*inch])
    risk_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (0, -1), colors.HexColor('#f3f4f6')),
        ('BACKGROUND', (1, 0), (1, -1), risk_color),
        ('TEXTCOLOR', (0, 0), (-1, -1), colors.white),
        ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
        ('FONTNAME', (0, 0), (-1, -1), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, -1), 12),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 10),
        ('TOPPADDING', (0, 0), (-1, -1), 10),
        ('GRID', (0, 0), (-1, -1), 1, colors.white)
    ]))
    
    elements.append(risk_table)
    elements.append(Spacer(1, 0.3*inch))
    
    # Symptoms
    elements.append(Paragraph("Reported Symptoms", heading_style))
    symptoms = analysis_data.get('symptoms', [])
    symptoms_text = ', '.join(symptoms) if symptoms else 'None reported'
    elements.append(Paragraph(symptoms_text, styles['Normal']))
    elements.append(Spacer(1, 0.2*inch))
    
    # Diagnosis Summary
    elements.append(Paragraph("Diagnosis Summary", heading_style))
    diagnosis = analysis_data.get('diagnosis_summary', 'No diagnosis available')
    elements.append(Paragraph(diagnosis, styles['Normal']))
    elements.append(Spacer(1, 0.3*inch))
    
    # Possible Diseases
    if analysis_data.get('possible_diseases'):
        elements.append(Paragraph("Possible Conditions", heading_style))
        
        disease_data = [['Condition', 'Confidence', 'Category']]
        for disease in analysis_data['possible_diseases'][:5]:
            disease_data.append([
                disease.get('name', 'Unknown'),
                f"{disease.get('confidence', 0):.0f}%",
                disease.get('category', 'N/A')
            ])
        
        disease_table = Table(disease_data, colWidths=[2.5*inch, 1.5*inch, 2*inch])
        disease_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#1e40af')),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
            ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
            ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (-1, 0), 11),
            ('BOTTOMPADDING', (0, 0), (-1, 0), 12),
            ('BACKGROUND', (0, 1), (-1, -1), colors.beige),
            ('GRID', (0, 0), (-1, -1), 1, colors.black)
        ]))
        
        elements.append(disease_table)
        elements.append(Spacer(1, 0.3*inch))
    
    # Recommendations
    if analysis_data.get('recommendations'):
        elements.append(Paragraph("Recommendations", heading_style))
        for idx, rec in enumerate(analysis_data['recommendations'], 1):
            elements.append(Paragraph(f"{idx}. {rec}", styles['Normal']))
        elements.append(Spacer(1, 0.2*inch))
    
    # Precautions
    if analysis_data.get('precautions'):
        elements.append(Paragraph("Precautions", heading_style))
        for idx, prec in enumerate(analysis_data['precautions'], 1):
            elements.append(Paragraph(f"{idx}. {prec}", styles['Normal']))
        elements.append(Spacer(1, 0.2*inch))
    
    # When to See a Doctor
    if analysis_data.get('when_to_see_doctor'):
        elements.append(Paragraph("When to See a Doctor", heading_style))
        for idx, when in enumerate(analysis_data['when_to_see_doctor'], 1):
            elements.append(Paragraph(f"{idx}. {when}", styles['Normal']))
        elements.append(Spacer(1, 0.3*inch))
    
    # Disclaimer
    disclaimer_style = ParagraphStyle(
        'Disclaimer',
        parent=styles['Normal'],
        fontSize=8,
        textColor=colors.grey,
        borderWidth=1,
        borderColor=colors.grey,
        borderPadding=10,
        spaceAfter=12
    )
    
    disclaimer_text = """
    <b>MEDICAL DISCLAIMER:</b> This report is for informational purposes only and is NOT a substitute 
    for professional medical advice, diagnosis, or treatment. Always seek the advice of your physician 
    or other qualified health provider with any questions you may have regarding a medical condition.
    """
    
    elements.append(Paragraph(disclaimer_text, disclaimer_style))
    
    # Build PDF
    doc.build(elements)
    
    buffer.seek(0)
    return buffer
```

**Add Endpoint (`backend/routes/symptom_routes.py`):**

```python
from fastapi.responses import StreamingResponse
from ..pdf_generator import generate_health_report_pdf

@router.get("/api/symptoms/history/{analysis_id}/pdf")
def download_report_pdf(
    analysis_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Download analysis report as PDF."""
    analysis = db.query(Analysis).filter(
        Analysis.id == analysis_id,
        Analysis.user_id == current_user.id
    ).first()
    
    if not analysis:
        raise HTTPException(status_code=404, detail="Analysis not found")
    
    # Prepare analysis data
    analysis_data = {
        'id': analysis.id,
        'symptoms': analysis.symptoms,
        'risk_level': analysis.risk_level,
        'risk_score': analysis.risk_score,
        'diagnosis_summary': analysis.diagnosis_summary,
        'possible_diseases': analysis.possible_diseases,
        'recommendations': analysis.recommendations,
        'precautions': analysis.precautions,
        'when_to_see_doctor': analysis.when_to_see_doctor
    }
    
    user_data = {
        'name': current_user.name,
        'email': current_user.email
    }
    
    # Generate PDF
    pdf_buffer = generate_health_report_pdf(analysis_data, user_data)
    
    filename = f"SymptoCare_Report_{analysis_id}_{datetime.now().strftime('%Y%m%d')}.pdf"
    
    return StreamingResponse(
        pdf_buffer,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f"attachment; filename={filename}"
        }
    )
```

### Frontend

**Add download button to `ResultsPage.js`:**

```javascript
const downloadPDF = async () => {
  try {
    const response = await fetch(`http://127.0.0.1:8000/api/symptoms/history/${analysisId}/pdf`, {
      headers: {
        'Authorization': `Bearer ${localStorage.getItem('symptocare_token')}`
      }
    });
    
    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SymptoCare_Report_${analysisId}.pdf`;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
  } catch (error) {
    console.error('Failed to download PDF:', error);
    alert('Failed to download PDF report');
  }
};

// Add button in JSX:
<button
  onClick={downloadPDF}
  className="px-6 py-3 bg-blue-500 text-white rounded-lg hover:bg-blue-600 flex items-center gap-2"
>
  📄 Download PDF Report
</button>
```

---

## Feature 7: Multi-language Support (English + Telugu) 🌐

**Difficulty:** Medium | **Time:** 2 hours

### Backend

**Create translations file (`backend/translations.py`):**

```python
TRANSLATIONS = {
    'en': {
        # Common
        'app_name': 'SymptoCare',
        'welcome': 'Welcome',
        'login': 'Login',
        'signup': 'Sign Up',
        'logout': 'Logout',
        'submit': 'Submit',
        'cancel': 'Cancel',
        'save': 'Save',
        'delete': 'Delete',
        'edit': 'Edit',
        
        # Symptoms
        'symptoms': 'Symptoms',
        'select_symptoms': 'Select Your Symptoms',
        'severity': 'Severity',
        'duration': 'Duration',
        'analyze': 'Analyze',
        
        # Risk Levels
        'risk_level': 'Risk Level',
        'low_risk': 'Low Risk',
        'medium_risk': 'Medium Risk',
        'high_risk': 'High Risk',
        
        # Results
        'diagnosis': 'Diagnosis',
        'recommendations': 'Recommendations',
        'precautions': 'Precautions',
        'when_to_see_doctor': 'When to See a Doctor',
        'possible_conditions': 'Possible Conditions',
        
        # Symptom names
        'fever': 'Fever',
        'cough': 'Cough',
        'headache': 'Headache',
        'fatigue': 'Fatigue',
        'body_ache': 'Body Ache',
        'sore_throat': 'Sore Throat',
        'difficulty_breathing': 'Difficulty Breathing',
        'chest_pain': 'Chest Pain',
        'nausea': 'Nausea',
        'dizziness': 'Dizziness',
        'abdominal_pain': 'Abdominal Pain',
        'skin_rash': 'Skin Rash'
    },
    
    'te': {  # Telugu
        # Common
        'app_name': 'సింప్టోకేర్',
        'welcome': 'స్వాగతం',
        'login': 'లాగిన్',
        'signup': 'సైన్ అప్',
        'logout': 'లాగౌట్',
        'submit': 'సమర్పించండి',
        'cancel': 'రద్దు చేయండి',
        'save': 'సేవ్ చేయండి',
        'delete': 'తొలగించండి',
        'edit': 'సవరించండి',
        
        # Symptoms
        'symptoms': 'లక్షణాలు',
        'select_symptoms': 'మీ లక్షణాలను ఎంచుకోండి',
        'severity': 'తీవ్రత',
        'duration': 'వ్యవధి',
        'analyze': 'విశ్లేషించండి',
        
        # Risk Levels
        'risk_level': 'ప్రమాద స్థాయి',
        'low_risk': 'తక్కువ ప్రమాదం',
        'medium_risk': 'మధ్యస్థ ప్రమాదం',
        'high_risk': 'అధిక ప్రమాదం',
        
        # Results
        'diagnosis': 'నిర్ధారణ',
        'recommendations': 'సిఫార్సులు',
        'precautions': 'జాగ్రత్తలు',
        'when_to_see_doctor': 'డాక్టర్‌ను ఎప్పుడు కలవాలి',
        'possible_conditions': 'సంభావ్య పరిస్థితులు',
        
        # Symptom names
        'fever': 'జ్వరం',
        'cough': 'దగ్గు',
        'headache': 'తలనొప్పి',
        'fatigue': 'అలసట',
        'body_ache': 'శరీర నొప్పి',
        'sore_throat': 'గొంతు నొప్పి',
        'difficulty_breathing': 'శ్వాస తీసుకోవడంలో ఇబ్బంది',
        'chest_pain': 'ఛాతీ నొప్పి',
        'nausea': 'వాంతి',
        'dizziness': 'తల తిరగడం',
        'abdominal_pain': 'కడుపు నొప్పి',
        'skin_rash': 'చర్మ దద్దుర్లు'
    }
}


def translate(key: str, language: str = 'en') -> str:
    """Get translation for a key in specified language."""
    if language not in TRANSLATIONS:
        language = 'en'
    
    return TRANSLATIONS[language].get(key, TRANSLATIONS['en'].get(key, key))


def translate_dict(data: dict, language: str = 'en') -> dict:
    """Translate dictionary keys/values."""
    if language == 'en':
        return data
    
    translated = {}
    for key, value in data.items():
        translated_key = translate(key, language)
        
        if isinstance(value, str):
            translated[translated_key] = translate(value, language)
        elif isinstance(value, list):
            translated[translated_key] = [translate(item, language) if isinstance(item, str) else item for item in value]
        else:
            translated[translated_key] = value
    
    return translated
```

**Add language parameter to endpoints:**

```python
from ..translations import translate

@router.post("/api/symptoms/analyze")
def analyze_symptoms(
    request: SymptomAnalysisRequest,
    language: str = 'en',  # Add language parameter
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # ... existing analysis logic ...
    
    # Translate response before returning
    response_data = {
        'risk_level': translate(analysis.risk_level, language),
        'diagnosis_summary': analysis.diagnosis_summary,  # Keep medical text in English
        'recommendations': analysis.recommendations,
        # ... other fields
    }
    
    return response_data
```

### Frontend

**Create i18n context (`frontend/src/LanguageContext.js`):**

```javascript
import React, { createContext, useState, useContext } from 'react';

const translations = {
  en: {
    // Common
    app_name: 'SymptoCare',
    welcome: 'Welcome',
    login: 'Login',
    signup: 'Sign Up',
    logout: 'Logout',
    submit: 'Submit',
    cancel: 'Cancel',
    
    // Symptoms
    symptoms: 'Symptoms',
    select_symptoms: 'Select Your Symptoms',
    severity: 'Severity',
    duration: 'Duration',
    analyze: 'Analyze',
    
    // Risk Levels
    low_risk: 'Low Risk',
    medium_risk: 'Medium Risk',
    high_risk: 'High Risk',
    
    // Symptom names
    fever: 'Fever',
    cough: 'Cough',
    headache: 'Headache',
    fatigue: 'Fatigue',
    body_ache: 'Body Ache',
    sore_throat: 'Sore Throat',
    difficulty_breathing: 'Difficulty Breathing',
    chest_pain: 'Chest Pain',
    nausea: 'Nausea',
    dizziness: 'Dizziness',
    abdominal_pain: 'Abdominal Pain',
    skin_rash: 'Skin Rash'
  },
  
  te: {
    // Common
    app_name: 'సింప్టోకేర్',
    welcome: 'స్వాగతం',
    login: 'లాగిన్',
    signup: 'సైన్ అప్',
    logout: 'లాగౌట్',
    submit: 'సమర్పించండి',
    cancel: 'రద్దు చేయండి',
    
    // Symptoms
    symptoms: 'లక్షణాలు',
    select_symptoms: 'మీ లక్షణాలను ఎంచుకోండి',
    severity: 'తీవ్రత',
    duration: 'వ్యవధి',
    analyze: 'విశ్లేషించండి',
    
    // Risk Levels
    low_risk: 'తక్కువ ప్రమాదం',
    medium_risk: 'మధ్యస్థ ప్రమాదం',
    high_risk: 'అధిక ప్రమాదం',
    
    // Symptom names
    fever: 'జ్వరం',
    cough: 'దగ్గు',
    headache: 'తలనొప్పి',
    fatigue: 'అలసట',
    body_ache: 'శరీర నొప్పి',
    sore_throat: 'గొంతు నొప్పి',
    difficulty_breathing: 'శ్వాస తీసుకోవడంలో ఇబ్బంది',
    chest_pain: 'ఛాతీ నొప్పి',
    nausea: 'వాంతి',
    dizziness: 'తల తిరగడం',
    abdominal_pain: 'కడుపు నొప్పి',
    skin_rash: 'చర్మ దద్దుర్లు'
  }
};

const LanguageContext = createContext();

export function useLanguage() {
  return useContext(LanguageContext);
}

export function LanguageProvider({ children }) {
  const [language, setLanguage] = useState(
    localStorage.getItem('symptocare_language') || 'en'
  );

  const changeLanguage = (lang) => {
    setLanguage(lang);
    localStorage.setItem('symptocare_language', lang);
  };

  const t = (key) => {
    return translations[language]?.[key] || translations['en'][key] || key;
  };

  return (
    <LanguageContext.Provider value={{ language, changeLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}
```

**Language Switcher Component (`frontend/src/LanguageSwitcher.js`):**

```javascript
import React from 'react';
import { useLanguage } from './LanguageContext';

export default function LanguageSwitcher() {
  const { language, changeLanguage } = useLanguage();

  return (
    <div className="flex gap-2 items-center">
      <button
        onClick={() => changeLanguage('en')}
        className={`px-4 py-2 rounded-lg font-semibold ${
          language === 'en'
            ? 'bg-blue-500 text-white'
            : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
        }`}
      >
        English
      </button>
      <button
        onClick={() => changeLanguage('te')}
        className={`px-4 py-2 rounded-lg font-semibold ${
          language === 'te'
            ? 'bg-blue-500 text-white'
            : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
        }`}
      >
        తెలుగు
      </button>
    </div>
  );
}
```

**Usage in components:**

```javascript
import { useLanguage } from './LanguageContext';

function SymptomCheck() {
  const { t } = useLanguage();
  
  return (
    <div>
      <h2>{t('select_symptoms')}</h2>
      <button>{t('analyze')}</button>
    </div>
  );
}
```

**Wrap App with LanguageProvider in `App.js`:**

```javascript
import { LanguageProvider } from './LanguageContext';

function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        {/* ... rest of app ... */}
      </AuthProvider>
    </LanguageProvider>
  );
}
```

---

Continue to Features 8-10 (AI features, voice input, chat) in next file...
