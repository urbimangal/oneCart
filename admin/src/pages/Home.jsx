import React, { useContext, useEffect, useState } from "react";
import Nav from "../component/Nav";
import Sidebar from "../component/Sidebar";
import axios from "axios";
import { AuthDataContext } from "../context/authContext";
import { FaRupeeSign, FaShoppingBag, FaStore, FaUsers, FaExclamationTriangle, FaCheckCircle, FaTimesCircle, FaBoxes } from "react-icons/fa";
import { MdTrendingUp, MdPendingActions, MdRefresh } from "react-icons/md";

function Home() {
  const { serverUrl } = useContext(AuthDataContext);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [timeRange, setTimeRange] = useState("30d");
  const [actionLoading, setActionLoading] = useState(false);

  const fetchAnalytics = async () => {
    try {
      setLoading(true);
      setError("");
      const res = await axios.get(`${serverUrl}/api/admin/analytics?range=${timeRange}`, {
        withCredentials: true,
      });
      if (res.data.success) {
        setAnalytics(res.data);
      } else {
        setError(res.data.message || "Failed to load platform analytics.");
      }
    } catch (err) {
      console.error("fetchAnalytics error:", err);
      setError(err.response?.data?.message || "Failed to connect to analytics server.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, [timeRange]);

  const handleApproveSeller = async (id, storeName) => {
    try {
      setActionLoading(true);
      await axios.put(`${serverUrl}/api/admin/sellers/${id}/approve`, {}, { withCredentials: true });
      fetchAnalytics();
    } catch (err) {
      alert(err.response?.data?.message || `Failed to approve ${storeName}`);
    } finally {
      setActionLoading(false);
    }
  };

  const handleRejectSeller = async (id, storeName) => {
    const reason = window.prompt(`Enter rejection reason for ${storeName}:`, "Application does not meet guidelines");
    if (reason === null) return;
    try {
      setActionLoading(true);
      await axios.put(`${serverUrl}/api/admin/sellers/${id}/reject`, { rejectionReason: reason }, { withCredentials: true });
      fetchAnalytics();
    } catch (err) {
      alert(err.response?.data?.message || `Failed to reject ${storeName}`);
    } finally {
      setActionLoading(false);
    }
  };

  const maxRevenue = analytics?.salesTrend?.length
    ? Math.max(...analytics.salesTrend.map((d) => d.revenue), 1)
    : 1;

  return (
    <div className="w-[100vw] min-h-[100vh] bg-gradient-to-l from-[black] to-[#122222] text-white flex flex-col">
      <Nav />
      <div className="flex flex-1 pt-[70px]">
        <Sidebar />
        <main className="flex-1 ml-0 md:ml-[18%] p-6 md:p-10 max-w-7xl">
          {/* Header & Date Range Controls */}
          <div className="flex flex-col md:flex-row md:items-center justify-between pb-6 border-b border-gray-800 gap-4">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-white flex items-center gap-2">
                Executive Platform Analytics
              </h1>
              <p className="text-sm text-gray-400 mt-1">
                Real-time marketplace oversight, multi-vendor performance and revenue intelligence
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-xl bg-gray-900 border border-gray-800 p-1">
                {["7d", "30d", "90d", "all"].map((r) => (
                  <button
                    key={r}
                    onClick={() => setTimeRange(r)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                      timeRange === r
                        ? "bg-[#357a7e] text-white shadow"
                        : "text-gray-400 hover:text-white"
                    }`}
                  >
                    {r === "7d" ? "7 Days" : r === "30d" ? "30 Days" : r === "90d" ? "90 Days" : "All Time"}
                  </button>
                ))}
              </div>

              <button
                onClick={fetchAnalytics}
                disabled={loading}
                title="Refresh Metrics"
                className="p-2 rounded-xl bg-gray-900 border border-gray-800 hover:bg-gray-800 text-gray-300 transition-colors"
              >
                <MdRefresh className={`w-5 h-5 ${loading ? "animate-spin" : ""}`} />
              </button>
            </div>
          </div>

          {/* Error State */}
          {error && (
            <div className="mt-6 p-4 rounded-xl bg-red-950/60 border border-red-800/80 flex items-center justify-between text-red-200">
              <div className="flex items-center gap-3">
                <FaExclamationTriangle className="w-5 h-5 text-red-400 shrink-0" />
                <span className="text-sm">{error}</span>
              </div>
              <button
                onClick={fetchAnalytics}
                className="px-3 py-1 bg-red-800 hover:bg-red-700 text-white rounded-lg text-xs font-semibold"
              >
                Retry
              </button>
            </div>
          )}

          {/* Loading Skeleton */}
          {loading && !analytics && (
            <div className="mt-8 space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-28 rounded-2xl bg-gray-900/60 border border-gray-800 animate-pulse p-4" />
                ))}
              </div>
              <div className="h-72 rounded-2xl bg-gray-900/60 border border-gray-800 animate-pulse" />
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="h-64 rounded-2xl bg-gray-900/60 border border-gray-800 animate-pulse" />
                <div className="h-64 rounded-2xl bg-gray-900/60 border border-gray-800 animate-pulse" />
              </div>
            </div>
          )}

          {/* Dashboard Content */}
          {analytics && (
            <div className="mt-6 space-y-8">
              {/* KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* Total Platform Revenue */}
                <div className="bg-gray-900/80 border border-gray-800 p-5 rounded-2xl relative overflow-hidden group hover:border-[#357a7e] transition-all">
                  <div className="flex items-center justify-between text-gray-400 text-xs font-medium uppercase tracking-wider">
                    <span>Platform GMV</span>
                    <span className="p-2 rounded-xl bg-teal-950/60 text-teal-400 border border-teal-800/40">
                      <FaRupeeSign className="w-4 h-4" />
                    </span>
                  </div>
                  <div className="text-2xl font-bold text-white mt-2">
                    ₹{analytics.summary.totalRevenue.toLocaleString("en-IN")}
                  </div>
                  <div className="text-xs text-gray-400 mt-1 flex items-center gap-1">
                    <MdTrendingUp className="text-emerald-400 w-4 h-4" />
                    <span>AOV: ₹{analytics.summary.avgOrderValue.toLocaleString("en-IN")}</span>
                  </div>
                </div>

                {/* Total Orders */}
                <div className="bg-gray-900/80 border border-gray-800 p-5 rounded-2xl relative overflow-hidden group hover:border-[#357a7e] transition-all">
                  <div className="flex items-center justify-between text-gray-400 text-xs font-medium uppercase tracking-wider">
                    <span>Total Orders</span>
                    <span className="p-2 rounded-xl bg-blue-950/60 text-blue-400 border border-blue-800/40">
                      <FaShoppingBag className="w-4 h-4" />
                    </span>
                  </div>
                  <div className="text-2xl font-bold text-white mt-2">
                    {analytics.summary.totalOrders.toLocaleString()}
                  </div>
                  <div className="text-xs text-gray-400 mt-1">
                    {analytics.orderStatuses.completed} completed · {analytics.orderStatuses.processing} active
                  </div>
                </div>

                {/* Active Sellers & Pending Applications */}
                <div className="bg-gray-900/80 border border-gray-800 p-5 rounded-2xl relative overflow-hidden group hover:border-[#357a7e] transition-all">
                  <div className="flex items-center justify-between text-gray-400 text-xs font-medium uppercase tracking-wider">
                    <span>Active Vendors</span>
                    <span className="p-2 rounded-xl bg-purple-950/60 text-purple-400 border border-purple-800/40">
                      <FaStore className="w-4 h-4" />
                    </span>
                  </div>
                  <div className="text-2xl font-bold text-white mt-2">
                    {analytics.sellers.counts.approved}
                  </div>
                  <div className="text-xs mt-1 flex items-center gap-1">
                    {analytics.sellers.counts.pending > 0 ? (
                      <span className="text-amber-400 font-semibold flex items-center gap-1">
                        <MdPendingActions /> {analytics.sellers.counts.pending} applications pending
                      </span>
                    ) : (
                      <span className="text-gray-400">All applications reviewed</span>
                    )}
                  </div>
                </div>

                {/* Catalog & Customers */}
                <div className="bg-gray-900/80 border border-gray-800 p-5 rounded-2xl relative overflow-hidden group hover:border-[#357a7e] transition-all">
                  <div className="flex items-center justify-between text-gray-400 text-xs font-medium uppercase tracking-wider">
                    <span>Catalog Products</span>
                    <span className="p-2 rounded-xl bg-emerald-950/60 text-emerald-400 border border-emerald-800/40">
                      <FaBoxes className="w-4 h-4" />
                    </span>
                  </div>
                  <div className="text-2xl font-bold text-white mt-2">
                    {analytics.catalog.totalProducts}
                  </div>
                  <div className="text-xs text-gray-400 mt-1">
                    {analytics.catalog.outOfStockProducts > 0 ? (
                      <span className="text-amber-400">{analytics.catalog.outOfStockProducts} out of stock</span>
                    ) : (
                      <span className="text-emerald-400">All in stock</span>
                    )}{" "}
                    · {analytics.catalog.totalCustomers} registered buyers
                  </div>
                </div>
              </div>

              {/* Sales Revenue Trend Chart */}
              <div className="bg-gray-900/80 border border-gray-800 rounded-2xl p-6">
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h2 className="text-lg font-bold text-white">Platform Revenue Trend</h2>
                    <p className="text-xs text-gray-400">Daily gross transaction volume for the selected timeframe</p>
                  </div>
                  <span className="text-xs font-medium px-3 py-1 rounded-full bg-teal-950/60 text-teal-300 border border-teal-800/60">
                    Range: {timeRange.toUpperCase()}
                  </span>
                </div>

                {analytics.salesTrend.length === 0 ? (
                  <div className="py-16 text-center text-gray-500 text-sm">
                    No transactions recorded during this timeframe.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {/* Visual Bar Chart */}
                    <div className="h-48 flex items-end gap-2 pt-6 pb-2 border-b border-gray-800 overflow-x-auto">
                      {analytics.salesTrend.map((d, idx) => {
                        const heightPct = Math.max((d.revenue / maxRevenue) * 100, 4);
                        return (
                          <div
                            key={idx}
                            className="flex-1 min-w-[28px] max-w-[48px] flex flex-col items-center group relative cursor-pointer"
                          >
                            {/* Tooltip */}
                            <div className="absolute -top-12 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-20 bg-gray-950 border border-gray-700 text-white text-[11px] py-1 px-2 rounded-lg whitespace-nowrap shadow-xl">
                              <p className="font-bold">₹{d.revenue.toLocaleString("en-IN")}</p>
                              <p className="text-gray-400">{d.orders} orders · {d.date}</p>
                            </div>

                            <div
                              style={{ height: `${heightPct}%` }}
                              className="w-full bg-gradient-to-t from-[#205256] to-[#45a4aa] rounded-t-md group-hover:from-teal-500 group-hover:to-teal-300 transition-all"
                            />
                            <span className="text-[10px] text-gray-500 mt-2 truncate w-full text-center">
                              {d.date.slice(5)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Order Status Distribution & Payment Methods */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Order Status Breakdown */}
                <div className="bg-gray-900/80 border border-gray-800 rounded-2xl p-6">
                  <h2 className="text-lg font-bold text-white mb-1">Order Fulfillment Status</h2>
                  <p className="text-xs text-gray-400 mb-5">Distribution across pipeline stages</p>

                  <div className="space-y-3">
                    {[
                      { key: "processing", label: "Processing & Ready to Ship", color: "bg-blue-500" },
                      { key: "partially_shipped", label: "Partially Dispatched", color: "bg-amber-500" },
                      { key: "completed", label: "Completed / Delivered", color: "bg-emerald-500" },
                      { key: "pending", label: "Awaiting Online Payment", color: "bg-purple-500" },
                      { key: "cancelled", label: "Cancelled", color: "bg-rose-500" },
                    ].map((st) => {
                      const count = analytics.orderStatuses[st.key] || 0;
                      const total = analytics.summary.totalOrders || 1;
                      const pct = Math.round((count / total) * 100);
                      return (
                        <div key={st.key} className="space-y-1">
                          <div className="flex justify-between text-xs text-gray-300">
                            <span>{st.label}</span>
                            <span className="font-semibold text-white">{count} ({pct}%)</span>
                          </div>
                          <div className="w-full h-2 bg-gray-800 rounded-full overflow-hidden">
                            <div style={{ width: `${pct}%` }} className={`h-full ${st.color} transition-all duration-500`} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Top Performing Vendors */}
                <div className="bg-gray-900/80 border border-gray-800 rounded-2xl p-6">
                  <h2 className="text-lg font-bold text-white mb-1">Top Performing Vendors</h2>
                  <p className="text-xs text-gray-400 mb-5">Highest grossing approved marketplace sellers</p>

                  {analytics.sellers.topSellers.length === 0 ? (
                    <div className="py-12 text-center text-gray-500 text-sm">
                      No vendor sales recorded in this timeframe.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {analytics.sellers.topSellers.map((seller, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between p-3 rounded-xl bg-gray-950/60 border border-gray-800/80"
                        >
                          <div className="flex items-center gap-3">
                            <span className="w-6 h-6 rounded-full bg-gray-800 text-teal-400 font-bold text-xs flex items-center justify-center">
                              #{idx + 1}
                            </span>
                            <div>
                              <p className="text-sm font-semibold text-white">{seller.storeName}</p>
                              <p className="text-xs text-gray-400">{seller.sellerEmail || "Registered Seller"}</p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="text-sm font-bold text-teal-300">
                              ₹{seller.totalRevenue.toLocaleString("en-IN")}
                            </p>
                            <p className="text-[11px] text-gray-400">{seller.totalOrders} sub-orders</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Pending Seller Applications Review Table */}
              <div className="bg-gray-900/80 border border-gray-800 rounded-2xl p-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-lg font-bold text-white">Pending Seller Applications</h2>
                    <p className="text-xs text-gray-400">Review and authorize new vendor onboarding requests</p>
                  </div>
                  {analytics.sellers.pendingApplications.length > 0 && (
                    <span className="px-2.5 py-1 text-xs rounded-full bg-amber-950/80 text-amber-300 border border-amber-800/60 font-medium">
                      {analytics.sellers.pendingApplications.length} Action Required
                    </span>
                  )}
                </div>

                {analytics.sellers.pendingApplications.length === 0 ? (
                  <div className="py-10 text-center text-gray-500 text-sm flex flex-col items-center justify-center gap-2">
                    <FaCheckCircle className="text-emerald-500 w-6 h-6" />
                    <span>All seller applications are currently up to date.</span>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm text-gray-300">
                      <thead className="bg-gray-950/80 text-xs uppercase text-gray-400 border-b border-gray-800">
                        <tr>
                          <th className="py-3 px-4">Store Name</th>
                          <th className="py-3 px-4">Applicant</th>
                          <th className="py-3 px-4">Submitted</th>
                          <th className="py-3 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-800/60">
                        {analytics.sellers.pendingApplications.map((app) => (
                          <tr key={app._id} className="hover:bg-gray-800/30 transition-colors">
                            <td className="py-3 px-4 font-semibold text-white">{app.storeName}</td>
                            <td className="py-3 px-4">
                              <div>{app.user?.name}</div>
                              <div className="text-xs text-gray-500">{app.user?.email}</div>
                            </td>
                            <td className="py-3 px-4 text-xs text-gray-400">
                              {new Date(app.createdAt).toLocaleDateString()}
                            </td>
                            <td className="py-3 px-4 text-right space-x-2">
                              <button
                                disabled={actionLoading}
                                onClick={() => handleApproveSeller(app._id, app.storeName)}
                                className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-white rounded-lg text-xs font-semibold transition-colors"
                              >
                                Approve
                              </button>
                              <button
                                disabled={actionLoading}
                                onClick={() => handleRejectSeller(app._id, app.storeName)}
                                className="px-3 py-1.5 bg-rose-800 hover:bg-rose-700 text-white rounded-lg text-xs font-semibold transition-colors"
                              >
                                Reject
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Recent Orders Overview */}
              <div className="bg-gray-900/80 border border-gray-800 rounded-2xl p-6">
                <h2 className="text-lg font-bold text-white mb-1">Recent Platform Orders</h2>
                <p className="text-xs text-gray-400 mb-4">Latest multi-vendor transactions across the marketplace</p>

                {analytics.recentOrders.length === 0 ? (
                  <div className="py-10 text-center text-gray-500 text-sm">
                    No orders placed yet.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm text-gray-300">
                      <thead className="bg-gray-950/80 text-xs uppercase text-gray-400 border-b border-gray-800">
                        <tr>
                          <th className="py-3 px-4">Order #</th>
                          <th className="py-3 px-4">Customer</th>
                          <th className="py-3 px-4">Vendor Packages</th>
                          <th className="py-3 px-4">Amount</th>
                          <th className="py-3 px-4">Payment</th>
                          <th className="py-3 px-4">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-800/60">
                        {analytics.recentOrders.map((ord) => (
                          <tr key={ord._id} className="hover:bg-gray-800/30 transition-colors">
                            <td className="py-3 px-4 font-mono text-xs text-teal-300">{ord.orderNumber}</td>
                            <td className="py-3 px-4">
                              <div className="font-medium text-white">{ord.customer?.name || "Customer"}</div>
                              <div className="text-xs text-gray-500">{ord.customer?.email}</div>
                            </td>
                            <td className="py-3 px-4 text-xs text-gray-400">
                              {ord.subOrders?.map((s) => s.sellerStoreName).join(", ") || `${ord.subOrders?.length || 1} vendor(s)`}
                            </td>
                            <td className="py-3 px-4 font-semibold text-white">
                              ₹{ord.totalPrice.toLocaleString("en-IN")}
                            </td>
                            <td className="py-3 px-4">
                              <span
                                className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                                  ord.paymentStatus === "paid"
                                    ? "bg-emerald-950 text-emerald-300 border border-emerald-800/60"
                                    : ord.paymentStatus === "failed"
                                    ? "bg-rose-950 text-rose-300 border border-rose-800/60"
                                    : "bg-amber-950 text-amber-300 border border-amber-800/60"
                                }`}
                              >
                                {ord.paymentMethod} ({ord.paymentStatus})
                              </span>
                            </td>
                            <td className="py-3 px-4">
                              <span
                                className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                                  ord.orderStatus === "completed"
                                    ? "bg-emerald-950 text-emerald-300 border border-emerald-800/60"
                                    : ord.orderStatus === "processing"
                                    ? "bg-blue-950 text-blue-300 border border-blue-800/60"
                                    : ord.orderStatus === "cancelled"
                                    ? "bg-rose-950 text-rose-300 border border-rose-800/60"
                                    : "bg-gray-800 text-gray-300"
                                }`}
                              >
                                {ord.orderStatus}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

export default Home;
