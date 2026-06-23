"""
TWILIO SETUP - WHERE TO FIND EACH CREDENTIAL
=============================================

This guide shows exactly WHERE to find each credential in Twilio console.

STEP 1: SIGN UP FOR TWILIO
==========================

1. Go to: https://www.twilio.com/try-twilio
2. Click "Sign up"
3. Enter email, password, name
4. Click "Create Account"
5. Verify email address
6. Verify phone number (text code to your phone)
7. You now have FREE account with $15 credit!


STEP 2: FIND YOUR ACCOUNT SID
=============================

Location in Twilio Console:
  1. Login to: https://www.twilio.com/console
  2. You see "Account SID" on top right area
  3. Format: ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
  4. Example: ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
  5. COPY THIS VALUE

What it looks like:
┌─────────────────────────────────┐
│ Twilio Console                  │
│ Account SID                     │
│ ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx...     │
│ [Copy button]                   │
└─────────────────────────────────┘


STEP 3: FIND YOUR AUTH TOKEN
=============================

Location in Twilio Console:
  1. Right next to Account SID
  2. Click "Show" to reveal
  3. Format: yyyyyyyyyyyyyyyyyyyyyyyyyy...
  4. COPY THIS VALUE

What it looks like:
┌─────────────────────────────────┐
│ Auth Token                      │
│ ••••••••••••••••••••••••••••     │
│ [Show button]  [Copy button]    │
│ Click Show → Then Copy          │
└─────────────────────────────────┘


STEP 4: FIND YOUR TWILIO PHONE NUMBER
=====================================

Location in Twilio Console:
  1. Left menu → Phone Numbers
  2. Click "Manage Active Numbers"
  3. You see at least 1 number (auto-assigned)
  4. Format: +1234567890 or +919876543210
  5. Example: +13015001234 (for US)
  6. COPY THIS VALUE

If no number shows:
  1. Click "Get your first Twilio number"
  2. Select country (India, US, etc.)
  3. Click "Search"
  4. Pick any number, click "Buy"
  5. Number appears in Phone Numbers list

What it looks like:
┌─────────────────────────────────┐
│ Phone Numbers                   │
│ Active Numbers                  │
│ ✓ +13015001234                  │
│   [Edit] [Release]              │
└─────────────────────────────────┘


STEP 5: CREATE VERIFY SERVICE
=============================

Location in Twilio Console:
  1. Left menu → Products
  2. Scroll down → Verify
  3. Click "Verify"
  4. If first time: Click "Create Service"
  5. Name it: "SymptoCare Emergency"
  6. Click "Create"
  7. New Service SID appears
  8. Format: VAxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
  9. Example: VA1234567890abcdef1234567890abcdef
  10. COPY THIS VALUE

What it looks like:
┌─────────────────────────────────┐
│ Verify                          │
│ Services                        │
│ ✓ SymptoCare Emergency          │
│   SID: VA1234567890abcdef...    │
│   [Settings]                    │
└─────────────────────────────────┘


SUMMARY OF CREDENTIALS YOU NEED
================================

You will collect 4 values:

1. ACCOUNT_SID
   Format: AC + 32 characters
   Example: ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx

2. AUTH_TOKEN
   Format: long secret string (visible after clicking Show)
   Example: aabbccdd1234567890xyzzaabbccdd1234

3. TWILIO_PHONE_NUMBER
   Format: +CountryCode + Number
   Example: +13015001234 (USA)
   Example: +919876543210 (India)

4. SERVICE_SID (Verify Service)
   Format: VA + 32 characters
   Example: VA1234567890abcdef1234567890abcdef


TEMPLATE TO FILL IN
===================

Once you have all 4 values, fill in below:

┌─────────────────────────────────────────────────────┐
│ COPY THESE VALUES FROM TWILIO CONSOLE              │
├─────────────────────────────────────────────────────┤
│                                                     │
│ Account SID:                                        │
│ AC___________________________________            │
│                                                     │
│ Auth Token:                                         │
│ ___________________________________________________│
│                                                     │
│ Twilio Phone Number:                                │
│ +___________________                              │
│                                                     │
│ Verify Service SID:                                 │
│ VA___________________________________            │
│                                                     │
└─────────────────────────────────────────────────────┘

Once filled, send me these 4 values and I will:
  1. Update your .env file
  2. Disable demo mode
  3. Restart servers
  4. Test real SMS


TIME ESTIMATE:
==============

Get Twilio Account: 5 minutes
  ↓
Find Credentials: 3 minutes
  ↓
Fill template: 1 minute
  ↓
I update .env: 2 minutes
  ↓
Restart servers: 2 minutes
  ↓
Total: ~15 minutes

Then you have REAL SMS working!


READY TO START?
===============

Next Steps:
1. Go to https://www.twilio.com/try-twilio
2. Sign up (takes 5 minutes)
3. Verify phone
4. Go to Console → Collect 4 credentials
5. Come back and give me the 4 values
6. I'll configure everything

Questions?
- ACCOUNT_SID location: https://www.twilio.com/console (top right)
- AUTH_TOKEN location: https://www.twilio.com/console (click Show)
- PHONE_NUMBER location: https://www.twilio.com/console/phone-numbers/incoming
- SERVICE_SID location: https://www.twilio.com/console/verify/services

Let me know when you have the credentials! 🚀
"""

if __name__ == "__main__":
    print(__doc__)
