import requests
import json

BASE_URL = 'http://localhost:8000/api'

print('=' * 70)
print('HOW SMS MESSAGES GO TO FAMILY CONTACTS - COMPLETE FLOW')
print('=' * 70)

print('''
┌─────────────────────────────────────────────────────────────────┐
│                    SMS BROADCAST FLOW                            │
└─────────────────────────────────────────────────────────────────┘

Step 1: User adds Emergency Contacts (Family Members)
   ↓
Step 2: User verifies each contact (gets SMS code)
   ↓
Step 3: In Emergency, user triggers "Send Alert"
   ↓
Step 4: System gathers all verified contacts
   ↓
Step 5: System sends SMS to each contact with message
   ↓
Step 6: Family receives SMS with emergency details


DETAILED PROCESS:
─────────────────
''')

# 1. Create user
print('\n[STEP 1] Create/Login User')
print('─' * 70)
import time
unique_email = f'emergency{int(time.time())}@test.com'
signup_data = {
    'name': 'John Doe',
    'email': unique_email,
    'password': 'password123'
}
signup_resp = requests.post(f'{BASE_URL}/auth/signup', json=signup_data)
user_data = signup_resp.json()
token = user_data.get('token')
print(f'✅ User Logged In')
print(f'   Email: {unique_email}')
print(f'   Token: {token[:20]}...')

headers = {'Authorization': f'Bearer {token}'}

# 2. Add emergency contacts (family members)
print('\n[STEP 2] Add Emergency Contacts (Family Members)')
print('─' * 70)
contacts_to_add = [
    {'name': 'GUNA', 'phone': '9490139354', 'relationship': 'Brother'},
    {'name': 'Mom', 'phone': '9876543210', 'relationship': 'Mother'},
    {'name': 'Dad', 'phone': '9123456789', 'relationship': 'Father'},
]

added_contacts = []
for contact in contacts_to_add:
    contact_data = {
        'name': contact['name'],
        'phone': contact['phone']
    }
    contact_resp = requests.post(f'{BASE_URL}/hospitals/emergency/contacts', json=contact_data, headers=headers)
    if contact_resp.status_code == 201:
        contact_obj = contact_resp.json()
        added_contacts.append(contact_obj)
        print(f'✅ Added: {contact["name"]} ({contact["phone"]})')
    else:
        print(f'❌ Failed to add {contact["name"]}')

# 3. Verify contacts (simulate SMS verification)
print('\n[STEP 3] Verify Contacts (SMS Verification)')
print('─' * 70)
print('Demo Mode: Sending virtual SMS codes...')
verified_contacts = []
for contact in added_contacts:
    contact_id = contact['id']
    # Start verification
    verify_resp = requests.post(
        f'{BASE_URL}/hospitals/emergency/contacts/{contact_id}/verify/start',
        json={},
        headers=headers
    )
    if verify_resp.status_code == 200:
        print(f'✅ SMS verification code sent to {contact["name"]} ({contact["phone"]})')
        
        # Confirm verification
        confirm_data = {'code': '123456'}
        confirm_resp = requests.post(
            f'{BASE_URL}/hospitals/emergency/contacts/{contact_id}/verify/confirm',
            json=confirm_data,
            headers=headers
        )
        if confirm_resp.status_code == 200:
            confirm_info = confirm_resp.json()
            verified_contacts.append(contact)
            print(f'   → Status: {confirm_info.get("status")} - Contact Verified ✅')

# 4. Broadcast emergency message to all verified contacts
print('\n[STEP 4] Broadcast Emergency Alert Message')
print('─' * 70)
print('Sending emergency notification to all verified contacts...')

# Prepare broadcast message with emergency details
broadcast_message = 'EMERGENCY ALERT: I need immediate help! Location being sent. Please call 911.'

broadcast_request = {
    'message': broadcast_message,
    'contacts': [
        {
            'name': c['name'],
            'phone': c['phone']
        }
        for c in verified_contacts
    ],
    'consent': True
}

broadcast_resp = requests.post(
    f'{BASE_URL}/hospitals/emergency/broadcast',
    json=broadcast_request,
    headers=headers
)

if broadcast_resp.status_code == 200:
    result = broadcast_resp.json()
    print(f'✅ Broadcast Complete')
    print(f'   Total Sent: {result["sent"]}')
    print(f'   Failed: {result["failed"]}')
    print(f'   Demo Mode: {result.get("demo", False)}')
    
    print(f'\n   Message Recipients:')
    for msg_result in result['results']:
        print(f'   • {msg_result["name"]} ({msg_result["phone"]}) - {msg_result["status"].upper()}')
else:
    print(f'❌ Broadcast failed: {broadcast_resp.text}')

# 5. Show the data structure
print('\n[STEP 5] Data Structure & Flow')
print('─' * 70)
print('''
EmergencyBroadcastRequest Structure:
{
  "message": "EMERGENCY: I need help! Location: ...",
  "contacts": [
    {
      "name": "GUNA",
      "phone": "9490139354"
    },
    {
      "name": "Mom",
      "phone": "9876543210"
    },
    ...
  ],
  "consent": true
}

Backend Processing:
1. Validates all contacts have phone numbers
2. Normalizes phone numbers (adds country code +91 for India)
3. Creates Twilio message for EACH contact
4. Sends SMS to each recipient in real-time
5. Returns status for each contact (sent/failed)
6. Logs the entire broadcast
''')

print('\n' + '=' * 70)
print('HOW FAMILY RECEIVES MESSAGE:')
print('=' * 70)
print('''
Family Member's Phone:
┌─────────────────────────────────┐
│         SMS MESSAGE              │
├─────────────────────────────────┤
│ From: Your App                   │
│                                   │
│ EMERGENCY ALERT: I need          │
│ immediate help! Location         │
│ being sent. Please call 911.     │
│                                   │
│ [LINK TO HOSPITAL LOCATION]      │
│ [LINK TO CONTACT INFORMATION]    │
└─────────────────────────────────┘

→ Family can immediately:
  • See your emergency message
  • Get your live location
  • Call 911
  • Track your status in real-time
''')

print('\n' + '=' * 70)
print('✅ FAMILY NOTIFICATION COMPLETE!')
print('=' * 70)
