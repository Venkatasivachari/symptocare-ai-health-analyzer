"""
SymptoCare Disease Matching Engine
──────────────────────────────────
Maps symptom combinations to possible medical conditions
with confidence scoring based on symptom overlap.

Each disease has:
  - name: Medical condition name
  - symptoms: Set of associated symptoms
  - severity_bias: Which severity levels increase confidence
  - category: Medical category for grouping
  - description: Brief patient-friendly explanation
  - specialist: Recommended medical specialist
  - urgency: low / moderate / high

NOTE: Educational/informational only — NOT a clinical diagnosis tool.
"""

from typing import List, Dict

# ─── Disease Database ───────────────────────────────────────
# Each entry maps a condition to its symptom profile.
# Confidence is calculated by: (matched symptoms / total disease symptoms)
# weighted by severity alignment and pre-existing conditions.

DISEASE_DATABASE = [
    # ─── Respiratory ────────────────────────────────────────
    {
        "name": "Common Cold",
        "symptoms": {"Cough", "Sore Throat", "Runny Nose", "Sneezing", "Body Aches", "Mild Fever"},
        "severity_bias": ["mild"],
        "category": "Respiratory",
        "description": "A viral upper respiratory infection causing nasal congestion, sore throat, and mild discomfort. Usually resolves within 7-10 days.",
        "specialist": "General Physician",
        "urgency": "low",
    },
    {
        "name": "Influenza (Flu)",
        "symptoms": {"Fever", "Cough", "Body Aches", "Fatigue", "Headache", "Sore Throat", "Muscle Pain"},
        "severity_bias": ["moderate", "severe"],
        "category": "Respiratory",
        "description": "A contagious respiratory illness caused by influenza viruses, characterized by sudden onset of fever, body aches, and fatigue.",
        "specialist": "General Physician",
        "urgency": "moderate",
    },
    {
        "name": "Bronchitis",
        "symptoms": {"Cough", "Fatigue", "Shortness of Breath", "Chest Pain", "Body Aches", "Mild Fever"},
        "severity_bias": ["moderate"],
        "category": "Respiratory",
        "description": "Inflammation of the bronchial tubes causing persistent cough, mucus production, and breathing difficulty.",
        "specialist": "Pulmonologist",
        "urgency": "moderate",
    },
    {
        "name": "Pneumonia",
        "symptoms": {"Fever", "Cough", "Shortness of Breath", "Chest Pain", "Fatigue", "Nausea"},
        "severity_bias": ["severe"],
        "category": "Respiratory",
        "description": "An infection that inflames air sacs in the lungs, which may fill with fluid. Can be life-threatening if untreated.",
        "specialist": "Pulmonologist",
        "urgency": "high",
    },
    {
        "name": "Asthma Exacerbation",
        "symptoms": {"Shortness of Breath", "Cough", "Chest Pain"},
        "severity_bias": ["moderate", "severe"],
        "category": "Respiratory",
        "description": "A worsening of asthma symptoms including wheezing, breathlessness, and chest tightness due to airway inflammation.",
        "specialist": "Pulmonologist",
        "urgency": "moderate",
    },
    {
        "name": "Allergic Rhinitis",
        "symptoms": {"Runny Nose", "Sneezing", "Itching", "Sore Throat", "Headache"},
        "severity_bias": ["mild"],
        "category": "Respiratory",
        "description": "An allergic response causing sneezing, itching, and nasal congestion triggered by allergens like pollen, dust, or pet dander.",
        "specialist": "Allergist / ENT",
        "urgency": "low",
    },

    # ─── Cardiovascular ─────────────────────────────────────
    {
        "name": "Angina Pectoris",
        "symptoms": {"Chest Pain", "Shortness of Breath", "Fatigue", "Dizziness", "Nausea"},
        "severity_bias": ["moderate", "severe"],
        "category": "Cardiovascular",
        "description": "Chest pain caused by reduced blood flow to the heart. Often triggered by physical exertion or stress.",
        "specialist": "Cardiologist",
        "urgency": "high",
    },
    {
        "name": "Hypertensive Crisis",
        "symptoms": {"Severe Headache", "Chest Pain", "Shortness of Breath", "Dizziness", "Vision Changes", "Nausea"},
        "severity_bias": ["severe"],
        "category": "Cardiovascular",
        "description": "A dangerous spike in blood pressure that can damage organs. Requires immediate medical evaluation.",
        "specialist": "Cardiologist / ER",
        "urgency": "high",
    },
    {
        "name": "Heart Arrhythmia",
        "symptoms": {"Dizziness", "Fainting", "Chest Pain", "Shortness of Breath", "Fatigue"},
        "severity_bias": ["moderate", "severe"],
        "category": "Cardiovascular",
        "description": "An irregular heartbeat that may cause fluttering sensations, dizziness, or fainting.",
        "specialist": "Cardiologist",
        "urgency": "high",
    },

    # ─── Neurological ───────────────────────────────────────
    {
        "name": "Migraine",
        "symptoms": {"Severe Headache", "Nausea", "Vision Changes", "Dizziness", "Fatigue"},
        "severity_bias": ["moderate", "severe"],
        "category": "Neurological",
        "description": "A neurological condition causing intense throbbing headaches, often with nausea, light sensitivity, and visual disturbances.",
        "specialist": "Neurologist",
        "urgency": "moderate",
    },
    {
        "name": "Tension Headache",
        "symptoms": {"Headache", "Fatigue", "Muscle Pain", "Dizziness"},
        "severity_bias": ["mild", "moderate"],
        "category": "Neurological",
        "description": "The most common type of headache causing a dull, aching sensation around the head, often related to stress or muscle tension.",
        "specialist": "General Physician",
        "urgency": "low",
    },
    {
        "name": "Vertigo (BPPV)",
        "symptoms": {"Dizziness", "Nausea", "Fainting", "Headache"},
        "severity_bias": ["moderate"],
        "category": "Neurological",
        "description": "A sensation of spinning or loss of balance caused by inner ear problems. Episodes can be brief but intense.",
        "specialist": "ENT / Neurologist",
        "urgency": "moderate",
    },
    {
        "name": "Transient Ischemic Attack (TIA)",
        "symptoms": {"Numbness", "Confusion", "Vision Changes", "Severe Headache", "Dizziness", "Fainting"},
        "severity_bias": ["severe"],
        "category": "Neurological",
        "description": "A temporary blockage of blood flow to the brain — a 'mini-stroke'. A warning sign of potential future stroke requiring urgent evaluation.",
        "specialist": "Neurologist / ER",
        "urgency": "high",
    },

    # ─── Gastrointestinal ───────────────────────────────────
    {
        "name": "Gastroenteritis",
        "symptoms": {"Nausea", "Abdominal Pain", "Fever", "Fatigue", "Body Aches"},
        "severity_bias": ["mild", "moderate"],
        "category": "Gastrointestinal",
        "description": "Inflammation of the stomach and intestines, commonly called 'stomach flu'. Usually caused by viral or bacterial infection.",
        "specialist": "Gastroenterologist",
        "urgency": "low",
    },
    {
        "name": "Acid Reflux (GERD)",
        "symptoms": {"Chest Pain", "Nausea", "Sore Throat", "Bloating", "Indigestion"},
        "severity_bias": ["mild", "moderate"],
        "category": "Gastrointestinal",
        "description": "A chronic condition where stomach acid flows back into the esophagus, causing heartburn, chest discomfort, and throat irritation.",
        "specialist": "Gastroenterologist",
        "urgency": "low",
    },
    {
        "name": "Irritable Bowel Syndrome (IBS)",
        "symptoms": {"Abdominal Pain", "Bloating", "Nausea", "Fatigue", "Back Pain"},
        "severity_bias": ["mild", "moderate"],
        "category": "Gastrointestinal",
        "description": "A functional GI disorder causing cramping, bloating, and changes in bowel habits. Triggered by stress, diet, or hormonal changes.",
        "specialist": "Gastroenterologist",
        "urgency": "low",
    },
    {
        "name": "Appendicitis",
        "symptoms": {"Abdominal Pain", "Nausea", "Fever", "Fatigue"},
        "severity_bias": ["severe"],
        "category": "Gastrointestinal",
        "description": "Inflammation of the appendix causing severe abdominal pain, typically in the lower right area. Requires surgical evaluation.",
        "specialist": "Surgeon / ER",
        "urgency": "high",
    },

    # ─── Musculoskeletal ────────────────────────────────────
    {
        "name": "Fibromyalgia",
        "symptoms": {"Muscle Pain", "Fatigue", "Headache", "Joint Pain", "Body Aches", "Back Pain"},
        "severity_bias": ["moderate", "severe"],
        "category": "Musculoskeletal",
        "description": "A chronic condition causing widespread muscle pain, fatigue, and tenderness. Often accompanied by sleep and cognitive issues.",
        "specialist": "Rheumatologist",
        "urgency": "moderate",
    },
    {
        "name": "Rheumatoid Arthritis",
        "symptoms": {"Joint Pain", "Fatigue", "Muscle Pain", "Body Aches"},
        "severity_bias": ["moderate", "severe"],
        "category": "Musculoskeletal",
        "description": "An autoimmune disorder causing chronic joint inflammation, pain, and stiffness that worsens over time.",
        "specialist": "Rheumatologist",
        "urgency": "moderate",
    },
    {
        "name": "Muscle Strain",
        "symptoms": {"Muscle Pain", "Back Pain", "Body Aches"},
        "severity_bias": ["mild", "moderate"],
        "category": "Musculoskeletal",
        "description": "An injury to muscle fibers caused by overstretching or overuse, resulting in pain, swelling, and limited movement.",
        "specialist": "Orthopedist",
        "urgency": "low",
    },

    # ─── Infectious ─────────────────────────────────────────
    {
        "name": "COVID-19",
        "symptoms": {"Fever", "Cough", "Fatigue", "Body Aches", "Sore Throat", "Shortness of Breath", "Headache"},
        "severity_bias": ["mild", "moderate", "severe"],
        "category": "Infectious",
        "description": "A respiratory illness caused by the SARS-CoV-2 virus with a wide spectrum of symptoms from mild cold-like to severe respiratory distress.",
        "specialist": "General Physician / Pulmonologist",
        "urgency": "moderate",
    },
    {
        "name": "Dengue Fever",
        "symptoms": {"High Fever", "Severe Headache", "Body Aches", "Muscle Pain", "Joint Pain", "Fatigue", "Nausea", "Skin Rash"},
        "severity_bias": ["moderate", "severe"],
        "category": "Infectious",
        "description": "A mosquito-borne viral infection causing high fever, severe headache, and body pain. Can progress to a potentially fatal form.",
        "specialist": "Infectious Disease Specialist",
        "urgency": "high",
    },
    {
        "name": "Typhoid Fever",
        "symptoms": {"High Fever", "Headache", "Abdominal Pain", "Fatigue", "Body Aches", "Nausea"},
        "severity_bias": ["moderate", "severe"],
        "category": "Infectious",
        "description": "A bacterial infection caused by Salmonella typhi, spread through contaminated food or water. Characterized by sustained high fever.",
        "specialist": "Infectious Disease Specialist",
        "urgency": "moderate",
    },
    {
        "name": "Malaria",
        "symptoms": {"High Fever", "Headache", "Body Aches", "Fatigue", "Nausea", "Muscle Pain"},
        "severity_bias": ["moderate", "severe"],
        "category": "Infectious",
        "description": "A parasitic infection transmitted by mosquitoes causing cyclic fever, chills, and sweating. Potentially life-threatening if untreated.",
        "specialist": "Infectious Disease Specialist",
        "urgency": "high",
    },

    # ─── Dermatological ─────────────────────────────────────
    {
        "name": "Contact Dermatitis",
        "symptoms": {"Skin Rash", "Itching"},
        "severity_bias": ["mild"],
        "category": "Dermatological",
        "description": "A skin reaction from direct contact with an allergen or irritant, causing redness, itching, and sometimes blistering.",
        "specialist": "Dermatologist",
        "urgency": "low",
    },
    {
        "name": "Urticaria (Hives)",
        "symptoms": {"Skin Rash", "Itching", "Shortness of Breath"},
        "severity_bias": ["mild", "moderate"],
        "category": "Dermatological",
        "description": "Raised, itchy welts on the skin triggered by allergic reactions. Can be associated with breathing difficulty in severe cases.",
        "specialist": "Dermatologist / Allergist",
        "urgency": "moderate",
    },

    # ─── Endocrine / Metabolic ──────────────────────────────
    {
        "name": "Diabetic Episode (Hypoglycemia)",
        "symptoms": {"Dizziness", "Fatigue", "Confusion", "Nausea", "Headache"},
        "severity_bias": ["moderate", "severe"],
        "category": "Endocrine",
        "description": "Low blood sugar causing shakiness, confusion, and weakness. Can be dangerous if not treated promptly.",
        "specialist": "Endocrinologist",
        "urgency": "high",
    },
    {
        "name": "Thyroid Storm (Hyperthyroidism)",
        "symptoms": {"High Fever", "Fatigue", "Dizziness", "Nausea", "Chest Pain"},
        "severity_bias": ["severe"],
        "category": "Endocrine",
        "description": "A life-threatening condition from excessive thyroid hormone causing rapid heartbeat, high fever, and organ dysfunction.",
        "specialist": "Endocrinologist / ER",
        "urgency": "high",
    },

    # ─── General / Other ────────────────────────────────────
    {
        "name": "Anemia",
        "symptoms": {"Fatigue", "Dizziness", "Headache", "Shortness of Breath", "Body Aches"},
        "severity_bias": ["mild", "moderate"],
        "category": "Hematological",
        "description": "A condition where you lack enough healthy red blood cells to carry adequate oxygen to your body's tissues, causing fatigue and weakness.",
        "specialist": "Hematologist",
        "urgency": "moderate",
    },
    {
        "name": "Dehydration",
        "symptoms": {"Dizziness", "Fatigue", "Headache", "Nausea", "Muscle Pain"},
        "severity_bias": ["mild", "moderate"],
        "category": "General",
        "description": "A condition caused by losing more fluids than taken in, leading to headache, dizziness, and reduced energy levels.",
        "specialist": "General Physician",
        "urgency": "low",
    },
    {
        "name": "Anxiety Disorder",
        "symptoms": {"Chest Pain", "Dizziness", "Shortness of Breath", "Nausea", "Fatigue", "Headache"},
        "severity_bias": ["mild", "moderate"],
        "category": "Psychological",
        "description": "A mental health condition causing excessive worry, panic attacks, and physical symptoms like chest tightness and breathing difficulty.",
        "specialist": "Psychiatrist / Psychologist",
        "urgency": "moderate",
    },
    {
        "name": "Heat Exhaustion",
        "symptoms": {"Dizziness", "Nausea", "Headache", "Fatigue", "Muscle Pain"},
        "severity_bias": ["moderate"],
        "category": "Environmental",
        "description": "A heat-related illness from prolonged exposure to high temperatures, causing heavy sweating, weakness, and nausea.",
        "specialist": "General Physician / ER",
        "urgency": "moderate",
    },
]


