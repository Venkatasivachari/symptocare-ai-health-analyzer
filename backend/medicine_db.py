"""
Medicine Database for SymptoCare
─────────────────────────────────
Maps diseases/conditions to recommended medicines with dosage and precautions.
"""

DISEASE_MEDICINES = {
    # Respiratory Conditions
    "Common Cold": {
        "medicines": [
            {
                "name": "Paracetamol (Tylenol)",
                "dosage": "500mg every 6 hours",
                "purpose": "Fever and pain relief",
                "type": "OTC"
            },
            {
                "name": "Cetirizine (Zyrtec)",
                "dosage": "10mg once daily",
                "purpose": "Runny nose and sneezing",
                "type": "OTC"
            },
            {
                "name": "Vitamin C",
                "dosage": "1000mg daily",
                "purpose": "Immune support",
                "type": "Supplement"
            }
        ],
        "home_remedies": ["Warm water with honey and lemon", "Steam inhalation", "Rest and hydration"],
        "precautions": "Avoid aspirin in children. Consult doctor if symptoms persist beyond 7 days."
    },
    
    "Flu (Influenza)": {
        "medicines": [
            {
                "name": "Oseltamivir (Tamiflu)",
                "dosage": "75mg twice daily for 5 days",
                "purpose": "Antiviral treatment",
                "type": "Prescription"
            },
            {
                "name": "Ibuprofen (Advil)",
                "dosage": "400mg every 6-8 hours",
                "purpose": "Fever and body aches",
                "type": "OTC"
            },
            {
                "name": "Dextromethorphan",
                "dosage": "20mg every 4 hours",
                "purpose": "Cough suppressant",
                "type": "OTC"
            }
        ],
        "home_remedies": ["Plenty of fluids", "Bed rest", "Warm compress for body aches"],
        "precautions": "Antivirals work best within 48 hours of symptom onset. Seek immediate care if breathing difficulty develops."
    },
    
    "Bronchitis": {
        "medicines": [
            {
                "name": "Amoxicillin",
                "dosage": "500mg three times daily",
                "purpose": "Bacterial infection (if present)",
                "type": "Prescription"
            },
            {
                "name": "Guaifenesin (Mucinex)",
                "dosage": "400mg every 4 hours",
                "purpose": "Expectorant (loosens mucus)",
                "type": "OTC"
            },
            {
                "name": "Salbutamol Inhaler",
                "dosage": "2 puffs as needed",
                "purpose": "Bronchodilator for breathing",
                "type": "Prescription"
            }
        ],
        "home_remedies": ["Humidifier use", "Warm fluids", "Avoid smoke and irritants"],
        "precautions": "See a doctor if cough lasts more than 3 weeks or if you cough up blood."
    },
    
    "Pneumonia": {
        "medicines": [
            {
                "name": "Azithromycin (Z-Pack)",
                "dosage": "500mg day 1, then 250mg days 2-5",
                "purpose": "Antibiotic treatment",
                "type": "Prescription"
            },
            {
                "name": "Acetaminophen",
                "dosage": "650mg every 6 hours",
                "purpose": "Fever reduction",
                "type": "OTC"
            },
            {
                "name": "Oxygen Therapy",
                "dosage": "As prescribed",
                "purpose": "If oxygen levels are low",
                "type": "Medical"
            }
        ],
        "home_remedies": ["Complete rest", "Plenty of water", "Follow-up chest X-ray"],
        "precautions": "⚠️ SERIOUS CONDITION - Requires doctor consultation. Hospital admission may be needed."
    },
    
    # Gastrointestinal
    "Gastritis": {
        "medicines": [
            {
                "name": "Omeprazole (Prilosec)",
                "dosage": "20mg once daily before breakfast",
                "purpose": "Reduces stomach acid",
                "type": "OTC/Prescription"
            },
            {
                "name": "Antacids (Tums, Maalox)",
                "dosage": "As needed after meals",
                "purpose": "Quick acid relief",
                "type": "OTC"
            },
            {
                "name": "Sucralfate",
                "dosage": "1g four times daily",
                "purpose": "Protects stomach lining",
                "type": "Prescription"
            }
        ],
        "home_remedies": ["Eat smaller meals", "Avoid spicy foods", "Reduce alcohol and caffeine"],
        "precautions": "Avoid NSAIDs (ibuprofen, aspirin). See doctor if vomiting blood or severe pain."
    },
    
    "Food Poisoning": {
        "medicines": [
            {
                "name": "Oral Rehydration Solution (ORS)",
                "dosage": "200ml after each loose stool",
                "purpose": "Prevent dehydration",
                "type": "OTC"
            },
            {
                "name": "Loperamide (Imodium)",
                "dosage": "2mg after each loose stool (max 8mg/day)",
                "purpose": "Diarrhea control",
                "type": "OTC"
            },
            {
                "name": "Probiotics",
                "dosage": "1 capsule twice daily",
                "purpose": "Restore gut bacteria",
                "type": "Supplement"
            }
        ],
        "home_remedies": ["BRAT diet (Bananas, Rice, Applesauce, Toast)", "Clear fluids", "Ginger tea"],
        "precautions": "Seek medical attention if high fever, bloody stools, or signs of severe dehydration."
    },
    
    # Cardiovascular
    "Hypertension (High Blood Pressure)": {
        "medicines": [
            {
                "name": "Amlodipine",
                "dosage": "5-10mg once daily",
                "purpose": "Calcium channel blocker",
                "type": "Prescription"
            },
            {
                "name": "Lisinopril",
                "dosage": "10-40mg once daily",
                "purpose": "ACE inhibitor",
                "type": "Prescription"
            },
            {
                "name": "Hydrochlorothiazide",
                "dosage": "12.5-25mg once daily",
                "purpose": "Diuretic (water pill)",
                "type": "Prescription"
            }
        ],
        "home_remedies": ["Low-sodium diet", "Regular exercise", "Stress management", "Limit alcohol"],
        "precautions": "⚠️ CHRONIC CONDITION - Requires regular monitoring and doctor supervision. Never stop medicines abruptly."
    },
    
    # Musculoskeletal
    "Arthritis": {
        "medicines": [
            {
                "name": "Ibuprofen (Advil, Motrin)",
                "dosage": "400-600mg three times daily with food",
                "purpose": "Pain and inflammation",
                "type": "OTC"
            },
            {
                "name": "Glucosamine & Chondroitin",
                "dosage": "1500mg/1200mg daily",
                "purpose": "Joint health support",
                "type": "Supplement"
            },
            {
                "name": "Topical Diclofenac Gel",
                "dosage": "Apply to affected joints 3-4 times daily",
                "purpose": "Localized pain relief",
                "type": "OTC/Prescription"
            }
        ],
        "home_remedies": ["Warm/cold compress", "Gentle exercise", "Physical therapy"],
        "precautions": "NSAIDs can cause stomach issues. Take with food. Consult rheumatologist for severe cases."
    },
    
    # Neurological
    "Migraine": {
        "medicines": [
            {
                "name": "Sumatriptan (Imitrex)",
                "dosage": "50-100mg at onset",
                "purpose": "Abort migraine attack",
                "type": "Prescription"
            },
            {
                "name": "Ibuprofen",
                "dosage": "800mg at first sign",
                "purpose": "Pain relief",
                "type": "OTC"
            },
            {
                "name": "Propranolol (preventive)",
                "dosage": "40-80mg twice daily",
                "purpose": "Prevent future attacks",
                "type": "Prescription"
            }
        ],
        "home_remedies": ["Dark, quiet room", "Cold compress on forehead", "Caffeine (small amount)", "Adequate sleep"],
        "precautions": "Track triggers (foods, stress, sleep patterns). See neurologist if migraines are frequent."
    },
    
    # Infectious Diseases
    "Urinary Tract Infection (UTI)": {
        "medicines": [
            {
                "name": "Nitrofurantoin (Macrobid)",
                "dosage": "100mg twice daily for 5-7 days",
                "purpose": "Antibiotic treatment",
                "type": "Prescription"
            },
            {
                "name": "Phenazopyridine (AZO)",
                "dosage": "200mg three times daily",
                "purpose": "Urinary pain relief",
                "type": "OTC"
            },
            {
                "name": "Cranberry Extract",
                "dosage": "500mg twice daily",
                "purpose": "Prevention",
                "type": "Supplement"
            }
        ],
        "home_remedies": ["Drink plenty of water", "Urinate frequently", "Avoid irritants (caffeine, alcohol)"],
        "precautions": "Complete full antibiotic course. See doctor if fever, back pain, or blood in urine."
    },
    
    # Dermatological
    "Eczema": {
        "medicines": [
            {
                "name": "Hydrocortisone Cream 1%",
                "dosage": "Apply thin layer twice daily",
                "purpose": "Reduce inflammation",
                "type": "OTC"
            },
            {
                "name": "Cetirizine",
                "dosage": "10mg at bedtime",
                "purpose": "Relieve itching",
                "type": "OTC"
            },
            {
                "name": "Moisturizing Cream (Cetaphil, CeraVe)",
                "dosage": "Apply liberally 3-4 times daily",
                "purpose": "Skin barrier protection",
                "type": "OTC"
            }
        ],
        "home_remedies": ["Lukewarm baths", "Fragrance-free soaps", "Cotton clothing", "Humidifier"],
        "precautions": "Avoid scratching. Identify triggers (detergents, certain fabrics). See dermatologist if severe."
    },
    
    # Psychological
    "Anxiety": {
        "medicines": [
            {
                "name": "Sertraline (Zoloft)",
                "dosage": "50mg once daily",
                "purpose": "Long-term anxiety management",
                "type": "Prescription"
            },
            {
                "name": "Alprazolam (Xanax)",
                "dosage": "0.25-0.5mg as needed (max 3x/day)",
                "purpose": "Acute anxiety relief",
                "type": "Prescription"
            },
            {
                "name": "L-Theanine",
                "dosage": "200mg twice daily",
                "purpose": "Natural calming",
                "type": "Supplement"
            }
        ],
        "home_remedies": ["Deep breathing exercises", "Regular exercise", "Meditation/mindfulness", "Adequate sleep"],
        "precautions": "⚠️ Benzodiazepines can be habit-forming. Therapy (CBT) is highly effective. Consult psychiatrist."
    },
    
    # Endocrine
    "Diabetes Type 2": {
        "medicines": [
            {
                "name": "Metformin",
                "dosage": "500-1000mg twice daily with meals",
                "purpose": "Lower blood sugar",
                "type": "Prescription"
            },
            {
                "name": "Glimepiride",
                "dosage": "1-4mg once daily",
                "purpose": "Stimulate insulin release",
                "type": "Prescription"
            },
            {
                "name": "Insulin (if needed)",
                "dosage": "As prescribed by endocrinologist",
                "purpose": "Blood sugar control",
                "type": "Prescription"
            }
        ],
        "home_remedies": ["Low glycemic diet", "Regular exercise", "Weight management", "Monitor blood sugar"],
        "precautions": "⚠️ CHRONIC CONDITION - Requires regular monitoring, diet control, and doctor supervision."
    },
    
    # General Conditions
    "Fever (Unknown Origin)": {
        "medicines": [
            {
                "name": "Paracetamol (Tylenol)",
                "dosage": "500-1000mg every 6 hours",
                "purpose": "Fever reduction",
                "type": "OTC"
            },
            {
                "name": "Ibuprofen (Advil)",
                "dosage": "400mg every 6-8 hours",
                "purpose": "Fever and inflammation",
                "type": "OTC"
            }
        ],
        "home_remedies": ["Plenty of fluids", "Rest", "Lukewarm sponge bath", "Light clothing"],
        "precautions": "See doctor if fever >103°F (39.4°C), lasts >3 days, or accompanied by severe symptoms."
    },
    
    "Allergic Rhinitis (Hay Fever)": {
        "medicines": [
            {
                "name": "Cetirizine (Zyrtec)",
                "dosage": "10mg once daily",
                "purpose": "Antihistamine",
                "type": "OTC"
            },
            {
                "name": "Fluticasone Nasal Spray",
                "dosage": "2 sprays each nostril daily",
                "purpose": "Reduce nasal inflammation",
                "type": "OTC"
            },
            {
                "name": "Montelukast (Singulair)",
                "dosage": "10mg at bedtime",
                "purpose": "Leukotriene blocker",
                "type": "Prescription"
            }
        ],
        "home_remedies": ["Avoid allergens", "Nasal saline rinse", "Keep windows closed during high pollen", "HEPA air filters"],
        "precautions": "Consider allergy testing to identify specific triggers."
    },
    
    "Vitamin D Deficiency": {
        "medicines": [
            {
                "name": "Vitamin D3 (Cholecalciferol)",
                "dosage": "2000-5000 IU daily",
                "purpose": "Supplement deficiency",
                "type": "Supplement"
            },
            {
                "name": "Calcium Citrate",
                "dosage": "500mg twice daily",
                "purpose": "Bone health support",
                "type": "Supplement"
            }
        ],
        "home_remedies": ["15 minutes sun exposure daily", "Eat fatty fish, eggs, fortified milk"],
        "precautions": "Get blood test to confirm deficiency. Take with fatty meal for better absorption."
    }
}


