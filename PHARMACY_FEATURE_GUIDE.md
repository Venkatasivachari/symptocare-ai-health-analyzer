# Medical Shops / Pharmacies Feature - Implementation Guide

## ✅ Feature Successfully Added!

Your SymptoCare project now includes a complete **Pharmacy Finder** feature integrated with real-world data from OpenStreetMap.

---

## 🏥 What's New

### Backend API Endpoints

All pharmacy endpoints require authentication (Bearer token).

#### 1. **Find Nearby Pharmacies**
```
POST /api/pharmacies/nearby
```
**Request Body:**
```json
{
  "latitude": 17.4400,
  "longitude": 78.4482,
  "radius_km": 10,
  "limit": 20
}
```

#### 2. **Search Pharmacies by Name**
```
POST /api/pharmacies/search
```
**Request Body:**
```json
{
  "name": "Apollo",
  "latitude": 17.4400,
  "longitude": 78.4482,
  "limit": 10
}
```

#### 3. **Find 24x7 Pharmacies**
```
GET /api/pharmacies/24x7?latitude=17.4400&longitude=78.4482&radius_km=15&limit=10
```

#### 4. **Quick Find (Simplified)**
```
GET /api/pharmacies/quick-find?lat=17.4400&lon=78.4482&radius=5
```

---

## 🎨 Frontend Features

### New Page: `/pharmacies`

**Features:**
- 📍 Location-based pharmacy search
- 🔍 Search by name/brand (Apollo, MedPlus, etc.)
- 🌙 Filter for 24x7 pharmacies
- 📏 Adjustable search radius (1-50 km)
- 📞 Direct call functionality
- 🗺️ Google Maps integration
- 🚚 Home delivery indicator
- ℞ Prescription service indicator
- ⭐ Ratings display
- 🕐 Opening hours

---

## 📊 Response Format

**Pharmacy Object:**
```json
{
  "id": 12345,
  "name": "Apollo Pharmacy",
  "type": "Pharmacy",
  "latitude": 17.4400,
  "longitude": 78.3489,
  "address": "Road No 1, Banjara Hills, Hyderabad",
  "phone": "+91 40 2354 1234",
  "open_24x7": true,
  "opening_hours": "24/7",
  "has_prescription_service": true,
  "home_delivery": true,
  "distance_km": 1.2,
  "website": "https://www.apollopharmacy.in",
  "operator": "Apollo Health and Lifestyle Limited",
  "brand": "Apollo Pharmacy",
  "rating": 4.5
}
```

---

## 🚀 How to Access

1. **Backend**: Already running on http://localhost:8000
2. **Frontend**: Already running on http://localhost:3000 or http://localhost:3001

### Using the Feature:

1. Login to SymptoCare
2. Click **"Find Pharmacies"** in the navigation menu
3. Grant location permission when prompted
4. Search for pharmacies using:
   - Nearby search (default)
   - Name search (e.g., "Apollo", "MedPlus")
   - 24x7 filter for emergency needs
5. Adjust radius slider (1-50 km)
6. View results with:
   - Distance from your location
   - Contact information
   - Opening hours
   - Available services

### Actions Available:
- **Get Directions**: Opens Google Maps
- **Call Now**: Direct phone call
- **Visit Website**: Opens pharmacy website (if available)

---

## 🔧 Technical Implementation

### Backend Files Created/Modified:
- ✅ `backend/medical_shop_db.py` - Pharmacy data fetching from OpenStreetMap
- ✅ `backend/routes/pharmacy_routes.py` - API routes for pharmacy operations
- ✅ `backend/schemas.py` - Pydantic models for pharmacy data
- ✅ `backend/main.py` - Registered pharmacy routes

### Frontend Files Created/Modified:
- ✅ `frontend/src/PharmacyFinder.js` - Complete pharmacy finder UI
- ✅ `frontend/src/App.js` - Added pharmacy route
- ✅ `frontend/src/Header.js` - Added pharmacy navigation link
- ✅ `frontend/src/LanguageContext.js` - Added translations (EN/HI/TE)

---

## 🌐 Data Source

The feature uses **OpenStreetMap Overpass API** to fetch real pharmacy data including:
- Real pharmacy locations
- Actual contact details
- Operating hours
- Available services
- Distance calculations

Fallback sample data is provided if API is unavailable.

---

## 📱 Multi-language Support

The pharmacy finder supports:
- 🇬🇧 English
- 🇮🇳 Hindi (हिंदी)
- 🇮🇳 Telugu (తెలుగు)

Navigation text automatically translates based on selected language.

---

## 🎯 Use Cases

1. **Emergency Medicine**: Find 24x7 pharmacies quickly
2. **Prescription Fulfillment**: Locate pharmacies with prescription services
3. **Home Delivery**: Filter pharmacies offering delivery
4. **Brand Preference**: Search specific pharmacy chains
5. **Nearby Options**: Find closest options by distance

---

## 🔒 Security

- All endpoints require user authentication
- User location data is not stored on server
- Secure communication via Bearer token
- CORS properly configured

---

## 🚦 Status

✅ **Backend**: Running on port 8000  
✅ **Frontend**: Running on port 3000/3001  
✅ **API Health**: Responding  
✅ **Feature**: Fully integrated and ready to use!

---

## 📝 Testing the API

You can test the pharmacy API using your existing authentication token:

```bash
# Get auth token first by logging in
# Then test pharmacy endpoint:

curl -X POST http://localhost:8000/api/pharmacies/nearby \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN_HERE" \
  -d '{
    "latitude": 17.4400,
    "longitude": 78.4482,
    "radius_km": 10,
    "limit": 20
  }'
```

---

## 🎉 Ready to Use!

Your pharmacy finder is now live and integrated with your existing SymptoCare application. Users can find nearby medical shops with real-time data from OpenStreetMap!
