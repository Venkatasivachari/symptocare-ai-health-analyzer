# Features 8-10: Advanced AI Features - Follow-up Questions, Voice Input, Chat Assistant

## Feature 8: AI Follow-up Questions After Symptom Input 🤔

**Difficulty:** Medium-Hard | **Time:** 2 hours

### Backend

**Create AI Service (`backend/ai_followup.py`):**

```python
from typing import List, Dict


class FollowUpQuestionGenerator:
    """Generate contextual follow-up questions based on symptoms."""
    
    SYMPTOM_QUESTIONS = {
        'fever': [
            "What is your current temperature?",
            "Have you had chills or sweating?",
            "How long have you had the fever?"
        ],
        'headache': [
            "Where exactly is the pain located? (forehead, temples, back of head)",
            "Is it a throbbing, sharp, or dull pain?",
            "Does light or sound make it worse?"
        ],
        'cough': [
            "Is it a dry cough or are you coughing up mucus?",
            "What color is the mucus? (clear, yellow, green, blood)",
            "Does it get worse at night?"
        ],
        'chest_pain': [
            "Is the pain sharp or crushing?",
            "Does it radiate to your arm, neck, or jaw?",
            "Does it get worse with breathing or movement?"
        ],
        'difficulty_breathing': [
            "Are you experiencing wheezing sounds?",
            "Can you lie flat without difficulty?",
            "Do your lips or fingertips look bluish?"
        ],
        'abdominal_pain': [
            "Where exactly is the pain? (upper, lower, left, right)",
            "Is it constant or does it come and go?",
            "Have you had any vomiting or diarrhea?"
        ],
        'dizziness': [
            "Is the room spinning around you?",
            "Does it happen when you stand up?",
            "Have you had any falls?"
        ],
        'fatigue': [
            "How is your sleep quality?",
            "Do you feel tired even after resting?",
            "Has your appetite changed?"
        ]
    }
    
    SEVERITY_QUESTIONS = {
        'severe': [
            "Are you able to perform daily activities?",
            "Have the symptoms been getting worse?",
            "Have you taken any emergency medications?"
        ],
        'moderate': [
            "Is the symptom interfering with your daily routine?",
            "Have you tried any over-the-counter medications?"
        ],
        'mild': [
            "How long have you had this symptom?",
            "Is this the first time you've experienced this?"
        ]
    }
    
    GENERAL_QUESTIONS = [
        "Have you traveled recently?",
        "Have you been in contact with anyone who is sick?",
        "Do you have any known allergies?",
        "Are you currently taking any medications?",
        "Do you have any chronic medical conditions?"
    ]
    
    @classmethod
    def generate_questions(cls, symptoms: List[str], severity: str, conditions: List[str]) -> List[Dict]:
        """Generate personalized follow-up questions."""
        questions = []
        question_id = 1
        
        # Symptom-specific questions (max 3 per symptom)
        for symptom in symptoms[:3]:  # Limit to first 3 symptoms
            if symptom in cls.SYMPTOM_QUESTIONS:
                for question_text in cls.SYMPTOM_QUESTIONS[symptom][:2]:  # 2 questions per symptom
                    questions.append({
                        'id': question_id,
                        'question': question_text,
                        'category': 'symptom_specific',
                        'related_to': symptom,
                        'answer_type': 'text',
                        'required': False
                    })
                    question_id += 1
        
        # Severity-based questions
        if severity in cls.SEVERITY_QUESTIONS:
            for question_text in cls.SEVERITY_QUESTIONS[severity][:2]:
                questions.append({
                    'id': question_id,
                    'question': question_text,
                    'category': 'severity',
                    'answer_type': 'text',
                    'required': False
                })
                question_id += 1
        
        # General health questions (if no pre-existing conditions)
        if not conditions:
            for question_text in cls.GENERAL_QUESTIONS[:3]:
                questions.append({
                    'id': question_id,
                    'question': question_text,
                    'category': 'general',
                    'answer_type': 'text',
                    'required': False
                })
                question_id += 1
        
        # Emergency check for severe symptoms
        if severity == 'severe':
            questions.insert(0, {
                'id': 0,
                'question': '🚨 You reported severe symptoms. Are you in immediate danger or experiencing a medical emergency?',
                'category': 'emergency',
                'answer_type': 'yes_no',
                'required': True
            })
        
        return questions[:8]  # Limit total questions to 8
```

