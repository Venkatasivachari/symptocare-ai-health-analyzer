from backend.database import SessionLocal, engine, Base
from backend.models import User
from backend.auth import hash_password

# Create tables
Base.metadata.create_all(bind=engine)

# Create database session
db = SessionLocal()

try:
    # Check if user exists
    existing = db.query(User).filter(User.email == "test@test.com").first()
    if not existing:
        # Create new user
        user = User(
            name="Testuser",
            email="test@test.com",
            hashed_password=hash_password("Test12345")
        )
        db.add(user)
        db.commit()
        db.refresh(user)
        print(f"User created: {user.id}, {user.name}, {user.email}")
    else:
        print(f"User already exists: {existing.id}, {existing.name}, {existing.email}")
except Exception as e:
    print(f"Error: {type(e).__name__}: {e}")
    import traceback
    traceback.print_exc()
finally:
    db.close()
