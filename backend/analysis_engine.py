"""
SymptoCare Symptom Analysis Engine
───────────────────────────────────
Rule-based medical symptom analysis that calculates risk scores,
generates recommendations, precautions, and doctor-visit guidance.

NOTE: This is for educational/informational purposes only.
It does NOT replace professional medical advice.
"""

from typing import List, Dict, Tuple
from .medicine_db import get_medicines_for_disease


# ─── Symptom Severity Mapping ──────────────────────────────

CRITICAL_SYMPTOMS = {
    "Chest Pain", "Shortness of Breath", "Fainting",
    "Severe Headache", "Numbness", "Vision Changes",
    "Confusion", "High Fever",
}

MODERATE_SYMPTOMS = {
    "Headache", "Nausea", "Dizziness", "Fatigue",
    "Joint Pain", "Muscle Pain", "Abdominal Pain",
    "Back Pain", "Palpitations",
}

MILD_SYMPTOMS = {
    "Cough", "Sore Throat", "Runny Nose", "Sneezing",
    "Mild Fever", "Body Aches", "Skin Rash", "Itching",
    "Bloating", "Indigestion",
}

# ─── Condition Risk Multipliers ─────────────────────────────

CONDITION_RISKS = {
    "Diabetes": 1.3,
    "Heart Disease": 1.5,
    "Hypertension": 1.3,
    "Asthma": 1.2,
    "Thyroid Disorder": 1.1,
    "Kidney Disease": 1.4,
    "Liver Disease": 1.4,
    "Cancer": 1.5,
    "Autoimmune Disorder": 1.3,
    "None": 1.0,
}

# ─── Duration Risk Factors ──────────────────────────────────

DURATION_RISK = {
    "Just today": 0.8,
    "Few days": 1.0,
    "About a week": 1.2,
    "More than 2 weeks": 1.5,
    "A month or more": 1.8,
}

# ─── Severity Multipliers ──────────────────────────────────

SEVERITY_MULT = {
    "mild": 1.0,
    "moderate": 1.5,
    "severe": 2.0,
}

# ─── Symptom Cluster Patterns ──────────────────────────────

SYMPTOM_CLUSTERS = {
    "respiratory": {
        "symptoms": {"Cough", "Shortness of Breath", "Sore Throat", "Runny Nose", "Sneezing"},
        "summary": "respiratory infection or condition",
        "recommendations": [
            "Stay hydrated and rest adequately",
            "Use a humidifier to ease breathing",
            "Monitor oxygen levels if shortness of breath persists",
            "Avoid irritants like smoke and strong odors",
        ],
    },
    "cardiac": {
        "symptoms": {"Chest Pain", "Palpitations", "Shortness of Breath", "Fainting", "Dizziness"},
        "summary": "cardiac or cardiovascular concern",
        "recommendations": [
            "Seek immediate medical attention for chest pain",
            "Avoid strenuous physical activity",
            "Monitor blood pressure regularly",
            "Keep a log of when symptoms occur",
        ],
    },
    "neurological": {
        "symptoms": {"Severe Headache", "Headache", "Dizziness", "Numbness", "Vision Changes", "Confusion", "Fainting"},
        "summary": "neurological concern",
        "recommendations": [
            "Rest in a quiet, dark room",
            "Avoid screen time and bright lights",
            "Stay hydrated and maintain regular meals",
            "Track headache triggers in a journal",
        ],
    },
    "gastrointestinal": {
        "symptoms": {"Nausea", "Abdominal Pain", "Bloating", "Indigestion"},
        "summary": "gastrointestinal issue",
        "recommendations": [
            "Eat small, frequent meals",
            "Avoid spicy, fatty, or acidic foods",
            "Stay hydrated with clear fluids",
            "Consider an elimination diet to identify triggers",
        ],
    },
    "musculoskeletal": {
        "symptoms": {"Joint Pain", "Muscle Pain", "Back Pain", "Body Aches"},
        "summary": "musculoskeletal discomfort",
        "recommendations": [
            "Apply ice or heat to affected areas",
            "Practice gentle stretching exercises",
            "Maintain proper posture throughout the day",
            "Consider over-the-counter pain relief",
        ],
    },
    "general_infection": {
        "symptoms": {"Mild Fever", "High Fever", "Fatigue", "Body Aches", "Sore Throat"},
        "summary": "possible infection or immune response",
        "recommendations": [
            "Get plenty of rest and sleep",
            "Stay well hydrated",
            "Monitor temperature regularly",
            "Isolate if symptoms suggest contagious illness",
        ],
    },
    "dermatological": {
        "symptoms": {"Skin Rash", "Itching"},
        "summary": "skin or allergic reaction",
        "recommendations": [
            "Avoid scratching affected areas",
            "Apply hypoallergenic moisturizer",
            "Identify and avoid potential allergens",
            "Use cool compresses for relief",
        ],
    },
}