# ─── Category Colors (for frontend display) ────────────────
CATEGORY_COLORS = {
    "Respiratory": {"bg": "bg-blue-50", "text": "text-blue-700", "border": "border-blue-200", "icon": "🫁"},
    "Cardiovascular": {"bg": "bg-red-50", "text": "text-red-700", "border": "border-red-200", "icon": "❤️"},
    "Neurological": {"bg": "bg-purple-50", "text": "text-purple-700", "border": "border-purple-200", "icon": "🧠"},
    "Gastrointestinal": {"bg": "bg-amber-50", "text": "text-amber-700", "border": "border-amber-200", "icon": "🫄"},
    "Musculoskeletal": {"bg": "bg-orange-50", "text": "text-orange-700", "border": "border-orange-200", "icon": "🦴"},
    "Infectious": {"bg": "bg-green-50", "text": "text-green-700", "border": "border-green-200", "icon": "🦠"},
    "Dermatological": {"bg": "bg-pink-50", "text": "text-pink-700", "border": "border-pink-200", "icon": "🩹"},
    "Endocrine": {"bg": "bg-teal-50", "text": "text-teal-700", "border": "border-teal-200", "icon": "⚗️"},
    "Hematological": {"bg": "bg-rose-50", "text": "text-rose-700", "border": "border-rose-200", "icon": "🩸"},
    "Psychological": {"bg": "bg-indigo-50", "text": "text-indigo-700", "border": "border-indigo-200", "icon": "🧘"},
    "General": {"bg": "bg-slate-50", "text": "text-slate-700", "border": "border-slate-200", "icon": "💊"},
    "Environmental": {"bg": "bg-yellow-50", "text": "text-yellow-700", "border": "border-yellow-200", "icon": "🌡️"},
}


