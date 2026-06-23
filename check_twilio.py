"""Check Twilio account and find available numbers."""
from twilio.rest import Client
from dotenv import load_dotenv
import os

load_dotenv("backend/.env")
sid = os.getenv("TWILIO_ACCOUNT_SID")
token = os.getenv("TWILIO_AUTH_TOKEN")
client = Client(sid, token)

# Check account
account = client.api.accounts(sid).fetch()
print(f"Account: {account.friendly_name}")
print(f"Status: {account.status}")
print(f"Type: {account.type}")

# Check balance
balance = client.api.accounts(sid).balance.fetch()
print(f"Balance: {balance.currency} {balance.balance}")

# Check existing numbers
nums = client.incoming_phone_numbers.list(limit=5)
print(f"\nOwned numbers: {len(nums)}")
for n in nums:
    sms_ok = n.capabilities.get("sms", False) if n.capabilities else "?"
    print(f"  {n.phone_number} - SMS: {sms_ok}")

# Search for available US numbers (free on Twilio trial)
print("\nSearching for available US numbers (free on trial)...")
try:
    available = client.available_phone_numbers("US").local.list(sms_enabled=True, limit=3)
    for a in available:
        print(f"  Available: {a.phone_number} ({a.locality}, {a.region})")
    if not available:
        print("  No US numbers available. Trying toll-free...")
        available = client.available_phone_numbers("US").toll_free.list(sms_enabled=True, limit=3)
        for a in available:
            print(f"  Available toll-free: {a.phone_number}")
except Exception as e:
    print(f"Search error: {e}")
