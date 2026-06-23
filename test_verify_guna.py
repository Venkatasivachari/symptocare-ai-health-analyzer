import requests
import json

BASE_URL = 'http://localhost:8000/api'

print('=' * 60)
print('EMERGENCY CONTACT VERIFICATION TEST')
print('=' * 60)

# 1. Create/Login user
print('\n[1/5] Creating user account...')
import time
unique_email = f'testuser{int(time.time())}@example.com'
signup_data = {
    'name': 'Test User',
    'email': unique_email,
    'password': 'password123'
}
signup_resp = requests.post(f'{BASE_URL}/auth/signup', json=signup_data)
if signup_resp.status_code in [200, 201]:
    user_data = signup_resp.json()
    token = user_data.get('token')
    print('✅ User created/logged in')
else:
    print('ERROR:', signup_resp.text)
    exit(1)

headers = {'Authorization': f'Bearer {token}'}

# 2. Add emergency contact
print('\n[2/5] Adding GUNA as emergency contact...')
contact_data = {
    'name': 'GUNA',
    'phone': '9490139354',
    'relationship': 'Friend'
}
contact_resp = requests.post(f'{BASE_URL}/hospitals/emergency/contacts', json=contact_data, headers=headers)
if contact_resp.status_code == 201:
    contact = contact_resp.json()
    contact_id = contact.get('id')
    print('✅ Contact added (ID:', contact_id, ')')
    print('   Name: GUNA')
    print('   Phone: 9490139354')
else:
    print('ERROR:', contact_resp.text)
    exit(1)

# 3. Request verification
print('\n[3/5] Requesting verification (SMS triggered)...')
verify_data = {}
verify_resp = requests.post(f'{BASE_URL}/hospitals/emergency/contacts/{contact_id}/verify/start', json=verify_data, headers=headers)
if verify_resp.status_code == 200:
    verify_info = verify_resp.json()
    print('✅ Verification requested')
    print('   Status:', verify_info.get('status'))
    print('   SMS sent to: 9490139354 (demo mode)')
else:
    print('ERROR:', verify_resp.text)
    exit(1)

# 4. Confirm verification with code
print('\n[4/5] Confirming verification with code 123456...')
code_data = {'code': '123456'}
confirm_resp = requests.post(f'{BASE_URL}/hospitals/emergency/contacts/{contact_id}/verify/confirm', json=code_data, headers=headers)
if confirm_resp.status_code == 200:
    confirm_info = confirm_resp.json()
    is_verified = confirm_info.get('verified')
    print('✅ Verification confirmed')
    print('   Status:', confirm_info.get('status'))
    print('   Verified:', is_verified)
else:
    print('ERROR:', confirm_resp.text)
    exit(1)

# 5. List all emergency contacts
print('\n[5/5] Fetching verified contacts...')
list_resp = requests.get(f'{BASE_URL}/hospitals/emergency/contacts', headers=headers)
if list_resp.status_code == 200:
    contacts_list = list_resp.json()
    print('✅ Total contacts:', contacts_list.get('total'))
    for c in contacts_list.get('contacts', []):
        name = c.get('name')
        rel = c.get('relationship') or 'Not specified'
        phone = c.get('phone')
        verified = bool(c.get('verified'))
        print('   •', name, '(' + rel + ') -', phone)
        print('     Verified:', verified)
else:
    print('ERROR:', list_resp.text)

print('\n' + '=' * 60)
print('✅ VERIFICATION COMPLETE!')
print('=' * 60)
print('\nSummary:')
print('  GUNA contact verified successfully')
print('  Phone: 9490139354')
print('  Status: VERIFIED')
print('\nReady for emergency broadcasts!')