**Add Endpoint (`backend/routes/symptom_routes.py`):**

```python
from ..ai_followup import FollowUpQuestionGenerator

@router.post("/api/symptoms/followup-questions")
def get_followup_questions(
    request: SymptomAnalysisRequest,
    current_user: User = Depends(get_current_user)
):
    """Generate AI follow-up questions based on symptoms."""
    questions = FollowUpQuestionGenerator.generate_questions(
        symptoms=request.symptoms,
        severity=request.severity,
        conditions=request.conditions
    )
    
    return {
        'questions': questions,
        'total_questions': len(questions),
        'estimated_time': f"{len(questions) * 30} seconds"
    }


@router.post("/api/symptoms/analyze-with-followup")
def analyze_with_followup(
    request: SymptomAnalysisRequest,
    followup_answers: Dict[int, str] = {},
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Analyze symptoms with follow-up answers for more accurate results."""
    
    # Perform regular analysis
    # ... existing analysis code ...
    
    # Enhance analysis with follow-up answers
    enhanced_notes = request.additional_notes
    for question_id, answer in followup_answers.items():
        enhanced_notes += f"\n- Q{question_id}: {answer}"
    
    # Store analysis with enhanced notes
    analysis = Analysis(
        user_id=current_user.id,
        # ... other fields ...
        additional_notes=enhanced_notes
    )
    
    db.add(analysis)
    db.commit()
    db.refresh(analysis)
    
    return analysis
```

### Frontend Component

**File: `frontend/src/FollowUpQuestions.js`**

