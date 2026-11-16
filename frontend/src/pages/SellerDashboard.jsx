import React, { useContext, useEffect, useState } from "react";
import axios from "axios";
import { authDataContext } from "../context/AuthContext";
import { useNavigate } from "react-router-dom";
import {
  FaRupeeSign,
  FaShoppingBag,
  FaBoxes,
  FaExclamationTriangle,
  FaClock,
} from "react-icons/fa";
import { MdRefresh, MdTrendingUp } from "react-icons/md";

function SellerDashboard() {
  const { serverUrl } = useContext(authDataContext);
  const navigate = useNavigate();

  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [timeRange, setTimeRange] = useState("30d");

  // Status update modal state
  const [selectedSubOrder, setSelectedSubOrder] = useState(null);
  const [newStatus, setNewStatus] = useState("shipped");
  const [courierName, setCourierName] = useState("");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [statusNote, setStatusNote] = useState("");
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const fetchSellerAnalytics = async () => {
    try {
      setLoading(true);
      setError("");
      const res = await axios.get(
        `${serverUrl}/api/sellers/analytics?range=${timeRange}`,
        { withCredentials: true }
      );
      if (res.data.success) {
        setAnalytics(res.data);
      } else {
        setError(res.data.message || "Failed to load seller analytics.");
      }
    } catch (err) {
      console.error("fetchSellerAnalytics error:", err);
      if (err.response?.status === 403) {
        setError("Access restricted: You must be an approved seller to view this portal.");
      } else {
        setError(err.response?.data?.message || "Failed to load seller dashboard.");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSellerAnalytics();
  }, [timeRange]);

  const handleUpdateStatus = async (e) => {
    e.preventDefault();
    if (!selectedSubOrder) return;

    try {
      setUpdatingStatus(true);
      const res = await axios.put(
        `${serverUrl}/api/sellers/orders/${selectedSubOrder._id}/status`,
        {
          status: newStatus,
          courierName: newStatus === "shipped" ? courierName : undefined,
          trackingNumber: newStatus === "shipped" ? trackingNumber : undefined,
          note: statusNote,
        },
        { withCredentials: true }
      );

      if (res.data.success) {
        setSelectedSubOrder(null);
        setCourierName("");
        setTrackingNumber("");
        setStatusNote("");
        fetchSellerAnalytics();
      }
    } catch (err) {
      alert(err.response?.data?.message || "Failed to update fulfillment status.");
    } finally {
      setUpdatingStatus(false);
    }
  };

  const maxRevenue = analytics?.salesTrend?.length
    ? Math.max(...analytics.salesTrend.map((d) => d.revenue), 1)
    : 1;

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 pt-[80px] pb-16 px-4 md:px-8">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Top Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between pb-6 border-b border-slate-800 gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl md:text-3xl font-bold text-white tracking-tight">
                Seller Command Center
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-950 text-emerald-300 border border-emerald-800/80">
                Approved Vendor
              </span>
            </div>
            <p className="text-sm text-slate-400 mt-1">
              Store operations, localized revenue tracking, and inventory telemetry
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-xl bg-slate-950 border border-slate-800 p-1">
              {["7d", "30d", "90d", "all"].map((r) => (
                <button
                  key={r}
                  onClick={() => setTimeRange(r)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                    timeRange === r
                      ? "bg-teal-600 text-white shadow-sm"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  {r === "7d" ? "7 Days" : r === "30d" ? "30 Days" : r === "90d" ? "90 Days" : "All Time"}
                </button>
              ))}
            </div>

            <button
              onClick={fetchSellerAnalytics}
              disabled={loading}
              title="Refresh Analytics"
              className="p-2 rounded-xl bg-slate-950 border border-slate-800 hover:bg-slate-800 text-slate-300 transition-colors"
            >
              <MdRefresh className={`w-5 h-5 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        {/* Error State */}
        {error && (
          <div className="p-4 rounded-xl bg-red-950/70 border border-red-800/80 flex items-center justify-between text-red-200">
            <div className="flex items-center gap-3">
              <FaExclamationTriangle className="w-5 h-5 text-red-400 shrink-0" />
              <span className="text-sm">{error}</span>
            </div>
            <button
              onClick={() => navigate("/seller/apply")}
              className="px-3 py-1.5 bg-red-800 hover:bg-red-700 text-white rounded-lg text-xs font-semibold"
            >
              Check Seller Status
            </button>
          </div>
        )}

        {/* Loading Skeletons */}
        {loading && !analytics && (
          <div className="space-y-6 animate-pulse">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-28 rounded-2xl bg-slate-950/70 border border-slate-800" />
              ))}
            </div>
            <div className="h-72 rounded-2xl bg-slate-950/70 border border-slate-800" />
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="h-64 rounded-2xl bg-slate-950/70 border border-slate-800" />
              <div className="h-64 rounded-2xl bg-slate-950/70 border border-slate-800" />
            </div>
          </div>
        )}

        {/* Dashboard Content */}
        {analytics && (
          <div className="space-y-8">
            {/* KPI Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Store Revenue */}
              <div className="bg-slate-950/70 border border-slate-800 p-5 rounded-2xl relative overflow-hidden group hover:border-teal-500/60 transition-all">
                <div className="flex items-center justify-between text-slate-400 text-xs font-medium uppercase tracking-wider">
                  <span>Store Net Revenue</span>
                  <span className="p-2 rounded-xl bg-teal-950 text-teal-400 border border-teal-800/40">
                    <FaRupeeSign className="w-4 h-4" />
                  </span>
                </div>
                <div className="text-2xl font-bold text-white mt-2">
                  ₹{analytics.summary.totalRevenue.toLocaleString("en-IN")}
                </div>
                <div className="text-xs text-slate-400 mt-1 flex items-center gap-1">
                  <MdTrendingUp className="text-emerald-400 w-4 h-4" />
                  <span>AOV: ₹{analytics.summary.avgOrderValue.toLocaleString("en-IN")}</span>
                </div>
              </div>

              {/* Total Sub-Orders */}
              <div className="bg-slate-950/70 border border-slate-800 p-5 rounded-2xl relative overflow-hidden group hover:border-teal-500/60 transition-all">
                <div className="flex items-center justify-between text-slate-400 text-xs font-medium uppercase tracking-wider">
                  <span>Fulfillments</span>
                  <span className="p-2 rounded-xl bg-blue-950 text-blue-400 border border-blue-800/40">
                    <FaShoppingBag className="w-4 h-4" />
                  </span>
                </div>
                <div className="text-2xl font-bold text-white mt-2">
                  {analytics.summary.totalOrders}
                </div>
                <div className="text-xs text-slate-400 mt-1">
                  {analytics.statusBreakdown.delivered} delivered · {analytics.statusBreakdown.processing} in progress
                </div>
              </div>

              {/* Active Pipeline */}
              <div className="bg-slate-950/70 border border-slate-800 p-5 rounded-2xl relative overflow-hidden group hover:border-teal-500/60 transition-all">
                <div className="flex items-center justify-between text-slate-400 text-xs font-medium uppercase tracking-wider">
                  <span>Pending Dispatch</span>
                  <span className="p-2 rounded-xl bg-amber-950 text-amber-400 border border-amber-800/40">
                    <FaClock className="w-4 h-4" />
                  </span>
                </div>
                <div className="text-2xl font-bold text-white mt-2">
                  {analytics.statusBreakdown.pending + analytics.statusBreakdown.processing}
                </div>
                <div className="text-xs text-slate-400 mt-1">
                  {analytics.statusBreakdown.shipped} in transit with couriers
                </div>
              </div>

              {/* Warehouse Inventory */}
              <div className="bg-slate-950/70 border border-slate-800 p-5 rounded-2xl relative overflow-hidden group hover:border-teal-500/60 transition-all">
                <div className="flex items-center justify-between text-slate-400 text-xs font-medium uppercase tracking-wider">
                  <span>Inventory Stock</span>
                  <span className="p-2 rounded-xl bg-purple-950 text-purple-400 border border-purple-800/40">
                    <FaBoxes className="w-4 h-4" />
                  </span>
                </div>
                <div className="text-2xl font-bold text-white mt-2">
                  {analytics.inventory.totalStockUnits} units
                </div>
                <div className="text-xs text-slate-400 mt-1">
                  {analytics.inventory.lowStock > 0 ? (
                    <span className="text-amber-400 font-semibold">{analytics.inventory.lowStock} low stock</span>
                  ) : (
                    <span className="text-emerald-400">Stock healthy</span>
                  )}{" "}
                  · {analytics.inventory.outOfStock} out of stock
                </div>
              </div>
            </div>

            {/* Sales Revenue Trend Visualization */}
            <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-6">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-lg font-bold text-white">Store Sales Trend</h2>
                  <p className="text-xs text-slate-400">Your daily net sales volume</p>
                </div>
                <span className="text-xs font-medium px-3 py-1 rounded-full bg-teal-950 text-teal-300 border border-teal-800/60">
                  Range: {timeRange.toUpperCase()}
                </span>
              </div>

              {analytics.salesTrend.length === 0 ? (
                <div className="py-16 text-center text-slate-500 text-sm">
                  No sales recorded for this timeframe.
                </div>
              ) : (
                <div className="h-48 flex items-end gap-2 pt-6 pb-2 border-b border-slate-800 overflow-x-auto">
                  {analytics.salesTrend.map((d, idx) => {
                    const heightPct = Math.max((d.revenue / maxRevenue) * 100, 5);
                    return (
                      <div
                        key={idx}
                        className="flex-1 min-w-[28px] max-w-[48px] flex flex-col items-center group relative cursor-pointer"
                      >
                        {/* Tooltip */}
                        <div className="absolute -top-12 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-20 bg-slate-900 border border-slate-700 text-white text-[11px] py-1 px-2 rounded-lg whitespace-nowrap shadow-xl">
                          <p className="font-bold">₹{d.revenue.toLocaleString("en-IN")}</p>
                          <p className="text-slate-400">{d.orders} orders · {d.date}</p>
                        </div>

                        <div
                          style={{ height: `${heightPct}%` }}
                          className="w-full bg-gradient-to-t from-teal-800 to-teal-400 rounded-t-md group-hover:from-teal-500 group-hover:to-teal-300 transition-all"
                        />
                        <span className="text-[10px] text-slate-500 mt-2 truncate w-full text-center">
                          {d.date.slice(5)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Top Products & Order Breakdown */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Top Selling Products */}
              <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-6">
                <h2 className="text-lg font-bold text-white mb-1">Top Selling Products</h2>
                <p className="text-xs text-slate-400 mb-4">Your store's highest performing inventory</p>

                {analytics.topProducts.length === 0 ? (
                  <div className="py-12 text-center text-slate-500 text-sm">
                    No product sales in this timeframe.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {analytics.topProducts.map((prod, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between p-3 rounded-xl bg-slate-900/60 border border-slate-800/80"
                      >
                        <div className="flex items-center gap-3">
                          <img
                            src={prod.image || "https://placehold.co/40"}
                            alt={prod.name}
                            className="w-10 h-10 rounded-lg object-cover bg-slate-800"
                          />
                          <div>
                            <p className="text-sm font-semibold text-white truncate max-w-[200px]">{prod.name}</p>
                            <p className="text-xs text-slate-400">{prod.unitsSold} units sold</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-bold text-teal-300">
                            ₹{prod.revenue.toLocaleString("en-IN")}
                          </p>
                          <p className="text-[11px] text-slate-500">₹{prod.price} / unit</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Status Breakdown & Fulfillment Health */}
              <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-6">
                <h2 className="text-lg font-bold text-white mb-1">Fulfillment Status Breakdown</h2>
                <p className="text-xs text-slate-400 mb-5">Order state progression</p>

                <div className="space-y-3">
                  {[
                    { key: "pending", label: "Pending Confirmation", color: "bg-amber-500" },
                    { key: "processing", label: "Processing & Packaging", color: "bg-blue-500" },
                    { key: "shipped", label: "Dispatched & In Transit", color: "bg-purple-500" },
                    { key: "delivered", label: "Delivered Successfully", color: "bg-emerald-500" },
                    { key: "cancelled", label: "Cancelled", color: "bg-rose-500" },
                  ].map((st) => {
                    const count = analytics.statusBreakdown[st.key] || 0;
                    const total = analytics.summary.totalOrders || 1;
                    const pct = Math.round((count / total) * 100);
                    return (
                      <div key={st.key} className="space-y-1">
                        <div className="flex justify-between text-xs text-slate-300">
                          <span>{st.label}</span>
                          <span className="font-semibold text-white">{count} ({pct}%)</span>
                        </div>
                        <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                          <div style={{ width: `${pct}%` }} className={`h-full ${st.color} transition-all duration-500`} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Recent Orders & Fulfillment Actions */}
            <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-lg font-bold text-white">Recent Vendor Orders</h2>
                  <p className="text-xs text-slate-400">Fulfill packages and update tracking information</p>
                </div>
              </div>

              {analytics.recentOrders.length === 0 ? (
                <div className="py-12 text-center text-slate-500 text-sm">
                  No orders received yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm text-slate-300">
                    <thead className="bg-slate-900/80 text-xs uppercase text-slate-400 border-b border-slate-800">
                      <tr>
                        <th className="py-3 px-4">Sub-Order #</th>
                        <th className="py-3 px-4">Customer</th>
                        <th className="py-3 px-4">Items</th>
                        <th className="py-3 px-4">Subtotal</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {analytics.recentOrders.map((ord) => (
                        <tr key={ord._id} className="hover:bg-slate-900/40 transition-colors">
                          <td className="py-3 px-4 font-mono text-xs text-teal-300 font-semibold">
                            {ord.subOrderNumber}
                            <div className="text-[10px] text-slate-500">
                              {new Date(ord.createdAt).toLocaleDateString()}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-medium text-white">{ord.customer?.name}</div>
                            <div className="text-xs text-slate-500">{ord.customer?.phone}</div>
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-400">
                            {ord.items.map((i) => `${i.name} (x${i.quantity})`).join(", ")}
                          </td>
                          <td className="py-3 px-4 font-bold text-white whitespace-nowrap">
                            ₹{ord.totalAmount.toLocaleString("en-IN")}
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                                ord.fulfillmentStatus === "delivered"
                                  ? "bg-emerald-950 text-emerald-300 border border-emerald-800/60"
                                  : ord.fulfillmentStatus === "shipped"
                                  ? "bg-blue-950 text-blue-300 border border-blue-800/60"
                                  : ord.fulfillmentStatus === "cancelled"
                                  ? "bg-rose-950 text-rose-300 border border-rose-800/60"
                                  : "bg-amber-950 text-amber-300 border border-amber-800/60"
                              }`}
                            >
                              {ord.fulfillmentStatus}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            {ord.fulfillmentStatus !== "delivered" && ord.fulfillmentStatus !== "cancelled" ? (
                              <button
                                onClick={() => {
                                  setSelectedSubOrder(ord);
                                  setNewStatus(ord.fulfillmentStatus === "pending" ? "processing" : "shipped");
                                }}
                                className="px-3 py-1 bg-teal-700 hover:bg-teal-600 text-white rounded-lg text-xs font-semibold transition-colors"
                              >
                                Update Status
                              </button>
                            ) : (
                              <span className="text-xs text-slate-500">Completed</span>
                            )}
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

        {/* Update Fulfillment Modal */}
        {selectedSubOrder && (
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
              <h3 className="text-lg font-bold text-white">
                Update Fulfillment: {selectedSubOrder.subOrderNumber}
              </h3>
              <p className="text-xs text-slate-400">
                Current status: <span className="font-semibold text-white uppercase">{selectedSubOrder.fulfillmentStatus}</span>
              </p>

              <form onSubmit={handleUpdateStatus} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Target Status</label>
                  <select
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-teal-500"
                  >
                    {selectedSubOrder.fulfillmentStatus === "pending" && (
                      <>
                        <option value="processing">Processing & Packaged</option>
                        <option value="cancelled">Cancelled</option>
                      </>
                    )}
                    {selectedSubOrder.fulfillmentStatus === "processing" && (
                      <>
                        <option value="shipped">Shipped & In Transit</option>
                        <option value="cancelled">Cancelled</option>
                      </>
                    )}
                    {selectedSubOrder.fulfillmentStatus === "shipped" && (
                      <option value="delivered">Delivered to Customer</option>
                    )}
                  </select>
                </div>

                {newStatus === "shipped" && (
                  <>
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">Courier Partner</label>
                      <input
                        type="text"
                        placeholder="e.g. BlueDart, Delhivery, DTDC"
                        value={courierName}
                        onChange={(e) => setCourierName(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-teal-500"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">Tracking Number</label>
                      <input
                        type="text"
                        placeholder="e.g. TRK123456789"
                        value={trackingNumber}
                        onChange={(e) => setTrackingNumber(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-teal-500"
                        required
                      />
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Optional Note</label>
                  <input
                    type="text"
                    placeholder="e.g. Package handed over to courier"
                    value={statusNote}
                    onChange={(e) => setStatusNote(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-teal-500"
                  />
                </div>

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setSelectedSubOrder(null)}
                    className="px-4 py-2 text-xs font-semibold rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={updatingStatus}
                    className="px-4 py-2 text-xs font-semibold rounded-xl bg-teal-600 hover:bg-teal-500 text-white"
                  >
                    {updatingStatus ? "Updating..." : "Save Transition"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default SellerDashboard;
