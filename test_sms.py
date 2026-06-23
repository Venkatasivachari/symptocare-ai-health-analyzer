"""Check verified numbers and test sending SMS."""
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

# Check verified outgoing caller IDs (these are the numbers you CAN send to on trial)
print("=== Verified Caller IDs (numbers you can send SMS to) ===")
verified = client.outgoing_caller_ids.list(limit=10)
if verified:
    for v in verified:
        print(f"  {v.phone_number} - {v.friendly_name}")
else:
    print("  No verified numbers found!")

# Try sending a test SMS to the number used in the screenshot
test_to = os.getenv("SMS_TEST_PHONE", "+91XXXXXXXXXX")
print(f"\n=== Attempting to send test SMS to {test_to} ===")
try:
    msg = client.messages.create(
        body="Test from SymptoCare - SMS is working!",
        from_=FROM,
        to=test_to,
    )
    print(f"SUCCESS! Message SID: {msg.sid}")
    print(f"Status: {msg.status}")
except Exception as e:
    print(f"FAILED: {e}")
    print("\nThis number may not be verified. On Twilio trial accounts,")
    print("you can only send SMS to numbers you have verified.")
    print(f"Go to: https://console.twilio.com/ -> Verified Caller IDs")
    print(f"Add {test_to} as a verified number, then try again.")