def analyze_symptoms(
    symptoms: List[str],
    severity: str,
    duration: str,
    conditions: List[str],
    additional_notes: str = "",
) -> Dict:
    """
    Analyze symptoms and return risk assessment with recommendations.

    Returns:
        Dict with risk_level, risk_score, diagnosis_summary,
        recommendations, precautions, when_to_see_doctor
    """

    # ── Step 1: Base Score from Symptom Categories ──────────
    base_score = 0
    critical_count = 0
    for symptom in symptoms:
        if symptom in CRITICAL_SYMPTOMS:
            base_score += 25
            critical_count += 1
        elif symptom in MODERATE_SYMPTOMS:
            base_score += 12
        elif symptom in MILD_SYMPTOMS:
            base_score += 5
        else:
            base_score += 8  # Unknown symptom gets moderate score

    # ── Step 2: Symptom Count Factor ────────────────────────
    count_factor = 1.0 + (len(symptoms) - 1) * 0.1  # +10% per additional symptom

    # ── Step 3: Severity Multiplier ─────────────────────────
    sev_mult = SEVERITY_MULT.get(severity, 1.0)

    # ── Step 4: Duration Factor ─────────────────────────────
    dur_factor = DURATION_RISK.get(duration, 1.0)

    # ── Step 5: Pre-existing Condition Multiplier ───────────
    condition_mult = 1.0
    for condition in conditions:
        condition_mult = max(condition_mult, CONDITION_RISKS.get(condition, 1.0))

    # ── Step 6: Calculate Raw Score ─────────────────────────
    raw_score = base_score * count_factor * sev_mult * dur_factor * condition_mult

    # ── Step 7: Normalize to 0-100 ──────────────────────────
    risk_score = min(round(raw_score, 1), 100.0)

    # ── Step 8: Determine Risk Level ────────────────────────
    if critical_count >= 2 or risk_score >= 70:
        risk_level = "high"
    elif risk_score >= 35:
        risk_level = "medium"
    else:
        risk_level = "low"

    # Force high risk for certain critical symptom combinations
    if "Chest Pain" in symptoms and "Shortness of Breath" in symptoms:
        risk_level = "high"
        risk_score = max(risk_score, 85.0)

    # ── Step 9: Identify Matching Clusters ──────────────────
    matched_clusters = []
    for cluster_name, cluster_data in SYMPTOM_CLUSTERS.items():
        overlap = set(symptoms) & cluster_data["symptoms"]
        if overlap:
            matched_clusters.append((cluster_name, cluster_data, len(overlap)))

    # Sort by overlap count (most relevant first)
    matched_clusters.sort(key=lambda x: x[2], reverse=True)

    # ── Step 10: Build Diagnosis Summary ────────────────────
    if matched_clusters:
        primary = matched_clusters[0][1]["summary"]
        if len(matched_clusters) > 1:
            secondary = matched_clusters[1][1]["summary"]
            diagnosis_summary = (
                f"Your symptoms suggest a possible {primary}, "
                f"with indicators also pointing toward a {secondary}. "
            )
        else:
            diagnosis_summary = f"Your symptoms suggest a possible {primary}. "
    else:
        diagnosis_summary = "Your symptoms present a mixed pattern. "

    # Add severity/duration context
    if severity == "severe":
        diagnosis_summary += "The severe intensity of your symptoms warrants close attention. "
    if duration in ("More than 2 weeks", "A month or more"):
        diagnosis_summary += "The prolonged duration of symptoms is concerning and should be evaluated. "

    if conditions and "None" not in conditions:
        cond_str = ", ".join(conditions[:3])
        diagnosis_summary += f"Your pre-existing condition(s) ({cond_str}) may influence these symptoms. "

    diagnosis_summary += (
        "Please note: This is an AI-generated preliminary assessment and "
        "does not replace professional medical consultation."
    )

    # ── Step 11: Build Recommendations ──────────────────────
    recommendations = []
    seen_recs = set()
    for _, cluster_data, _ in matched_clusters:
        for rec in cluster_data["recommendations"]:
            if rec not in seen_recs:
                recommendations.append(rec)
                seen_recs.add(rec)

    # Add universal recommendations
    universal = [
        "Maintain a balanced diet and regular sleep schedule",
        "Keep a symptom diary to track patterns and triggers",
    ]
    for rec in universal:
        if rec not in seen_recs:
            recommendations.append(rec)

    # Limit to top 8
    recommendations = recommendations[:8]

    # ── Step 12: Build Precautions ──────────────────────────
    precautions = _get_precautions(risk_level, symptoms, conditions)

    # ── Step 13: When to See a Doctor ───────────────────────
    when_to_see = _get_doctor_guidance(risk_level, symptoms, severity, duration)

    # ── Step 14: Match Possible Diseases ────────────────────
    from .disease_db import match_diseases
    possible_diseases = match_diseases(symptoms, severity, duration, conditions)

    # ── Step 15: Add Medicine Recommendations ───────────────
    # Enrich each disease with medicine data
    for disease in possible_diseases:
        medicine_data = get_medicines_for_disease(disease.get("name", ""))
        disease["medicines"] = medicine_data.get("medicines", [])
        disease["home_remedies"] = medicine_data.get("home_remedies", [])
        disease["medicine_precautions"] = medicine_data.get("precautions", "")

    return {
        "risk_level": risk_level,
        "risk_score": risk_score,
        "diagnosis_summary": diagnosis_summary,
        "recommendations": recommendations,
        "precautions": precautions,
        "when_to_see_doctor": when_to_see,
        "possible_diseases": possible_diseases,
    }