```javascript
import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';

export default function FollowUpQuestions() {
  const navigate = useNavigate();
  const location = useLocation();
  const { symptomData } = location.state || {};
  
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!symptomData) {
      navigate('/symptom-check');
      return;
    }
    loadQuestions();
  }, []);

  const loadQuestions = async () => {
    try {
      const response = await fetch('http://127.0.0.1:8000/api/symptoms/followup-questions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('symptocare_token')}`
        },
        body: JSON.stringify(symptomData)
      });

      const data = await response.json();
      setQuestions(data.questions);
      setLoading(false);
    } catch (error) {
      console.error('Failed to load questions:', error);
      setLoading(false);
    }
  };

  const handleAnswer = (questionId, answer) => {
    setAnswers({ ...answers, [questionId]: answer });
  };

  const handleNext = () => {
    if (currentIndex < questions.length - 1) {
      setCurrentIndex(currentIndex + 1);
    }
  };

  const handlePrevious = () => {
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
    }
  };

  const handleSubmit = async () => {
    // Proceed to analysis with enhanced data
    try {
      const response = await fetch('http://127.0.0.1:8000/api/symptoms/analyze-with-followup', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('symptocare_token')}`
        },
        body: JSON.stringify({
          ...symptomData,
          followup_answers: answers
        })
      });

      const analysisData = await response.json();
      navigate('/results', { state: { analysisData } });
    } catch (error) {
      console.error('Analysis failed:', error);
      alert('Failed to analyze symptoms');
    }
  };

  const handleSkip = () => {
    // Go directly to analysis without follow-up
    navigate('/analysis', { state: { symptomData } });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin text-6xl mb-4">🔄</div>
          <p className="text-xl">Generating personalized questions...</p>
        </div>
      </div>
    );
  }

  if (questions.length === 0) {
    handleSkip();
    return null;
  }

  const currentQuestion = questions[currentIndex];
  const progress = ((currentIndex + 1) / questions.length) * 100;

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-50 p-6">
      <div className="max-w-3xl mx-auto">
        {/* Progress Bar */}
        <div className="mb-6">
          <div className="flex justify-between text-sm mb-2">
            <span>Question {currentIndex + 1} of {questions.length}</span>
            <button onClick={handleSkip} className="text-blue-500 hover:underline">
              Skip All →
            </button>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div 
              className="bg-gradient-to-r from-blue-500 to-purple-500 h-2 rounded-full transition-all duration-300"
              style={{ width: `${progress}%` }}
            ></div>
          </div>
        </div>

        {/* Question Card */}
        <div className="bg-white rounded-2xl shadow-xl p-8 mb-6">
          {currentQuestion.category === 'emergency' && (
            <div className="bg-red-100 border-2 border-red-500 rounded-lg p-4 mb-4">
              <p className="text-red-800 font-semibold">⚠️ Emergency Assessment</p>
            </div>
          )}
          
          <h2 className="text-2xl font-bold mb-6">{currentQuestion.question}</h2>
          
          {currentQuestion.answer_type === 'yes_no' ? (
            <div className="flex gap-4">
              <button
                onClick={() => handleAnswer(currentQuestion.id, 'yes')}
                className={`flex-1 py-4 px-6 rounded-lg border-2 font-semibold transition ${
                  answers[currentQuestion.id] === 'yes'
                    ? 'bg-blue-500 text-white border-blue-500'
                    : 'bg-white border-gray-300 hover:border-blue-300'
                }`}
              >
                ✓ Yes
              </button>
              <button
                onClick={() => handleAnswer(currentQuestion.id, 'no')}
                className={`flex-1 py-4 px-6 rounded-lg border-2 font-semibold transition ${
                  answers[currentQuestion.id] === 'no'
                    ? 'bg-blue-500 text-white border-blue-500'
                    : 'bg-white border-gray-300 hover:border-blue-300'
                }`}
              >
                ✗ No
              </button>
            </div>
          ) : (
            <textarea
              value={answers[currentQuestion.id] || ''}
              onChange={(e) => handleAnswer(currentQuestion.id, e.target.value)}
              placeholder="Type your answer here..."
              className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none"
              rows="4"
            />
          )}
          
          {currentQuestion.related_to && (
            <p className="mt-3 text-sm text-gray-500">
              Related to: <span className="font-semibold capitalize">{currentQuestion.related_to.replace('_', ' ')}</span>
            </p>
          )}
        </div>

        {/* Navigation Buttons */}
        <div className="flex gap-4">
          <button
            onClick={handlePrevious}
            disabled={currentIndex === 0}
            className="px-6 py-3 bg-gray-200 rounded-lg font-semibold hover:bg-gray-300 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            ← Previous
          </button>
          
          {currentIndex === questions.length - 1 ? (
            <button
              onClick={handleSubmit}
              className="flex-1 py-3 bg-gradient-to-r from-green-500 to-blue-500 text-white font-bold rounded-lg hover:scale-[1.02] transition"
            >
              Complete & Analyze 🎯
            </button>
          ) : (
            <button
              onClick={handleNext}
              className="flex-1 py-3 bg-gradient-to-r from-blue-500 to-purple-500 text-white font-bold rounded-lg hover:scale-[1.02] transition"
            >
              Next →
            </button>
          )}
        </div>

        {/* Stats */}
        <div className="mt-6 text-center text-sm text-gray-600">
          {Object.keys(answers).length} of {questions.length} questions answered
        </div>
      </div>
    </div>
  );
}
```

**Update routing flow in SymptomCheck.js:**

```javascript
// After symptom selection, navigate to follow-up questions
const handleSubmit = () => {
  navigate('/followup-questions', { 
    state: { 
      symptomData: {
        symptoms: selectedSymptoms,
        severity: severity,
        duration: duration,
        conditions: conditions
      }
    }
  });
};
```

---

## Feature 9: Voice Symptom Input (Speech-to-Text) 🎤

**Difficulty:** Hard | **Time:** 2-3 hours

### Backend

**Install dependency:**
```bash
pip install SpeechRecognition pydub
```

**Add Voice Processing (`backend/voice_processor.py`):**

```python
import speech_recognition as sr
from io import BytesIO
from typing import Dict, List
import re


class VoiceSymptomProcessor:
    """Process voice input and extract symptoms."""
    
    # Symptom keywords to detect
    SYMPTOM_KEYWORDS = {
        'fever': ['fever', 'temperature', 'hot', 'burning up'],
        'cough': ['cough', 'coughing'],
        'headache': ['headache', 'head pain', 'head hurts'],
        'sore_throat': ['sore throat', 'throat pain', 'throat hurts'],
        'fatigue': ['tired', 'fatigue', 'exhausted', 'weak', 'no energy'],
        'body_ache': ['body ache', 'body pain', 'muscles hurt', 'aching'],
        'nausea': ['nausea', 'sick to stomach', 'feel sick', 'queasy'],
        'dizziness': ['dizzy', 'lightheaded', 'spinning'],
        'difficulty_breathing': ['breathing', 'breathe', 'shortness of breath'],
        'chest_pain': ['chest pain', 'chest hurts'],
        'abdominal_pain': ['stomach pain', 'stomach ache', 'belly pain'],
        'skin_rash': ['rash', 'skin problem', 'itchy skin']
    }
    
    SEVERITY_KEYWORDS = {
        'severe': ['severe', 'really bad', 'terrible', 'unbearable', 'extreme'],
        'moderate': ['moderate', 'bad', 'pretty bad', 'concerning'],
        'mild': ['mild', 'slight', 'little bit', 'not too bad', 'gentle']
    }
    
    @classmethod
    def transcribe_audio(cls, audio_file: BytesIO) -> str:
        """Convert audio to text using speech recognition."""
        recognizer = sr.Recognizer()
        
        try:
            # Load audio file
            with sr.AudioFile(audio_file) as source:
                audio_data = recognizer.record(source)
                
            # Recognize speech
            text = recognizer.recognize_google(audio_data)
            return text
            
        except sr.UnknownValueError:
            raise ValueError("Could not understand audio")
        except sr.RequestError:
            raise ValueError("Speech recognition service unavailable")
    
    @classmethod
    def extract_symptoms(cls, text: str) -> Dict:
        """Extract symptoms, severity, and other info from transcribed text."""
        text_lower = text.lower()
        
        # Detect symptoms
        detected_symptoms = []
        for symptom, keywords in cls.SYMPTOM_KEYWORDS.items():
            for keyword in keywords:
                if keyword in text_lower:
                    detected_symptoms.append(symptom)
                    break
        
        # Detect severity
        severity = 'moderate'  # default
        for sev, keywords in cls.SEVERITY_KEYWORDS.items():
            for keyword in keywords:
                if keyword in text_lower:
                    severity = sev
                    break
        
        # Extract duration phrases
        duration = 'few_days'  # default
        if any(word in text_lower for word in ['today', 'just started', 'this morning']):
            duration = 'today'
        elif any(word in text_lower for word in ['week', 'seven days']):
            duration = 'week'
        elif any(word in text_lower for word in ['weeks', 'two weeks', 'long time']):
            duration = 'weeks'
        
        return {
            'transcription': text,
            'detected_symptoms': detected_symptoms,
            'severity': severity,
            'duration': duration,
            'confidence': len(detected_symptoms) > 0
        }
```

**Add Endpoint:**

```python
from fastapi import File,UploadFile
from ..voice_processor import VoiceSymptomProcessor

@router.post("/api/symptoms/voice-input")
async def process_voice_input(
    audio_file: UploadFile = File(...),
    current_user: User = Depends(get_current_user)
):
    """Process voice recording and extract symptoms."""
    try:
        # Read audio file
        audio_data = await audio_file.read()
        audio_buffer = BytesIO(audio_data)
        
        # Transcribe
        transcription = VoiceSymptomProcessor.transcribe_audio(audio_buffer)
        
        # Extract symptoms
        result = VoiceSymptomProcessor.extract_symptoms(transcription)
        
        return result
        
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail="Voice processing failed")
```

### Frontend Component

**File: `frontend/src/VoiceInput.js`**

```javascript
import React, { useState, useRef } from 'react';

export default function VoiceInput({ onSymptomDetected }) {
  const [isRecording, setIsRecording] = useState(false);
  const [transcription, setTranscription] = useState('');
  const [detectedSymptoms, setDetectedSymptoms] = useState([]);
  const [processing, setProcessing] = useState(false);
  
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      
      mediaRecorderRef.current = new MediaRecorder(stream);
      audioChunksRef.current = [];
      
      mediaRecorderRef.current.ondataavailable = (event) => {
        audioChunksRef.current.push(event.data);
      };
      
      mediaRecorderRef.current.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/wav' });
        await processAudio(audioBlob);
        
        // Stop all tracks
        stream.getTracks().forEach(track => track.stop());
      };
      
      mediaRecorderRef.current.start();
      setIsRecording(true);
    } catch (error) {
      console.error('Microphone access denied:', error);
      alert('Please allow microphone access');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const processAudio = async (audioBlob) => {
    setProcessing(true);
    
    try {
      const formData = new FormData();
      formData.append('audio_file', audioBlob, 'recording.wav');
      
      const response = await fetch('http://127.0.0.1:8000/api/symptoms/voice-input', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('symptocare_token')}`
        },
        body: formData
      });

      if (response.ok) {
        const data = await response.json();
        setTranscription(data.transcription);
        setDetectedSymptoms(data.detected_symptoms);
        
        // Pass detected symptoms back to parent
        if (onSymptomDetected) {
          onSymptomDetected(data);
        }
      } else {
        alert('Failed to process voice input');
      }
    } catch (error) {
      console.error('Voice processing failed:', error);
      alert('Voice processing failed');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="p-6 bg-white border-2 border-blue-300 rounded-lg">
      <h3 className="text-xl font-bold mb-4">🎤 Voice Symptom Input</h3>
      
      <div className="text-center">
        {!isRecording && !processing && (
          <button
            onClick={startRecording}
            className="mb-4 px-8 py-4 bg-gradient-to-r from-red-500 to-pink-500 text-white font-bold rounded-full hover:scale-110 transition-transform"
          >
            <span className="text-2xl">🎤</span>
            <span className="ml-2">Start Recording</span>
          </button>
        )}
        
        {isRecording && (
          <div>
            <div className="mb-4 text-6xl animate-pulse">🎙️</div>
            <p className="text-lg mb-4">Recording... Describe your symptoms</p>
            <button
              onClick={stopRecording}
              className="px-8 py-4 bg-red-600 text-white font-bold rounded-full hover:bg-red-700"
            >
              ⏹️ Stop Recording
            </button>
          </div>
        )}
        
        {processing && (
          <div>
            <div className="mb-4 text-6xl animate-spin">🔄</div>
            <p className="text-lg">Processing your voice...</p>
          </div>
        )}
      </div>
      
      {transcription && (
        <div className="mt-6">
          <h4 className="font-semibold mb-2">Transcription:</h4>
          <p className="p-3 bg-gray-100 rounded-lg italic">"{transcription}"</p>
        </div>
      )}
      
      {detectedSymptoms.length > 0 && (
        <div className="mt-4">
          <h4 className="font-semibold mb-2">Detected Symptoms:</h4>
          <div className="flex flex-wrap gap-2">
            {detectedSymptoms.map((symptom) => (
              <span key={symptom} className="px-3 py-1 bg-blue-100 text-blue-800 rounded-full text-sm font-semibold">
                {symptom.replace('_', ' ')}
              </span>
            ))}
          </div>
        </div>
      )}
      
      <p className="mt-4 text-sm text-gray-500">
        💡 Tip: Speak clearly and describe all your symptoms, their severity, and how long you've had them.
      </p>
    </div>
  );
}
```

---

## Feature 10: AI Follow-up Chat Assistant 💬

**Difficulty:** Very Hard | **Time:** 3-4 hours

### Backend Setup

**Install dependency:**
```bash
pip install groq  # or openai
```

**Update `.env`:**
```
GROQ_API_KEY=your_groq_api_key_here
```

**Create Chat Service (`backend/chat_service.py`):**

```python
from groq import Groq
import os
from typing import List, Dict
from datetime import datetime


