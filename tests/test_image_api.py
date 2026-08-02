import httpx, base64, struct, zlib, json, random

# Create a 200x200 grayscale PNG that simulates a chest X-ray
# (dark background with lighter lung areas and rib-like structures)
w, h = 200, 200
random.seed(42)
raw_rows = b''
for y in range(h):
    raw_rows += b'\x00'  # filter byte
    for x in range(w):
        # Dark background (like X-ray film)
        val = 15
        # Lighter oval areas (simulating lung fields) 
        # Left lung
        dx1 = (x - 70) / 40
        dy1 = (y - 100) / 60
        if dx1*dx1 + dy1*dy1 < 1:
            val = 160 + random.randint(-15, 15)
        # Right lung  
        dx2 = (x - 130) / 40
        dy2 = (y - 100) / 60
        if dx2*dx2 + dy2*dy2 < 1:
            val = 160 + random.randint(-15, 15)
        # "Ribs" - horizontal lighter lines across lung areas
        if 50 < x < 170 and ((y % 20) < 3) and 40 < y < 160:
            val = min(val + 60, 220)
        # Heart shadow (center-left darker area)
        dx3 = (x - 90) / 25
        dy3 = (y - 110) / 30
        if dx3*dx3 + dy3*dy3 < 1:
            val = 80 + random.randint(-10, 10)
        # Spine (vertical line center)
        if abs(x - 100) < 5 and 30 < y < 170:
            val = 50
        # Clamp
        val = max(0, min(255, val))
        raw_rows += bytes([val])

ihdr = struct.pack('>IIBBBBB', w, h, 8, 0, 0, 0, 0)  # bit depth 8, greyscale

def chunk(ctype, data):
    c = ctype + data
    return struct.pack('>I', len(data)) + c + struct.pack('>I', zlib.crc32(c) & 0xffffffff)

png = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', ihdr) + chunk(b'IDAT', zlib.compress(raw_rows)) + chunk(b'IEND', b'')
b64 = base64.b64encode(png).decode()
data_uri = 'data:image/png;base64,' + b64

# Call our backend endpoint with xray category
r = httpx.post('http://localhost:8000/api/image/analyze-base64',
    json={'image': data_uri, 'context': 'chest pain and persistent cough for 2 weeks', 'image_category': 'xray'},
    timeout=60)

print('Status:', r.status_code)
print()
result = r.json()
print('=== X-RAY ANALYSIS RESULTS ===')
print(f"Condition: {result.get('detected_condition')}")
print(f"Confidence: {result.get('confidence')}%")
print(f"Category: {result.get('category')}")
print(f"Urgency: {result.get('urgency')}")
print(f"Description: {result.get('description', '')[:300]}")
print()
if result.get('visible_symptoms'):
    print('Radiological Findings:')
    for s in result['visible_symptoms']:
        print(f"  - {s}")
print()
if result.get('possible_conditions'):
    print('Possible Conditions:')
    for c in result['possible_conditions'][:5]:
        print(f"  - {c['name']} ({c['confidence']}%) [{c['severity']}] → {c['specialist']}")
        print(f"    {c['description'][:150]}")
print()
if result.get('recommendations'):
    print('Recommendations:')
    for r2 in result['recommendations']:
        print(f"  • {r2}")
if result.get('error'):
    print(f"\nERROR: {result['error']}")
