"""
HOW TO ENABLE REAL SMS MESSAGES - STEP BY STEP GUIDE
=====================================================

CURRENT STATUS: Demo Mode (SMS_DEMO_MODE=1)
DESIRED STATUS: Real SMS (SMS_DEMO_MODE=0)

WHAT YOU NEED:
==============

To send REAL SMS messages to family contacts, you need:
1. Twilio Account (FREE with $15 credit)
2. Account SID
3. Auth Token
4. Twilio Phone Number (you get one free)
5. Verify Service SID

STEP 1: CREATE TWILIO ACCOUNT
=============================
1. Go to: https://www.twilio.com/try-twilio
2. Sign up with email
3. Verify email and phone
4. Choose "SMS" as use case
5. You get $15 free credit

STEP 2: GET YOUR CREDENTIALS
============================

From Twilio Dashboard:
  → API Keys & Tokens section
  → Copy: Account SID (looks like: ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx)
  → Copy: Auth Token (looks like: long_secret_token_xxxxxx)
  → Phone Numbers section
  → Your Twilio Number (looks like: +1234567890 or similar)

STEP 3: CREATE VERIFY SERVICE
============================

1. Go to Twilio Console
2. Products → Verify
3. Click "Create Service"
4. Name: "SymptoCare Emergency"
5. Get Service SID (looks like: VAxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx)

STEP 4: UPDATE .ENV FILE
========================

Edit: backend/.env

Change from:
───────────
SMS_DEMO_MODE=1
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_FROM_NUMBER=
TWILIO_VERIFY_SERVICE_SID=

To:
─────
SMS_DEMO_MODE=0
TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_AUTH_TOKEN=your_auth_token_here
TWILIO_FROM_NUMBER=+1234567890
TWILIO_VERIFY_SERVICE_SID=VAxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx

STEP 5: RESTART BACKEND
======================

Stop all servers and restart:
  → Kill Python and Node processes
  → Start backend fresh
  → Start frontend fresh

STEP 6: TEST REAL SMS
====================

Your app will now send REAL SMS messages when:
  1. User clicks "Verify" on contact
     → Real SMS code sent to contact phone
     → Contact must enter real code
  
  2. User clicks "Send Alert"
     → Real SMS sent to all verified contacts
     → Contains your location and message
     → Family receives actual SMS on their phone


PRICING:
========
Twilio Pricing:
  • SMS: ~$0.0075 per message
  • Verify: ~$0.05 per verification
  • Free trial: $15 credit (~2000 SMS)
  
Your Test:
  • Add 3 contacts + verify = ~$0.20 cost
  • Send 1 alert to 3 contacts = ~$0.023 cost
  • Total cost = ~$0.25


PROS of REAL SMS:
=================
✅ Family actually receives SMS notifications
✅ Real emergency alerts in production
✅ Works on ANY family member phone
✅ No app install needed for family
✅ Standard SMS - guaranteed delivery


CONS of DEMO MODE:
==================
❌ Messages are simulated (not real)
❌ Family won't receive anything
❌ Only for testing/development
❌ Code verification not real


EXAMPLE WORKFLOW (Real SMS):
===========================

1. Add Contact: GUNA (9490139354)
   ↓
2. Click "Verify"
   → Real SMS sent to 9490139354:
     "Your SymptoCare verification code is: 123456"
   ↓
3. GUNA enters received code
   ↓
4. Contact verified ✅
   ↓
5. Emergency happens
   ↓
6. Click "Send Alert"
   → Real SMS sent to GUNA:
     "EMERGENCY ALERT: I need immediate help!
      Location: 19.0760° N, 72.8777° E
      View: [LINK]
      Call 911"
   ↓
7. GUNA receives SMS on phone ✅
   ↓
8. GUNA can see your location and help


TROUBLESHOOTING:
================

If real SMS not working:
  → Check .env has SMS_DEMO_MODE=0
  → Check all credentials are correct (no spaces)
  → Restart backend after .env change
  → Check Twilio account has credit
  → Check phone number format: +91XXXXXXXXXX (India)

If code not received:
  → Check phone number is correct
  → Check country code is +91 (for India)
  → Check SMS_DEFAULT_COUNTRY_CODE=91 in .env
  → Wait 1-2 minutes for SMS
  → Try from different Twilio number


CURRENT CONFIGURATION:
======================
Location: C:\\Users\\dilli_nt0m70q\\OneDrive\\Desktop\\hackton\\SymptoCare\\backend\\.env

Current values:
  GROQ_API_KEY=your_groq_api_key_here
  GROQ_MODEL=llama-3.3-70b-versatile
  SMS_DEMO_MODE=1                          ← Change to 0 for real SMS
  SMS_DEFAULT_COUNTRY_CODE=91              ← For India
  TWILIO_ACCOUNT_SID=                      ← Add your Account SID
  TWILIO_AUTH_TOKEN=                       ← Add your Auth Token
  TWILIO_FROM_NUMBER=                      ← Add your Twilio number
  TWILIO_VERIFY_SERVICE_SID=               ← Add your Service SID


NEXT STEPS:
===========

Option A: Use Real Twilio (Recommended)
  1. Get free account at twilio.com/try-twilio
  2. Get credentials (takes 5 minutes)
  3. Update .env file
  4. Restart backend
  5. Test with real SMS

Option B: Continue with Demo Mode
  1. SMS_DEMO_MODE=1 (current)
  2. Messages simulated
  3. No SMS cost
  4. Good for testing

Which option do you want to use?
"""

if __name__ == "__main__":
    print(__doc__)
