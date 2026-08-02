"""Verify a phone number so it can receive SMS on trial account."""
import os
from pathlib import Path
from dotenv import load_dotenv
from twilio.rest import Client

load_dotenv(Path(__file__).resolve().parent / "backend" / ".env")

SID = os.getenv("TWILIO_ACCOUNT_SID")
TOKEN = os.getenv("TWILIO_AUTH_TOKEN")
if not SID or not TOKEN:
    raise SystemExit("Set TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN in backend/.env")

client = Client(SID, TOKEN)

phone = os.getenv("SMS_TEST_PHONE", "+91XXXXXXXXXX")
print(f"Requesting verification for {phone}...")
print("A call/SMS will be sent to this number with a verification code.")
try:
    validation = client.validation_requests.create(
        friendly_name="Karthik",
        phone_number=phone,
    )
    print(f"Verification initiated!")
    print(f"Call SID: {validation.call_sid}")
    print(f"Validation code: {validation.validation_code}")
    print(f"\nTwilio will CALL {phone} and ask them to enter the code: {validation.validation_code}")
    print("Once verified, SMS can be sent to this number.")
except Exception as e:
    print(f"Error: {e}")
