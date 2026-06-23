import requests
import random
import string

# Create user with unique email
random_str = ''.join(random.choices(string.ascii_letters, k=5))
email = f'analytics_{random_str}@test.com'
signup_resp = requests.post('http://localhost:8000/api/auth/signup', json={'name': 'Analytics Test', 'email': email, 'password': 'pass123'}).json()
token = signup_resp['token']

# Do multiple symptom analyses
symptoms_tests = [
    {'symptoms': ['fever', 'cough'], 'severity': 'mild', 'duration': '1 day'},
    {'symptoms': ['headache', 'fever'], 'severity': 'moderate', 'duration': '2 days'},
    {'symptoms': ['cough', 'sore throat', 'fever'], 'severity': 'moderate', 'duration': '3 days'},
    {'symptoms': ['fatigue', 'headache'], 'severity': 'mild', 'duration': '1 day'},
]

headers = {'Authorization': 'Bearer ' + token}
print("Creating 4 symptom analyses...")
for i, test in enumerate(symptoms_tests):
    resp = requests.post('http://localhost:8000/api/symptoms/analyze', json=test, headers=headers)
    print(f"  Analysis {i+1}: Status {resp.status_code}")

# Test analytics endpoint
print("\nFetching analytics data...")
analytics_resp = requests.get('http://localhost:8000/api/symptoms/analytics', headers=headers)
print('Analytics Endpoint Status:', analytics_resp.status_code)

if analytics_resp.status_code == 200:
    data = analytics_resp.json()
    print('\n✅ SUCCESS - Advanced Health Analytics Feature Working!')
    print('=' * 60)
    print('ANALYTICS DASHBOARD DATA:')
    print('=' * 60)
    print(f'Total Analyses: {data["total_analyses"]}')
    print(f'Average Risk Score: {data["average_risk_score"]}/100')
    print(f'\nRisk Distribution:')
    for level, count in data['risk_distribution'].items():
        print(f'  • {level.capitalize()}: {count} analyses')
    print(f'\nTop Symptoms (Last 50 Analyses):')
    for i, sym in enumerate(data['frequent_symptoms'][:5], 1):
        print(f'  {i}. {sym["symptom"]} - {sym["count"]} times')
    print(f'\nHealth Recommendations: {len(data["health_recommendations"])} provided')
    print(f'\nRisk Trend Data Points: {len(data["risk_trend"])}')
    print('=' * 60)
else:
    print('Error:', analytics_resp.text[:200])
