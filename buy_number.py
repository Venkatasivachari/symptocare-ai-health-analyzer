"""Buy a Twilio phone number and test SMS."""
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

# 1. Check account status
account = client.api.accounts(SID).fetch()
print(f"Account: {account.friendly_name}")
print(f"Status: {account.status}")
print(f"Type: {account.type}")

# 2. Check balance
balance = client.api.accounts(SID).balance.fetch()
print(f"Balance: {balance.currency} {balance.balance}")

# 3. Check if we already own a number
owned = client.incoming_phone_numbers.list(limit=5)
if owned:
    print(f"\nAlready own {len(owned)} number(s):")
    for n in owned:
        sms_cap = n.capabilities.get("sms", False) if n.capabilities else False
        print(f"  {n.phone_number} - SMS: {sms_cap}")
    bought = owned[0]
else:
    # 4. Find and buy a US number with SMS capability
    print("\nSearching for available US numbers...")
    available = client.available_phone_numbers("US").local.list(
        sms_enabled=True, limit=5
    )
    if not available:
        print("No local numbers. Trying toll-free...")
        available = client.available_phone_numbers("US").toll_free.list(
            sms_enabled=True, limit=5
        )

    if not available:
        print("ERROR: No numbers available to purchase!")
        exit(1)

    chosen = available[0]
    print(f"Purchasing: {chosen.phone_number} ({chosen.locality}, {chosen.region})")

    bought = client.incoming_phone_numbers.create(
        phone_number=chosen.phone_number
    )
    print(f"SUCCESS! Purchased: {bought.phone_number}")
    print(f"SID: {bought.sid}")

print(f"\n--- Your Twilio From Number: {bought.phone_number} ---")
print(f"\nUpdate your .env with:")
print(f"TWILIO_ACCOUNT_SID={SID}")
print(f"TWILIO_AUTH_TOKEN={TOKEN}")
print(f"TWILIO_FROM_NUMBER={bought.phone_number}")