def match_diseases(
    symptoms: List[str],
    severity: str,
    duration: str,
    conditions: List[str],
) -> List[Dict]:
    """
    Match user symptoms against the disease database.

    Scoring algorithm:
    1. Base confidence = matched_symptoms / total_disease_symptoms
    2. Severity alignment bonus (+15% if severity matches disease bias)
    3. Pre-existing condition boost (+10% for related conditions)
    4. Minimum threshold: at least 2 symptoms must match (or all if disease has ≤2)

    Returns:
        Sorted list of matched diseases with confidence percentages (top 5).
    """
    # Normalize to title case for case-insensitive matching
    symptom_set = {s.strip().title() for s in symptoms}
    matches = []

    for disease in DISEASE_DATABASE:
        disease_symptoms = disease["symptoms"]
        overlap = symptom_set & disease_symptoms

        # Minimum match threshold
        min_required = min(2, len(disease_symptoms))
        if len(overlap) < min_required:
            continue

        # Base confidence: proportion of disease symptoms matched
        base_confidence = len(overlap) / len(disease_symptoms)

        # Severity alignment bonus
        severity_bonus = 0.15 if severity in disease.get("severity_bias", []) else 0

        # Duration consideration
        duration_bonus = 0
        long_durations = {"More than 2 weeks", "A month or more", "About a week"}
        if duration in long_durations and disease["urgency"] in ("moderate", "high"):
            duration_bonus = 0.05

        # Pre-existing condition relevance
        condition_bonus = 0
        condition_disease_map = {
            "Diabetes": ["Diabetic Episode (Hypoglycemia)"],
            "Heart Disease": ["Angina Pectoris", "Heart Arrhythmia"],
            "Hypertension": ["Hypertensive Crisis"],
            "Asthma": ["Asthma Exacerbation"],
            "Thyroid Disorder": ["Thyroid Storm (Hyperthyroidism)"],
        }
        for cond in conditions:
            if disease["name"] in condition_disease_map.get(cond, []):
                condition_bonus = 0.15
                break

        # Final confidence (capped at 95%)
        confidence = min(
            round((base_confidence + severity_bonus + duration_bonus + condition_bonus) * 100, 1),
            95.0
        )

        # Build matched symptom list
        matched_symptoms = sorted(overlap)
        unmatched_symptoms = sorted(disease_symptoms - overlap)

        matches.append({
            "name": disease["name"],
            "confidence": confidence,
            "category": disease["category"],
            "description": disease["description"],
            "specialist": disease["specialist"],
            "urgency": disease["urgency"],
            "matched_symptoms": matched_symptoms,
            "unmatched_symptoms": unmatched_symptoms,
            "total_symptoms": len(disease_symptoms),
            "matched_count": len(overlap),
        })

    # Sort by confidence descending, then by matched_count
    matches.sort(key=lambda x: (x["confidence"], x["matched_count"]), reverse=True)

    # Return top 5
    return matches[:5]
