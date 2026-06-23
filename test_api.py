import requests
import json

url = "http://127.0.0.1:8000/api/auth/signup"
payload = {
    "name": "Test User",
    "email": "newtester@example.com",
    "password": "Pass123"
}

try:
    response = requests.post(url, json=payload)
    print(f"Status Code: {response.status_code}")
    print(f"Response: {response.text}")
    if response.status_code == 500:
        print("\nERROR: 500 Internal Server Error")
        # Try to get more details
        print(f"Headers: {response.headers}")
except Exception as e:
    print(f"Error: {type(e).__name__}: {e}")
    import traceback
    traceback.print_exc()
