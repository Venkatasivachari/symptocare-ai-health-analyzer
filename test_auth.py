"""Quick auth test script"""
import sys
sys.path.insert(0, r"D:\SymptoCare")

# Test 1: bcrypt/passlib
print("=== Test 1: bcrypt/passlib ===")
try:
    from passlib.context import CryptContext
    ctx = CryptContext(schemes=["bcrypt"], deprecated="auto")
    h = ctx.hash("test123456")
    v = ctx.verify("test123456", h)
    print(f"  Hash: {h[:30]}...")
    print(f"  Verify: {v}")
except Exception as e:
    print(f"  ERROR: {e}")

# Test 2: Direct signup API call
print("\n=== Test 2: Signup API ===")
try:
    import urllib.request
    import json
    data = json.dumps({
        "name": "Test User",
        "email": "authtest@example.com",
        "password": "test123456"
    }).encode()
    req = urllib.request.Request(
        "http://127.0.0.1:8000/api/auth/signup",
        data=data,
        headers={"Content-Type": "application/json"}
    )
    resp = urllib.request.urlopen(req, timeout=10)
    r = json.loads(resp.read().decode())
    print(f"  Signup OK!")
    print(f"  Token: {r['token'][:30]}...")
    print(f"  User: {r['user']['name']} ({r['user']['email']})")
    token = r["token"]
except urllib.error.HTTPError as e:
    body = e.read().decode()
    print(f"  HTTP {e.code}: {body}")
    token = None
except Exception as e:
    print(f"  ERROR: {type(e).__name__}: {e}")
    token = None

# Test 3: Login
print("\n=== Test 3: Login API ===")
try:
    data = json.dumps({
        "email": "authtest@example.com",
        "password": "test123456"
    }).encode()
    req = urllib.request.Request(
        "http://127.0.0.1:8000/api/auth/login",
        data=data,
        headers={"Content-Type": "application/json"}
    )
    resp = urllib.request.urlopen(req, timeout=10)
    r = json.loads(resp.read().decode())
    print(f"  Login OK!")
    print(f"  Token: {r['token'][:30]}...")
    token = r["token"]
except urllib.error.HTTPError as e:
    body = e.read().decode()
    print(f"  HTTP {e.code}: {body}")
except Exception as e:
    print(f"  ERROR: {type(e).__name__}: {e}")

# Test 4: Get profile with token
if token:
    print("\n=== Test 4: Get Profile ===")
    try:
        req = urllib.request.Request(
            "http://127.0.0.1:8000/api/auth/me",
            headers={
                "Authorization": f"Bearer {token}",
                "Content-Type": "application/json"
            }
        )
        resp = urllib.request.urlopen(req, timeout=10)
        r = json.loads(resp.read().decode())
        print(f"  Profile OK: {r['name']} ({r['email']})")
    except urllib.error.HTTPError as e:
        body = e.read().decode()
        print(f"  HTTP {e.code}: {body}")
    except Exception as e:
        print(f"  ERROR: {type(e).__name__}: {e}")

print("\n=== DONE ===")
