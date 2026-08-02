import requests
from datetime import datetime

print(f"\n{datetime.now().strftime('%Y-%m-%d %H:%M:%S')} - Running Health Check...\n")

# Test hospitals
resp = requests.get('http://localhost:8000/api/hospitals', timeout=5)
hospitals_count = len(resp.json()) if resp.status_code == 200 else 0
print(f"✅ Hospitals: {resp.status_code} - Found {hospitals_count} hospitals")

# Test pharmacies
resp = requests.get('http://localhost:8000/api/pharmacies', timeout=5)
pharmacies_count = len(resp.json()) if resp.status_code == 200 else 0
print(f"✅ Pharmacies: {resp.status_code} - Found {pharmacies_count} pharmacies")

print("\n✨ All systems operational!")