class HealthChatAssistant:
    """AI-powered health chat assistant."""
    
    def __init__(self):
        self.client = Groq(api_key=os.getenv('GROQ_API_KEY'))
        self.model = "llama-3.3-70b-versatile"
    
    def create_system_prompt(self, user_context: Dict = None) -> str:
        """Create system prompt with user context."""
        base_prompt = """You are a helpful health assistant for SymptoCare. 
        
Your role:
- Answer health-related questions clearly and accurately
- Provide general health advice and wellness tips
- Help users understand their symptoms better
- ALWAYS emphasize seeking professional medical help for serious concerns
- Be empathetic and supportive

IMPORTANT:
- You are NOT a replacement for a doctor
- Do not diagnose conditions definitively
- For emergencies, always tell users to call 911 or go to ER
- Keep responses concise (2-3 paragraphs maximum)"""

        if user_context:
            if user_context.get('recent_symptoms'):
                base_prompt += f"\n\nUser's recent symptoms: {', '.join(user_context['recent_symptoms'])}"
            if user_context.get('risk_level'):
                base_prompt += f"\nRecent risk assessment: {user_context['risk_level']}"
        
        return base_prompt
    
    async def chat(self, 
                   message: str, 
                   conversation_history: List[Dict] = None,
                   user_context: Dict = None) -> str:
        """Generate chat response."""
        
        if conversation_history is None:
            conversation_history = []
        
        # Build messages array
        messages = [
            {"role": "system", "content": self.create_system_prompt(user_context)}
        ]
        
        # Add conversation history
        messages.extend(conversation_history)
        
        # Add current message
        messages.append({"role": "user", "content": message})
        
        try:
            # Generate response
            response = self.client.chat.completions.create(
                model=self.model,
                messages=messages,
                max_tokens=500,
                temperature=0.7
            )
            
            return response.choices[0].message.content
            
        except Exception as e:
            return f"I apologize, but I'm having trouble responding right now. Please try again or consult a healthcare professional for medical advice."