def _get_precautions(risk_level: str, symptoms: List[str], conditions: List[str]) -> List[str]:
    """Generate precautions based on risk level and symptoms."""
    precautions = []

    if risk_level == "high":
        precautions.extend([
            "Do NOT ignore these symptoms — seek medical attention promptly",
            "Have someone stay with you or keep your phone accessible",
            "Avoid driving or operating heavy machinery",
            "Do not take any new medications without consulting a doctor",
        ])
    elif risk_level == "medium":
        precautions.extend([
            "Monitor your symptoms closely over the next 24-48 hours",
            "Avoid strenuous physical activity until symptoms improve",
            "Keep emergency contacts readily available",
        ])
    else:
        precautions.extend([
            "Continue monitoring your symptoms for any changes",
            "Maintain your regular daily routine with adequate rest",
        ])

    # Symptom-specific precautions
    if "High Fever" in symptoms or "Mild Fever" in symptoms:
        precautions.append("Stay hydrated and use fever-reducing methods (cool cloth, rest)")

    if "Chest Pain" in symptoms:
        precautions.append("If chest pain worsens or spreads to arm/jaw, call emergency services immediately")

    if "Dizziness" in symptoms or "Fainting" in symptoms:
        precautions.append("Avoid sudden position changes; sit or lie down if feeling dizzy")

    if any(c in conditions for c in ["Diabetes", "Heart Disease", "Hypertension"]):
        precautions.append("Continue taking prescribed medications as directed by your doctor")

    return precautions[:6]


def _get_doctor_guidance(risk_level: str, symptoms: List[str], severity: str, duration: str) -> List[str]:
    """Generate when-to-see-doctor guidance."""
    guidance = []

    if risk_level == "high":
        guidance.extend([
            "Seek medical attention within the next few hours",
            "Visit an emergency room if symptoms worsen suddenly",
            "Call your healthcare provider immediately for guidance",
        ])
    elif risk_level == "medium":
        guidance.extend([
            "Schedule an appointment with your doctor within 2-3 days",
            "Visit urgent care if symptoms significantly worsen",
        ])
    else:
        guidance.extend([
            "See a doctor if symptoms persist beyond a week",
            "Schedule a routine check-up if symptoms recur frequently",
        ])

    # Critical symptom-specific guidance
    critical_in_symptoms = set(symptoms) & CRITICAL_SYMPTOMS
    if critical_in_symptoms:
        guidance.append(
            f"Critical symptom(s) detected: {', '.join(critical_in_symptoms)} — "
            "do not delay seeking professional evaluation"
        )

    if duration in ("More than 2 weeks", "A month or more"):
        guidance.append("Prolonged symptoms require professional investigation to rule out underlying conditions")

    if severity == "severe":
        guidance.append("Severe symptom intensity warrants urgent medical evaluation")

    return guidance[:5]
