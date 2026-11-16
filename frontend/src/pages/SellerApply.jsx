import React, { useContext, useEffect, useState } from "react";
import axios from "axios";
import { authDataContext } from "../context/AuthContext";
import { useNavigate } from "react-router-dom";
import { FaStore, FaClock, FaCheckCircle, FaTimesCircle } from "react-icons/fa";

function SellerApply() {
  const { serverUrl } = useContext(authDataContext);
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [profileData, setProfileData] = useState(null);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [formData, setFormData] = useState({
    storeName: "",
    storeDescription: "",
    businessEmail: "",
    businessPhone: "",
    street: "",
    city: "",
    state: "",
    postalCode: "",
    taxId: "",
  });

  const checkStatus = async () => {
    try {
      setLoading(true);
      setError("");
      const res = await axios.get(`${serverUrl}/api/sellers/profile`, { withCredentials: true });
      if (res.data.success && res.data.hasApplied) {
        setProfileData(res.data.profile);
      }
    } catch (err) {
      console.error("checkStatus error:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    checkStatus();
  }, []);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      setError("");
      setSuccessMsg("");

      const payload = {
        storeName: formData.storeName,
        storeDescription: formData.storeDescription,
        businessEmail: formData.businessEmail,
        businessPhone: formData.businessPhone,
        businessAddress: {
          street: formData.street,
          city: formData.city,
          state: formData.state,
          postalCode: formData.postalCode,
        },
        taxId: formData.taxId,
      };

      const res = await axios.post(`${serverUrl}/api/sellers/apply`, payload, {
        withCredentials: true,
      });

      if (res.data.success) {
        setSuccessMsg("Application submitted successfully! Our administrators will review your store details.");
        checkStatus();
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to submit seller application.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 text-white flex items-center justify-center pt-20">
        <div className="animate-pulse text-teal-400 font-semibold text-sm">Checking seller registration status...</div>
      </div>
    );
  }

  // Already Approved State
  if (profileData?.status === "approved") {
    return (
      <div className="min-h-screen bg-slate-900 text-white pt-28 px-4 flex justify-center">
        <div className="max-w-md w-full bg-slate-950 border border-slate-800 rounded-2xl p-8 text-center space-y-4">
          <div className="w-16 h-16 bg-emerald-950 text-emerald-400 rounded-full flex items-center justify-center mx-auto border border-emerald-800/60">
            <FaCheckCircle className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-bold">You are an Approved Seller!</h2>
          <p className="text-sm text-slate-400">
            Your store <span className="font-semibold text-white">{profileData.storeName}</span> is active and ready to sell.
          </p>
          <button
            onClick={() => navigate("/seller/dashboard")}
            className="w-full py-3 bg-teal-600 hover:bg-teal-500 rounded-xl font-semibold text-white transition-colors"
          >
            Launch Seller Command Center
          </button>
        </div>
      </div>
    );
  }

  // Pending Under Review State
  if (profileData?.status === "pending") {
    return (
      <div className="min-h-screen bg-slate-900 text-white pt-28 px-4 flex justify-center">
        <div className="max-w-md w-full bg-slate-950 border border-slate-800 rounded-2xl p-8 text-center space-y-4">
          <div className="w-16 h-16 bg-amber-950 text-amber-400 rounded-full flex items-center justify-center mx-auto border border-amber-800/60">
            <FaClock className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-bold">Application Under Review</h2>
          <p className="text-sm text-slate-400">
            We have received your application for <span className="font-semibold text-white">{profileData.storeName}</span>. Platform administrators review new applications within 24-48 business hours.
          </p>
          <button
            onClick={() => navigate("/")}
            className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 rounded-xl font-semibold text-slate-300 transition-colors"
          >
            Return to Storefront
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-900 text-white pt-24 pb-16 px-4 flex justify-center">
      <div className="max-w-2xl w-full bg-slate-950 border border-slate-800 rounded-2xl p-6 md:p-10 space-y-6">
        <div>
          <div className="flex items-center gap-3">
            <span className="p-2 rounded-xl bg-teal-950 text-teal-400 border border-teal-800/60">
              <FaStore className="w-5 h-5" />
            </span>
            <h1 className="text-2xl font-bold text-white">Join OneCart as a Vendor</h1>
          </div>
          <p className="text-sm text-slate-400 mt-2">
            Reach thousands of customers by registering your brand or store on the OneCart Marketplace.
          </p>
        </div>

        {profileData?.status === "rejected" && (
          <div className="p-4 rounded-xl bg-rose-950/70 border border-rose-800 text-rose-200 text-sm space-y-1">
            <div className="font-semibold flex items-center gap-2">
              <FaTimesCircle /> Previous Application Rejected
            </div>
            <p className="text-xs text-rose-300">
              Reason: {profileData.rejectionReason || "Store information incomplete."}
            </p>
            <p className="text-xs text-slate-400 mt-1">You may re-submit with updated details below.</p>
          </div>
        )}

        {error && (
          <div className="p-3 rounded-xl bg-red-950/80 border border-red-800 text-red-200 text-sm">
            {error}
          </div>
        )}

        {successMsg && (
          <div className="p-3 rounded-xl bg-emerald-950/80 border border-emerald-800 text-emerald-200 text-sm">
            {successMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Store / Brand Name *</label>
              <input
                type="text"
                name="storeName"
                value={formData.storeName}
                onChange={handleChange}
                placeholder="e.g. Apex Electronics"
                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-teal-500"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Tax ID / GSTIN / PAN *</label>
              <input
                type="text"
                name="taxId"
                value={formData.taxId}
                onChange={handleChange}
                placeholder="e.g. GSTIN29ABCDE1234F1Z5"
                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-teal-500"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Store Description</label>
            <textarea
              name="storeDescription"
              value={formData.storeDescription}
              onChange={handleChange}
              rows={2}
              placeholder="Tell buyers about your products and brand..."
              className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-teal-500"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Business Contact Email *</label>
              <input
                type="email"
                name="businessEmail"
                value={formData.businessEmail}
                onChange={handleChange}
                placeholder="contact@store.com"
                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-teal-500"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Business Phone *</label>
              <input
                type="tel"
                name="businessPhone"
                value={formData.businessPhone}
                onChange={handleChange}
                placeholder="+91 9876543210"
                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-teal-500"
                required
              />
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-800/80">
            <h3 className="text-xs uppercase tracking-wider text-teal-400 font-semibold">Registered Business Address</h3>
            <div>
              <input
                type="text"
                name="street"
                value={formData.street}
                onChange={handleChange}
                placeholder="Street Address *"
                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-teal-500"
                required
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <input
                type="text"
                name="city"
                value={formData.city}
                onChange={handleChange}
                placeholder="City *"
                className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-teal-500"
                required
              />
              <input
                type="text"
                name="state"
                value={formData.state}
                onChange={handleChange}
                placeholder="State *"
                className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-teal-500"
                required
              />
              <input
                type="text"
                name="postalCode"
                value={formData.postalCode}
                onChange={handleChange}
                placeholder="PIN Code *"
                className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-teal-500"
                required
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 bg-teal-600 hover:bg-teal-500 rounded-xl font-bold text-white transition-all shadow-lg shadow-teal-950/50 mt-4"
          >
            {submitting ? "Submitting Application..." : "Submit Seller Application"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default SellerApply;
