# Backend: FastAPI for SymptoCare

## Setup Instructions
1. Create a Python virtual environment:
   python -m venv venv
2. Activate the virtual environment:
   - Windows: venv\Scripts\activate
   - macOS/Linux: source venv/bin/activate
3. Install FastAPI and Uvicorn:
   pip install fastapi uvicorn
4. Create main.py with a sample FastAPI app.
5. Run the server:
   uvicorn main:app --reload

## Emergency SMS (Twilio)
Set these environment variables in backend/.env to enable SMS broadcast:

TWILIO_ACCOUNT_SID=your_account_sid
TWILIO_AUTH_TOKEN=your_auth_token
TWILIO_FROM_NUMBER=+1234567890
SMS_DEFAULT_COUNTRY_CODE=91

Install dependencies:
pip install -r requirements.txt

## Directory Structure
- main.py
- requirements.txt
- venv/

---
Add AI logic and endpoints as the project evolves.