```

**Add Models (`backend/models.py`):**

```python
class ChatConversation(Base):
    __tablename__ = "chat_conversations"
    
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    title = Column(String(200), default="New Conversation")
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))
    
    # Relationships
    user = relationship("User", backref="chat_conversations")
    messages = relationship("ChatMessage", back_populates="conversation", cascade="all, delete-orphan")


class ChatMessage(Base):
    __tablename__ = "chat_messages"
    
    id = Column(Integer, primary_key=True, index=True)
    conversation_id = Column(Integer, ForeignKey("chat_conversations.id"), nullable=False)
    role = Column(String(20), nullable=False)  # user or assistant
    content = Column(Text, nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    
    # Relationship
    conversation = relationship("ChatConversation", back_populates="messages")
```

**Add Chat Routes (`backend/routes/chat_routes.py`):**

```python
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from datetime import datetime, timezone

from ..database import get_db
from ..models import User, ChatConversation, ChatMessage, Analysis
from ..chat_service import HealthChatAssistant
from ..auth import get_current_user

router = APIRouter(prefix="/api/chat", tags=["Chat"])

chat_assistant = HealthChatAssistant()


@router.post("/conversations/")
def create_conversation(
    title: str = "New Conversation",
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Create a new chat conversation."""
    conversation = ChatConversation(
        user_id=current_user.id,
        title=title
    )
    
    db.add(conversation)
    db.commit()
    db.refresh(conversation)
    
    return conversation


@router.get("/conversations/")
def get_conversations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get all user's chat conversations."""
    conversations = db.query(ChatConversation).filter(
        ChatConversation.user_id == current_user.id
    ).order_by(ChatConversation.updated_at.desc()).all()
    
    return conversations


@router.post("/conversations/{conversation_id}/message")
async def send_message(
    conversation_id: int,
    message: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Send a message and get AI response."""
    
    # Verify conversation belongs to user
    conversation = db.query(ChatConversation).filter(
        ChatConversation.id == conversation_id,
        ChatConversation.user_id == current_user.id
    ).first()
    
    if not conversation:
        raise HTTPException(status_code=404, detail="Conversation not found")
    
    # Get conversation history
    history_messages = db.query(ChatMessage).filter(
        ChatMessage.conversation_id == conversation_id
    ).order_by(ChatMessage.created_at).limit(10).all()  # Last 10 messages
    
    conversation_history = [
        {"role": msg.role, "content": msg.content}
        for msg in history_messages
    ]
    
    # Get user context (recent analyses)
    recent_analysis = db.query(Analysis).filter(
        Analysis.user_id == current_user.id
    ).order_by(Analysis.created_at.desc()).first()
    
    user_context = {}
    if recent_analysis:
        user_context = {
            'recent_symptoms': recent_analysis.symptoms,
            'risk_level': recent_analysis.risk_level
        }
    
    # Generate AI response
    ai_response = await chat_assistant.chat(
        message=message,
        conversation_history=conversation_history,
        user_context=user_context
    )
    
    # Save user message
    user_message = ChatMessage(
        conversation_id=conversation_id,
        role="user",
        content=message
    )
    db.add(user_message)
    
    # Save AI response
    assistant_message = ChatMessage(
        conversation_id=conversation_id,
        role="assistant",
        content=ai_response
    )
    db.add(assistant_message)
    
    # Update conversation timestamp
    conversation.updated_at = datetime.now(timezone.utc)
    
    db.commit()
    db.refresh(user_message)
    db.refresh(assistant_message)
    
    return {
        "user_message": user_message,
        "assistant_message": assistant_message
    }


@router.get("/conversations/{conversation_id}/messages")
def get_messages(
    conversation_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get all messages in a conversation."""
    
    # Verify conversation belongs to user
    conversation = db.query(ChatConversation).filter(
        ChatConversation.id == conversation_id,
        ChatConversation.user_id == current_user.id
    ).first()
    
    if not conversation:
        raise HTTPException(status_code=404, detail="Conversation not found")
    
    messages = db.query(ChatMessage).filter(
        ChatMessage.conversation_id == conversation_id
    ).order_by(ChatMessage.created_at).all()
    
    return messages
```

### Frontend Component

**File: `frontend/src/ChatAssistant.js`**

```javascript
import React, { useState, useEffect, useRef } from 'react';

export default function ChatAssistant() {
  const [conversations, setConversations] = useState([]);
  const [activeConversation, setActiveConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    loadConversations();
  }, []);

  useEffect(() => {
    if (activeConversation) {
      loadMessages(activeConversation);
    }
  }, [activeConversation]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const loadConversations = async () => {
    try {
      const response = await fetch('http://127.0.0.1:8000/api/chat/conversations/', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('symptocare_token')}`
        }
      });
      const data = await response.json();
      setConversations(data);
      
      if (data.length > 0 && !activeConversation) {
        setActiveConversation(data[0].id);
      }
    } catch (error) {
      console.error('Failed to load conversations:', error);
    }
  };

  const loadMessages = async (conversationId) => {
    try {
      const response = await fetch(`http://127.0.0.1:8000/api/chat/conversations/${conversationId}/messages`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('symptocare_token')}`
        }
      });
      const data = await response.json();
      setMessages(data);
    } catch (error) {
      console.error('Failed to load messages:', error);
    }
  };

  const createNewConversation = async () => {
    try {
      const response = await fetch('http://127.0.0.1:8000/api/chat/conversations/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('symptocare_token')}`
        },
        body: JSON.stringify({ title: 'New Conversation' })
      });
      
      const newConv = await response.json();
      setConversations([newConv, ...conversations]);
      setActiveConversation(newConv.id);
      setMessages([]);
    } catch (error) {
      console.error('Failed to create conversation:', error);
    }
  };

  const sendMessage = async () => {
    if (!input.trim() || !activeConversation) return;
    
    setSending(true);
    const userMessage = input;
    setInput('');
    
    try {
      const response = await fetch(`http://127.0.0.1:8000/api/chat/conversations/${activeConversation}/message`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('symptocare_token')}`
        },
        body: JSON.stringify({ message: userMessage })
      });

      const data = await response.json();
      setMessages([...messages, data.user_message, data.assistant_message]);
    } catch (error) {
      console.error('Failed to send message:', error);
      alert('Failed to send message');
    } finally {
      setSending(false);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Sidebar */}
      <div className="w-64 bg-white border-r border-gray-200 flex flex-col">
        <div className="p-4 border-b border-gray-200">
          <button
            onClick={createNewConversation}
            className="w-full py-2 px-4 bg-blue-500 text-white rounded-lg hover:bg-blue-600 font-semibold"
          >
            + New Chat
          </button>
        </div>
        
        <div className="flex-1 overflow-y-auto">
          {conversations.map((conv) => (
            <div
              key={conv.id}
              onClick={() => setActiveConversation(conv.id)}
              className={`p-3 cursor-pointer hover:bg-gray-50 border-b border-gray-100 ${
                activeConversation === conv.id ? 'bg-blue-50 border-l-4 border-blue-500' : ''
              }`}
            >
              <p className="font-semibold truncate">{conv.title}</p>
              <p className="text-xs text-gray-500">{new Date(conv.updated_at).toLocaleDateString()}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Chat Area */}
      <div className="flex-1 flex flex-col">
        {/* Header */}
        <div className="bg-white border-b border-gray-200 p-4">
          <h2 className="text-xl font-bold">💬 Health Chat Assistant</h2>
          <p className="text-sm text-gray-600">Ask me anything about health and wellness</p>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.length === 0 && (
            <div className="text-center py-12 text-gray-500">
              <p className="text-6xl mb-4">👋</p>
              <p className="text-xl">Start a conversation!</p>
              <p className="mt-2">Ask me about symptoms, health tips, or medical guidance</p>
            </div>
          )}
          
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[70%] p-4 rounded-lg ${
                  msg.role === 'user'
                    ? 'bg-blue-500 text-white'
                    : 'bg-white border border-gray-200'
                }`}
              >
                <p className="whitespace-pre-wrap">{msg.content}</p>
                <p className={`text-xs mt-2 ${msg.role === 'user' ? 'text-blue-100' : 'text-gray-500'}`}>
                  {new Date(msg.created_at).toLocaleTimeString()}
                </p>
              </div>
            </div>
          ))}
          
          {sending && (
            <div className="flex justify-start">
              <div className="bg-white border border-gray-200 p-4 rounded-lg">
                <div className="flex items-center gap-2">
                  <div className="animate-bounce">💭</div>
                  <span>Thinking...</span>
                </div>
              </div>
            </div>
          )}
          
          <div ref={messagesEndRef} />
        </div>

        {/* Input */}
        <div className="bg-white border-t border-gray-200 p-4">
          <div className="flex gap-2">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder="Type your message..."
              className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 resize-none"
              rows="2"
              disabled={sending}
            />
            <button
              onClick={sendMessage}
              disabled={!input.trim() || sending}
              className="px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:bg-gray-300 disabled:cursor-not-allowed font-semibold"
            >
              Send
            </button>
          </div>
          <p className="text-xs text-gray-500 mt-2">
            💡 Press Enter to send, Shift+Enter for new line
          </p>
        </div>
      </div>
    </div>
  );
}
```

---

## Summary & Next Steps

All 10 features are now implemented! Here's the completion status:

✅ **Completed Features:**
1. Emergency Warning Alerts
2. Health History Timeline
3. Daily Health Check-in System
4. Medicine Tracker with Reminders
5. Family Member Profiles
6. Downloadable PDF Health Report
7. Multi-language Support (English + Telugu)
8. AI Follow-up Questions
9. Voice Symptom Input
10. AI Follow-up Chat Assistant

**To activate all features:**

1. **Update database**: Run migrations or recreate database with new models
2. **Install dependencies**: `pip install -r backend/requirements.txt`
3. **Register all routers** in `backend/main.py`
4. **Add routes** to frontend routing
5. **Update navigation** to include new features

**Recommended implementation order:** 1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 → 9 → 10
