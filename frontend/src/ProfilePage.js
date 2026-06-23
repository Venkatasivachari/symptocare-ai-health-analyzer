import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import Header from "./Header";
import { useAuth } from "./AuthContext";
import "./ProfilePage.css";

const ProfilePage = () => {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [profile, setProfile] = useState(null);
  const [editMode, setEditMode] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saveLoading, setSaveLoading] = useState(false);
  const [message, setMessage] = useState(null);
  const [passwordMode, setPasswordMode] = useState(false);

  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    age: "",
    gender: "",
    blood_group: "",
    address: "",
    city: "",
    country: "",
    allergies: "",
    chronic_conditions: "",
    current_medications: "",
    emergency_contact_name: "",
    emergency_contact_phone: "",
    preferred_language: "en",
    notifications_enabled: 1,
  });

  const [passwordData, setPasswordData] = useState({
    current_password: "",
    new_password: "",
    confirm_password: "",
  });

  // Fetch user profile
  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const token = localStorage.getItem("symptocare_token");
        const response = await fetch("http://localhost:8000/api/auth/me", {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (!response.ok) throw new Error("Failed to fetch profile");
        const data = await response.json();
        setProfile(data);

        // Populate form with profile data
        setFormData({
          name: data.name || "",
          phone: data.phone || "",
          age: data.age || "",
          gender: data.gender || "",
          blood_group: data.blood_group || "",
          address: data.address || "",
          city: data.city || "",
          country: data.country || "",
          allergies: Array.isArray(data.allergies) ? data.allergies.join(", ") : "",
          chronic_conditions: Array.isArray(data.chronic_conditions) ? data.chronic_conditions.join(", ") : "",
          current_medications: Array.isArray(data.current_medications) ? data.current_medications.join(", ") : "",
          emergency_contact_name: data.emergency_contact_name || "",
          emergency_contact_phone: data.emergency_contact_phone || "",
          preferred_language: data.preferred_language || "en",
          notifications_enabled: data.notifications_enabled || 1,
        });
      } catch (error) {
        console.error("Error fetching profile:", error);
        setMessage({ type: "error", text: "Failed to load profile" });
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, []);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handlePasswordChange = (e) => {
    const { name, value } = e.target;
    setPasswordData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaveLoading(true);
    setMessage(null);

    try {
      const token = localStorage.getItem("symptocare_token");

      // Convert comma-separated strings to arrays
      const dataToSend = {
        ...formData,
        allergies: formData.allergies ? formData.allergies.split(",").map((s) => s.trim()) : [],
        chronic_conditions: formData.chronic_conditions ? formData.chronic_conditions.split(",").map((s) => s.trim()) : [],
        current_medications: formData.current_medications ? formData.current_medications.split(",").map((s) => s.trim()) : [],
        age: formData.age ? parseInt(formData.age) : null,
      };

      const response = await fetch("http://localhost:8000/api/auth/profile", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(dataToSend),
      });

      if (!response.ok) throw new Error("Failed to update profile");

      const updated = await response.json();
      setProfile(updated);
      setEditMode(false);
      setMessage({ type: "success", text: "Profile updated successfully!" });
    } catch (error) {
      console.error("Error updating profile:", error);
      setMessage({ type: "error", text: "Failed to update profile" });
    } finally {
      setSaveLoading(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    
    if (passwordData.new_password !== passwordData.confirm_password) {
      setMessage({ type: "error", text: "Passwords do not match" });
      return;
    }

    setSaveLoading(true);
    setMessage(null);

    try {
      const token = localStorage.getItem("symptocare_token");

      const response = await fetch("http://localhost:8000/api/auth/change-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          current_password: passwordData.current_password,
          new_password: passwordData.new_password,
        }),
      });

      if (!response.ok) throw new Error("Failed to change password");

      setMessage({ type: "success", text: "Password changed successfully!" });
      setPasswordData({ current_password: "", new_password: "", confirm_password: "" });
      setPasswordMode(false);
    } catch (error) {
      console.error("Error changing password:", error);
      setMessage({ type: "error", text: error.message || "Failed to change password" });
    } finally {
      setSaveLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
        <Header step={0} />
        <div className="flex items-center justify-center h-96">
          <div className="text-lg text-gray-600">Loading profile...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <Header step={0} />
      
      <main className="max-w-4xl mx-auto px-4 py-12">
        {/* Message */}
        {message && (
          <div
            className={`mb-6 p-4 rounded-lg ${
              message.type === "success"
                ? "bg-green-100 text-green-800"
                : "bg-red-100 text-red-800"
            }`}
          >
            {message.text}
          </div>
        )}

        <div className="bg-white rounded-2xl shadow-lg overflow-hidden">
          {/* Header */}
          <div className="bg-gradient-to-r from-blue-600 to-indigo-600 px-8 py-12">
            <h1 className="text-4xl font-bold text-white mb-2">Profile Settings</h1>
            <p className="text-blue-100">{profile?.email}</p>
          </div>

          <div className="px-8 py-8">
            {/* Profile Form */}
            {!passwordMode ? (
              <form onSubmit={handleSaveProfile}>
                {/* Basic Information */}
                <section className="mb-10">
                  <h2 className="text-2xl font-bold text-gray-800 mb-6 flex items-center">
                    👤 Basic Information
                  </h2>

                  <div className="grid md:grid-cols-2 gap-6">
                    {/* Name */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Full Name
                      </label>
                      <input
                        type="text"
                        name="name"
                        value={formData.name}
                        onChange={handleInputChange}
                        disabled={!editMode}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg disabled:bg-gray-100"
                      />
                    </div>

                    {/* Phone */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Phone Number
                      </label>
                      <input
                        type="tel"
                        name="phone"
                        value={formData.phone}
                        onChange={handleInputChange}
                        disabled={!editMode}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg disabled:bg-gray-100"
                      />
                    </div>

                    {/* Age */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Age
                      </label>
                      <input
                        type="number"
                        name="age"
                        value={formData.age}
                        onChange={handleInputChange}
                        disabled={!editMode}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg disabled:bg-gray-100"
                      />
                    </div>

                    {/* Gender */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Gender
                      </label>
                      <select
                        name="gender"
                        value={formData.gender}
                        onChange={handleInputChange}
                        disabled={!editMode}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg disabled:bg-gray-100"
                      >
                        <option value="">Select gender</option>
                        <option value="male">Male</option>
                        <option value="female">Female</option>
                        <option value="other">Other</option>
                      </select>
                    </div>

                    {/* Blood Group */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Blood Group
                      </label>
                      <select
                        name="blood_group"
                        value={formData.blood_group}
                        onChange={handleInputChange}
                        disabled={!editMode}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg disabled:bg-gray-100"
                      >
                        <option value="">Select blood group</option>
                        <option value="A+">A+</option>
                        <option value="A-">A-</option>
                        <option value="B+">B+</option>
                        <option value="B-">B-</option>
                        <option value="AB+">AB+</option>
                        <option value="AB-">AB-</option>
                        <option value="O+">O+</option>
                        <option value="O-">O-</option>
                      </select>
                    </div>
                  </div>
                </section>

                {/* Address */}
                <section className="mb-10">
                  <h2 className="text-2xl font-bold text-gray-800 mb-6 flex items-center">
                    📍 Address
                  </h2>

                  <div className="grid md:grid-cols-2 gap-6">
                    <input
                      type="text"
                      name="address"
                      placeholder="Street Address"
                      value={formData.address}
                      onChange={handleInputChange}
                      disabled={!editMode}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg disabled:bg-gray-100"
                    />
                    <input
                      type="text"
                      name="city"
                      placeholder="City"
                      value={formData.city}
                      onChange={handleInputChange}
                      disabled={!editMode}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg disabled:bg-gray-100"
                    />
                    <input
                      type="text"
                      name="country"
                      placeholder="Country"
                      value={formData.country}
                      onChange={handleInputChange}
                      disabled={!editMode}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg disabled:bg-gray-100"
                    />
                  </div>
                </section>

                {/* Medical Information */}
                <section className="mb-10">
                  <h2 className="text-2xl font-bold text-gray-800 mb-6 flex items-center">
                    🏥 Medical Information
                  </h2>

                  <div className="space-y-6">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Allergies (comma-separated)
                      </label>
                      <textarea
                        name="allergies"
                        value={formData.allergies}
                        onChange={handleInputChange}
                        disabled={!editMode}
                        placeholder="e.g., Penicillin, Shellfish"
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg disabled:bg-gray-100"
                        rows="2"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Chronic Conditions (comma-separated)
                      </label>
                      <textarea
                        name="chronic_conditions"
                        value={formData.chronic_conditions}
                        onChange={handleInputChange}
                        disabled={!editMode}
                        placeholder="e.g., Diabetes, Hypertension"
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg disabled:bg-gray-100"
                        rows="2"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Current Medications (comma-separated)
                      </label>
                      <textarea
                        name="current_medications"
                        value={formData.current_medications}
                        onChange={handleInputChange}
                        disabled={!editMode}
                        placeholder="e.g., Metformin 500mg, Lisinopril 10mg"
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg disabled:bg-gray-100"
                        rows="2"
                      />
                    </div>
                  </div>
                </section>

                {/* Emergency Contact */}
                <section className="mb-10">
                  <h2 className="text-2xl font-bold text-gray-800 mb-6 flex items-center">
                    🚨 Emergency Contact
                  </h2>

                  <div className="grid md:grid-cols-2 gap-6">
                    <input
                      type="text"
                      name="emergency_contact_name"
                      placeholder="Contact Name"
                      value={formData.emergency_contact_name}
                      onChange={handleInputChange}
                      disabled={!editMode}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg disabled:bg-gray-100"
                    />
                    <input
                      type="tel"
                      name="emergency_contact_phone"
                      placeholder="Contact Phone"
                      value={formData.emergency_contact_phone}
                      onChange={handleInputChange}
                      disabled={!editMode}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg disabled:bg-gray-100"
                    />
                  </div>
                </section>

                {/* Preferences */}
                <section className="mb-10">
                  <h2 className="text-2xl font-bold text-gray-800 mb-6 flex items-center">
                    ⚙️ Preferences
                  </h2>

                  <div className="grid md:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Preferred Language
                      </label>
                      <select
                        name="preferred_language"
                        value={formData.preferred_language}
                        onChange={handleInputChange}
                        disabled={!editMode}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg disabled:bg-gray-100"
                      >
                        <option value="en">English</option>
                        <option value="es">Spanish</option>
                        <option value="fr">French</option>
                        <option value="de">German</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Notifications
                      </label>
                      <select
                        name="notifications_enabled"
                        value={formData.notifications_enabled}
                        onChange={handleInputChange}
                        disabled={!editMode}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg disabled:bg-gray-100"
                      >
                        <option value={1}>Enabled</option>
                        <option value={0}>Disabled</option>
                      </select>
                    </div>
                  </div>
                </section>

                {/* Action Buttons */}
                <div className="flex gap-4">
                  {!editMode ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setEditMode(true)}
                        className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                      >
                        Edit Profile
                      </button>
                      <button
                        type="button"
                        onClick={() => setPasswordMode(true)}
                        className="px-6 py-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
                      >
                        Change Password
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="submit"
                        disabled={saveLoading}
                        className="px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50"
                      >
                        {saveLoading ? "Saving..." : "Save Changes"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditMode(false)}
                        className="px-6 py-3 bg-gray-400 text-white rounded-lg hover:bg-gray-500"
                      >
                        Cancel
                      </button>
                    </>
                  )}
                </div>
              </form>
            ) : (
              /* Password Change Form */
              <form onSubmit={handleChangePassword}>
                <div className="max-w-md">
                  <h2 className="text-2xl font-bold text-gray-800 mb-6">Change Password</h2>

                  <div className="space-y-4 mb-6">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Current Password
                      </label>
                      <input
                        type="password"
                        name="current_password"
                        value={passwordData.current_password}
                        onChange={handlePasswordChange}
                        required
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        New Password
                      </label>
                      <input
                        type="password"
                        name="new_password"
                        value={passwordData.new_password}
                        onChange={handlePasswordChange}
                        required
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Confirm Password
                      </label>
                      <input
                        type="password"
                        name="confirm_password"
                        value={passwordData.confirm_password}
                        onChange={handlePasswordChange}
                        required
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg"
                      />
                    </div>
                  </div>

                  <div className="flex gap-4">
                    <button
                      type="submit"
                      disabled={saveLoading}
                      className="px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50"
                    >
                      {saveLoading ? "Updating..." : "Update Password"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPasswordMode(false)}
                      className="px-6 py-3 bg-gray-400 text-white rounded-lg hover:bg-gray-500"
                    >
                      Back
                    </button>
                  </div>
                </div>
              </form>
            )}

            {/* Logout Button */}
            <div className="mt-12 pt-8 border-t border-gray-300">
              <button
                onClick={() => {
                  logout();
                  navigate("/login");
                }}
                className="px-6 py-3 bg-red-600 text-white rounded-lg hover:bg-red-700"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default ProfilePage;
