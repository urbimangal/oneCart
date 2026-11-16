import React, { useContext, useEffect, useState } from "react";
import Nav from "../component/Nav";
import Sidebar from "../component/Sidebar";
import axios from "axios";
import { AuthDataContext } from "../context/authContext";
import {
  FaStore,
  FaCheckCircle,
  FaTimesCircle,
  FaBan,
  FaClock,
  FaEnvelope,
  FaPhone,
  FaMapMarkerAlt,
  FaFileInvoice,
  FaUserCheck,
} from "react-icons/fa";
import { MdRefresh } from "react-icons/md";

function Sellers() {
  const { serverUrl } = useContext(AuthDataContext);
  const [applications, setApplications] = useState([]);
  const [counts, setCounts] = useState({ pending: 0, approved: 0, rejected: 0, suspended: 0, total: 0 });
  const [filterStatus, setFilterStatus] = useState("all");
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState("");

  const fetchApplications = async () => {
    try {
      setLoading(true);
      setError("");
      const query = filterStatus === "all" ? "" : `?status=${filterStatus}`;
      const res = await axios.get(`${serverUrl}/api/admin/sellers${query}`, {
        withCredentials: true,
      });
      if (res.data.success) {
        setApplications(res.data.applications || []);
        if (res.data.counts) setCounts(res.data.counts);
      } else {
        setError(res.data.message || "Failed to load seller applications.");
      }
    } catch (err) {
      console.error("fetchApplications error:", err);
      setError(err.response?.data?.message || "Failed to connect to admin server.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchApplications();
  }, [filterStatus]);

  const handleApprove = async (id, storeName) => {
    if (!window.confirm(`Are you sure you want to APPROVE seller '${storeName}'?`)) return;
    try {
      setActionLoading(true);
      await axios.put(`${serverUrl}/api/admin/sellers/${id}/approve`, {}, { withCredentials: true });
      fetchApplications();
    } catch (err) {
      alert(err.response?.data?.message || "Failed to approve seller.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async (id, storeName) => {
    const reason = window.prompt(
      `Enter reason for rejecting '${storeName}':`,
      "Tax documentation or business address could not be verified."
    );
    if (reason === null) return;
    try {
      setActionLoading(true);
      await axios.put(
        `${serverUrl}/api/admin/sellers/${id}/reject`,
        { rejectionReason: reason },
        { withCredentials: true }
      );
      fetchApplications();
    } catch (err) {
      alert(err.response?.data?.message || "Failed to reject seller.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleSuspend = async (id, storeName) => {
    if (!window.confirm(`Are you sure you want to SUSPEND seller '${storeName}'? Their products will be hidden from the marketplace.`)) return;
    try {
      setActionLoading(true);
      await axios.put(`${serverUrl}/api/admin/sellers/${id}/suspend`, {}, { withCredentials: true });
      fetchApplications();
    } catch (err) {
      alert(err.response?.data?.message || "Failed to suspend seller.");
    } finally {
      setActionLoading(false);
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case "approved":
        return <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-950/80 text-emerald-300 border border-emerald-800"><FaCheckCircle /> Approved</span>;
      case "rejected":
        return <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-950/80 text-rose-300 border border-rose-800"><FaTimesCircle /> Rejected</span>;
      case "suspended":
        return <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-red-950/80 text-red-300 border border-red-800"><FaBan /> Suspended</span>;
      default:
        return <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-950/80 text-amber-300 border border-amber-800"><FaClock /> Pending Review</span>;
    }
  };

  return (
    <div className="w-[100vw] min-h-[100vh] bg-gradient-to-l from-[black] to-[#122222] text-white flex flex-col">
      <Nav />
      <div className="flex flex-1 pt-[70px]">
        <Sidebar />
        <main className="flex-1 ml-0 md:ml-[18%] p-6 md:p-10 max-w-7xl">
          {/* Header */}
          <div className="flex flex-col md:flex-row md:items-center justify-between pb-6 border-b border-gray-800 gap-4">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-white flex items-center gap-3">
                <FaStore className="text-teal-400" />
                Vendor Applications & Management
              </h1>
              <p className="text-sm text-gray-400 mt-1">
                Review onboarding applications, verify seller credentials, approve or reject vendors, and manage suspensions.
              </p>
            </div>

            <button
              onClick={fetchApplications}
              disabled={loading}
              title="Refresh Applications"
              className="p-2.5 rounded-xl bg-gray-900 border border-gray-800 hover:bg-gray-800 text-gray-300 transition-colors self-start md:self-auto cursor-pointer"
            >
              <MdRefresh className={`w-5 h-5 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>

          {/* Counts & Filter Tabs */}
          <div className="flex flex-wrap items-center gap-3 my-6">
            {[
              { id: "all", label: "All Vendors", count: counts.total },
              { id: "pending", label: "Pending", count: counts.pending },
              { id: "approved", label: "Approved", count: counts.approved },
              { id: "rejected", label: "Rejected", count: counts.rejected },
              { id: "suspended", label: "Suspended", count: counts.suspended },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setFilterStatus(tab.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs md:text-sm font-semibold border transition-all cursor-pointer ${
                  filterStatus === tab.id
                    ? "bg-[#357a7e] text-white border-teal-500 shadow-md shadow-teal-950/40"
                    : "bg-gray-900/80 text-gray-400 border-gray-800 hover:text-white hover:bg-gray-800"
                }`}
              >
                {tab.label}
                <span className="px-2 py-0.5 rounded-full text-xs bg-black/40 text-teal-300">
                  {tab.count}
                </span>
              </button>
            ))}
          </div>

          {error && (
            <div className="mb-6 p-4 rounded-xl bg-red-950/60 border border-red-800 text-red-200 text-sm">
              {error}
            </div>
          )}

          {/* Applications List */}
          {loading ? (
            <div className="flex flex-col items-center justify-center py-20">
              <div className="w-10 h-10 border-4 border-teal-500 border-t-transparent rounded-full animate-spin"></div>
              <p className="text-gray-400 text-sm mt-3">Loading vendor applications...</p>
            </div>
          ) : applications.length === 0 ? (
            <div className="bg-[#121f22]/70 border border-gray-800 rounded-2xl p-12 text-center">
              <FaStore className="w-16 h-16 text-gray-600 mx-auto mb-4" />
              <h3 className="text-lg font-bold text-gray-200">No applications match this filter</h3>
              <p className="text-gray-400 text-sm mt-1">There are currently no seller accounts under status '{filterStatus}'.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6">
              {applications.map((app) => (
                <div
                  key={app._id}
                  className="bg-[#121f22]/90 border border-gray-800 rounded-2xl p-6 shadow-xl flex flex-col gap-5 hover:border-gray-700 transition-all"
                >
                  {/* Top Bar: Store Name, Status & Action Buttons */}
                  <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-gray-800/80">
                    <div>
                      <div className="flex items-center gap-3">
                        <h2 className="text-xl font-bold text-white tracking-wide">{app.storeName}</h2>
                        {getStatusBadge(app.status)}
                      </div>
                      <p className="text-xs text-gray-400 mt-1">
                        Applied on {new Date(app.createdAt).toLocaleDateString()} by user{" "}
                        <strong className="text-teal-300">{app.user?.name}</strong> ({app.user?.email})
                      </p>
                    </div>

                    {/* Action Controls */}
                    <div className="flex items-center gap-2">
                      {app.status === "pending" && (
                        <>
                          <button
                            onClick={() => handleApprove(app._id, app.storeName)}
                            disabled={actionLoading}
                            className="px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors cursor-pointer shadow-md shadow-emerald-950/40"
                          >
                            Approve Seller
                          </button>
                          <button
                            onClick={() => handleReject(app._id, app.storeName)}
                            disabled={actionLoading}
                            className="px-4 py-2 rounded-xl text-xs font-semibold bg-rose-700 hover:bg-rose-600 text-white transition-colors cursor-pointer shadow-md shadow-rose-950/40"
                          >
                            Reject Application
                          </button>
                        </>
                      )}

                      {app.status === "approved" && (
                        <button
                          onClick={() => handleSuspend(app._id, app.storeName)}
                          disabled={actionLoading}
                          className="px-4 py-2 rounded-xl text-xs font-semibold bg-red-900/80 hover:bg-red-800 text-red-200 border border-red-700 transition-colors cursor-pointer"
                        >
                          Suspend Seller
                        </button>
                      )}

                      {(app.status === "suspended" || app.status === "rejected") && (
                        <button
                          onClick={() => handleApprove(app._id, app.storeName)}
                          disabled={actionLoading}
                          className="px-4 py-2 rounded-xl text-xs font-semibold bg-teal-700 hover:bg-teal-600 text-white transition-colors cursor-pointer"
                        >
                          Re-Approve Seller
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Body Details: 3-column grid */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-xs text-gray-300">
                    {/* Column 1: Business Contact */}
                    <div className="bg-black/30 p-4 rounded-xl border border-gray-800/60 flex flex-col gap-2">
                      <p className="font-semibold text-gray-400 uppercase tracking-wider text-[10px]">Contact Info</p>
                      <p className="flex items-center gap-2 text-sm text-gray-200">
                        <FaEnvelope className="text-teal-400" /> {app.businessEmail}
                      </p>
                      <p className="flex items-center gap-2 text-sm text-gray-200">
                        <FaPhone className="text-teal-400" /> {app.businessPhone}
                      </p>
                      {app.storeDescription && (
                        <p className="text-gray-400 italic mt-1 line-clamp-2">"{app.storeDescription}"</p>
                      )}
                    </div>

                    {/* Column 2: Legal & Tax */}
                    <div className="bg-black/30 p-4 rounded-xl border border-gray-800/60 flex flex-col gap-2">
                      <p className="font-semibold text-gray-400 uppercase tracking-wider text-[10px]">Tax & Registration</p>
                      <p className="flex items-center gap-2 text-sm text-gray-200 font-mono">
                        <FaFileInvoice className="text-teal-400" /> Tax ID: {app.taxId}
                      </p>
                      {app.reviewedBy && (
                        <p className="flex items-center gap-2 text-xs text-gray-400 mt-2">
                          <FaUserCheck className="text-teal-400" /> Reviewed by: {app.reviewedBy.name || app.reviewedBy.email}
                        </p>
                      )}
                      {app.reviewedAt && (
                        <p className="text-[11px] text-gray-500">
                          Timestamp: {new Date(app.reviewedAt).toLocaleString()}
                        </p>
                      )}
                    </div>

                    {/* Column 3: Business Address & Rejection Note */}
                    <div className="bg-black/30 p-4 rounded-xl border border-gray-800/60 flex flex-col gap-2">
                      <p className="font-semibold text-gray-400 uppercase tracking-wider text-[10px]">Business Address</p>
                      <p className="flex items-start gap-2 text-gray-300">
                        <FaMapMarkerAlt className="text-teal-400 shrink-0 mt-0.5" />
                        <span>
                          {app.businessAddress?.street}, {app.businessAddress?.city},{" "}
                          {app.businessAddress?.state} - {app.businessAddress?.postalCode},{" "}
                          {app.businessAddress?.country}
                        </span>
                      </p>
                      {app.rejectionReason && (
                        <div className="mt-2 p-2 rounded bg-rose-950/60 border border-rose-800/60 text-rose-300 text-[11px]">
                          <strong>Rejection Reason:</strong> {app.rejectionReason}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

export default Sellers;
