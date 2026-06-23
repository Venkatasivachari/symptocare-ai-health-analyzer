import React, { useState, useEffect, useCallback } from 'react';
import Header from './Header';

export default function PharmacyFinder() {
  
  const [userLocation, setUserLocation] = useState(null);
  const [pharmacies, setPharmacies] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [searchName, setSearchName] = useState('');
  const [filters, setFilters] = useState({
    radius: 10,
    open24x7Only: false
  });

  useEffect(() => {
    getUserLocation();
  }, []);

  const getUserLocation = () => {
    if (navigator.geolocation) {
      setLoading(true);
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setUserLocation({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude
          });
          setLoading(false);
        },
        (error) => {
          console.error('Geolocation error:', error);
          setUserLocation({ latitude: 17.4400, longitude: 78.4482 });
          setError('Could not get your location. Showing pharmacies near Hyderabad.');
          setLoading(false);
        }
      );
    } else {
      setUserLocation({ latitude: 17.4400, longitude: 78.4482 });
      setError('Geolocation not supported. Showing pharmacies near Hyderabad.');
    }
  };

  const searchPharmacies = useCallback(async () => {
    if (!userLocation) return;
    
    setLoading(true);
    setError('');

    try {
      let url, requestBody;
      
      if (filters.open24x7Only) {
        // Search for 24x7 pharmacies
        const params = new URLSearchParams({
          latitude: userLocation.latitude,
          longitude: userLocation.longitude,
          radius_km: filters.radius,
          limit: 20
        });
        url = `http://127.0.0.1:8000/api/pharmacies/24x7?${params}`;
        
        const response = await fetch(url, {
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('symptocare_token')}`
          }
        });
        
        if (response.ok) {
          const data = await response.json();
          setPharmacies(data.pharmacies);
        } else {
          setError('Failed to load 24x7 pharmacies. Please try again.');
        }
      } else if (searchName.trim()) {
        // Search by name
        url = 'http://127.0.0.1:8000/api/pharmacies/search';
        requestBody = {
          name: searchName.trim(),
          latitude: userLocation.latitude,
          longitude: userLocation.longitude,
          limit: 20
        };
        
        const response = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${localStorage.getItem('symptocare_token')}`
          },
          body: JSON.stringify(requestBody)
        });
        
        if (response.ok) {
          const data = await response.json();
          setPharmacies(data.pharmacies);
        } else {
          setError('Failed to search pharmacies. Please try again.');
        }
      } else {
        // Nearby search
        url = 'http://127.0.0.1:8000/api/pharmacies/nearby';
        requestBody = {
          latitude: userLocation.latitude,
          longitude: userLocation.longitude,
          radius_km: filters.radius,
          limit: 20
        };
        
        const response = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${localStorage.getItem('symptocare_token')}`
          },
          body: JSON.stringify(requestBody)
        });
        
        if (response.ok) {
          const data = await response.json();
          setPharmacies(data.pharmacies);
        } else {
          setError('Failed to load pharmacies. Please try again.');
        }
      }
    } catch (err) {
      console.error('Error fetching pharmacies:', err);
      setError('Network error. Please check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }, [userLocation, filters, searchName]);

  useEffect(() => {
    if (userLocation) {
      searchPharmacies();
    }
  }, [userLocation, searchPharmacies]);

  const openGoogleMaps = (pharmacy) => {
    const url = `https://www.google.com/maps/search/?api=1&query=${pharmacy.latitude},${pharmacy.longitude}`;
    window.open(url, '_blank');
  };

  const callPharmacy = (phone) => {
    window.location.href = `tel:${phone}`;
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-50">
      <Header />
      
      <div className="max-w-7xl mx-auto px-4 py-8 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-gray-900 mb-2">
            🏥 Find Nearby Pharmacies
          </h1>
          <p className="text-lg text-gray-600">
            Locate medical shops and pharmacies near you
          </p>
        </div>

        {/* Search and Filters */}
        <div className="bg-white rounded-2xl shadow-lg p-6 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Name Search */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Search by Name
              </label>
              <input
                type="text"
                value={searchName}
                onChange={(e) => setSearchName(e.target.value)}
                placeholder="Apollo, MedPlus, etc."
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            {/* Radius */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Radius: {filters.radius} km
              </label>
              <input
                type="range"
                min="1"
                max="50"
                value={filters.radius}
                onChange={(e) => setFilters({ ...filters, radius: parseInt(e.target.value) })}
                className="w-full"
              />
            </div>

            {/* 24x7 Filter */}
            <div className="flex items-center">
              <label className="flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={filters.open24x7Only}
                  onChange={(e) => setFilters({ ...filters, open24x7Only: e.target.checked })}
                  className="mr-2 h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded"
                />
                <span className="text-sm font-medium text-gray-700">24x7 Only</span>
              </label>
            </div>

            {/* Search Button */}
            <div className="flex items-end">
              <button
                onClick={searchPharmacies}
                disabled={loading || !userLocation}
                className="w-full bg-indigo-600 text-white py-2 px-4 rounded-lg hover:bg-indigo-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors font-medium"
              >
                {loading ? 'Searching...' : 'Search Pharmacies'}
              </button>
            </div>
          </div>

          {error && (
            <div className="mt-4 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
              <p className="text-yellow-800">{error}</p>
            </div>
          )}
        </div>

        {/* Results */}
        {loading && (
          <div className="text-center py-12">
            <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
            <p className="mt-4 text-gray-600">Finding pharmacies near you...</p>
          </div>
        )}

        {!loading && pharmacies.length === 0 && userLocation && (
          <div className="text-center py-12 bg-white rounded-2xl shadow-lg">
            <p className="text-gray-600 text-lg">No pharmacies found in this area.</p>
            <p className="text-gray-500 mt-2">Try increasing the search radius.</p>
          </div>
        )}

        {!loading && pharmacies.length > 0 && (
          <div className="space-y-4">
            <p className="text-gray-700 font-medium">
              Found {pharmacies.length} pharmacies within {filters.radius} km
            </p>
            
            {pharmacies.map((pharmacy) => (
              <div
                key={pharmacy.id}
                className="bg-white rounded-2xl shadow-md hover:shadow-xl transition-shadow p-6 border border-gray-100"
              >
                <div className="flex flex-col md:flex-row md:items-start md:justify-between">
                  {/* Pharmacy Info */}
                  <div className="flex-1">
                    <div className="flex items-start mb-3">
                      <div className="flex-1">
                        <h3 className="text-xl font-bold text-gray-900">{pharmacy.name}</h3>
                        {pharmacy.brand && (
                          <p className="text-sm text-indigo-600 font-medium">{pharmacy.brand}</p>
                        )}
                        <p className="text-sm text-gray-600 mt-1">{pharmacy.type}</p>
                      </div>
                      {pharmacy.open_24x7 && (
                        <span className="ml-2 px-3 py-1 bg-green-100 text-green-700 rounded-full text-xs font-semibold">
                          24x7
                        </span>
                      )}
                    </div>

                    {/* Details Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm mb-4">
                      <div className="flex items-start">
                        <span className="text-gray-500 mr-2">📍</span>
                        <span className="text-gray-700">{pharmacy.address}</span>
                      </div>
                      <div className="flex items-center">
                        <span className="text-gray-500 mr-2">📞</span>
                        <a href={`tel:${pharmacy.phone}`} className="text-indigo-600 hover:underline">
                          {pharmacy.phone}
                        </a>
                      </div>
                      <div className="flex items-center">
                        <span className="text-gray-500 mr-2">📏</span>
                        <span className="text-gray-700">{pharmacy.distance_km} km away</span>
                      </div>
                      <div className="flex items-center">
                        <span className="text-gray-500 mr-2">🕐</span>
                        <span className="text-gray-700">{pharmacy.opening_hours}</span>
                      </div>
                    </div>

                    {/* Features */}
                    <div className="flex flex-wrap gap-2 mb-4">
                      {pharmacy.has_prescription_service && (
                        <span className="px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-xs font-medium">
                          ℞ Prescription Service
                        </span>
                      )}
                      {pharmacy.home_delivery && (
                        <span className="px-3 py-1 bg-purple-50 text-purple-700 rounded-full text-xs font-medium">
                          🚚 Home Delivery
                        </span>
                      )}
                      {pharmacy.rating && (
                        <span className="px-3 py-1 bg-yellow-50 text-yellow-700 rounded-full text-xs font-medium">
                          ⭐ {pharmacy.rating.toFixed(1)}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex md:flex-col gap-2 mt-4 md:mt-0 md:ml-6">
                    <button
                      onClick={() => openGoogleMaps(pharmacy)}
                      className="flex-1 md:flex-none bg-indigo-600 text-white px-6 py-2 rounded-lg hover:bg-indigo-700 transition-colors font-medium text-sm whitespace-nowrap"
                    >
                      Get Directions
                    </button>
                    <button
                      onClick={() => callPharmacy(pharmacy.phone)}
                      className="flex-1 md:flex-none bg-green-600 text-white px-6 py-2 rounded-lg hover:bg-green-700 transition-colors font-medium text-sm whitespace-nowrap"
                    >
                      Call Now
                    </button>
                    {pharmacy.website && (
                      <a
                        href={pharmacy.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 md:flex-none bg-gray-600 text-white px-6 py-2 rounded-lg hover:bg-gray-700 transition-colors font-medium text-sm text-center whitespace-nowrap"
                      >
                        Visit Website
                      </a>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