def get_medicines_for_disease(disease_name: str):
    """Get medicine recommendations for a specific disease."""
    # Normalize disease name
    disease_key = disease_name.strip()
    
    # Try exact match first
    if disease_key in DISEASE_MEDICINES:
        return DISEASE_MEDICINES[disease_key]
    
    # Try partial match
    for key in DISEASE_MEDICINES.keys():
        if key.lower() in disease_key.lower() or disease_key.lower() in key.lower():
            return DISEASE_MEDICINES[key]
    
    # Return generic advice if no match
    return {
        "medicines": [
            {
                "name": "Consult a healthcare provider",
                "dosage": "N/A",
                "purpose": "Proper diagnosis and treatment",
                "type": "Medical Advice"
            }
        ],
        "home_remedies": ["Rest", "Stay hydrated", "Monitor symptoms"],
        "precautions": "See a doctor for proper diagnosis and personalized treatment plan."
    }


MEDICATION_CONTRAINDICATIONS = {
    "ibuprofen": [
        {
            "condition": "Gastritis",
            "issue": "NSAIDs can irritate the stomach lining.",
            "severity": "medium",
            "guidance": "Prefer acetaminophen or take with food after medical advice.",
        },
        {
            "condition": "Kidney Disease",
            "issue": "NSAIDs can worsen kidney function.",
            "severity": "high",
            "guidance": "Avoid unless a doctor approves.",
        },
        {
            "condition": "Hypertension",
            "issue": "NSAIDs may raise blood pressure.",
            "severity": "medium",
            "guidance": "Monitor blood pressure and use sparingly.",
        },
    ],
    "aspirin": [
        {
            "condition": "Gastritis",
            "issue": "Can increase stomach bleeding risk.",
            "severity": "high",
            "guidance": "Avoid unless prescribed.",
        },
    ],
    "loperamide": [
        {
            "condition": "Fever",
            "issue": "Should not be used with high fever or bloody diarrhea.",
            "severity": "medium",
            "guidance": "Seek medical advice before use.",
        },
    ],
    "cetirizine": [
        {
            "condition": "Glaucoma",
            "issue": "May worsen pressure in the eye.",
            "severity": "low",
            "guidance": "Use with caution and consult a doctor.",
        },
    ],
    "dextromethorphan": [
        {
            "condition": "Depression",
            "issue": "Can interact with antidepressants (risk of serotonin syndrome).",
            "severity": "high",
            "guidance": "Avoid if on SSRIs/MAOIs unless approved by a doctor.",
        },
    ],
    "omeprazole": [
        {
            "condition": "Liver Disease",
            "issue": "May require dose adjustment.",
            "severity": "low",
            "guidance": "Use under medical supervision.",
        },
    ],
}


def get_medication_warnings(medicines: list[str], conditions: list[str]):
    normalized_conditions = {c.strip().lower() for c in (conditions or [])}
    warnings = []

    for medicine in medicines:
        key = medicine.strip().lower()
        if key not in MEDICATION_CONTRAINDICATIONS:
            continue

        for rule in MEDICATION_CONTRAINDICATIONS[key]:
            if rule["condition"].strip().lower() in normalized_conditions:
                warnings.append({
                    "medicine": medicine,
                    "issue": rule["issue"],
                    "severity": rule["severity"],
                    "guidance": rule["guidance"],
                })

    return warnings
