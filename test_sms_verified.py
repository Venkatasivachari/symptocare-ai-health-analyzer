"""Test sending SMS to the verified number."""
import os
from pathlib import Path
from dotenv import load_dotenv
from twilio.rest import Client

load_dotenv(Path(__file__).resolve().parent / "backend" / ".env")

SID = os.getenv("TWILIO_ACCOUNT_SID")
TOKEN = os.getenv("TWILIO_AUTH_TOKEN")
FROM = os.getenv("TWILIO_FROM_NUMBER")
if not all([SID, TOKEN, FROM]):
    raise SystemExit("Set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_FROM_NUMBER in backend/.env")

client = Client(SID, TOKEN)

test_to = os.getenv("SMS_TEST_PHONE", "+91XXXXXXXXXX")
print(f"Sending test SMS to verified number {test_to}...")
try:
    msg = client.messages.create(
        body="SymptoCare Test - Real SMS is working! Your health reports will be sent via this number.",
        from_=FROM,
        to=test_to,
    )
    print(f"SUCCESS! Message SID: {msg.sid}")
    print(f"Status: {msg.status}")
    print(f"From: {FROM}")
    print(f"To: {test_to}")
except Exception as e:
    print(f"FAILED: {e}")
