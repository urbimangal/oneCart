import React, { useContext, useEffect, useState } from "react";
import Nav from "../component/Nav";
import Sidebar from "../component/Sidebar";
import axios from "axios";
import { AuthDataContext } from "../context/authContext";
import { FaShoppingBag, FaSearch, FaExclamationTriangle } from "react-icons/fa";
import { MdRefresh } from "react-icons/md";

function Orders() {
  const { serverUrl } = useContext(AuthDataContext);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");

  const fetchOrders = async () => {
    try {
      setLoading(true);
      setError("");
      const params = new URLSearchParams();
      if (statusFilter !== "all") params.append("status", statusFilter);

      const res = await axios.get(`${serverUrl}/api/admin/orders?${params.toString()}`, {
        withCredentials: true,
      });

      if (res.data.success) {
        setOrders(res.data.orders || []);
      } else {
        setError(res.data.message || "Failed to load orders.");
      }
    } catch (err) {
      console.error("fetchOrders error:", err);
      setError(err.response?.data?.message || "Failed to fetch orders from server.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, [statusFilter]);

  const filteredOrders = orders.filter((o) => {
    if (!searchTerm.trim()) return true;
    const term = searchTerm.toLowerCase();
    return (
      o.orderNumber?.toLowerCase().includes(term) ||
      o.customer?.name?.toLowerCase().includes(term) ||
      o.customer?.email?.toLowerCase().includes(term) ||
      o.shippingAddress?.city?.toLowerCase().includes(term)
    );
  });

  return (
    <div className="w-[100vw] min-h-[100vh] bg-gradient-to-l from-[black] to-[#122222] text-white flex flex-col">
      <Nav />
      <div className="flex flex-1 pt-[70px]">
        <Sidebar />
        <main className="flex-1 ml-0 md:ml-[18%] p-6 md:p-10 max-w-7xl">
          {/* Header */}
          <div className="flex flex-col md:flex-row md:items-center justify-between pb-6 border-b border-gray-800 gap-4">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-white flex items-center gap-2">
                Marketplace Orders Management
              </h1>
              <p className="text-sm text-gray-400 mt-1">
                Monitor and review consolidated multi-vendor customer orders
              </p>
            </div>

            <button
              onClick={fetchOrders}
              disabled={loading}
              className="p-2 rounded-xl bg-gray-900 border border-gray-800 hover:bg-gray-800 text-gray-300 self-start md:self-auto flex items-center gap-2 text-xs font-semibold px-4 py-2"
            >
              <MdRefresh className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>
          </div>

          {/* Filters & Search */}
          <div className="mt-6 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2 overflow-x-auto w-full sm:w-auto pb-2 sm:pb-0">
              {["all", "processing", "partially_shipped", "completed", "cancelled"].map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize whitespace-nowrap transition-all ${
                    statusFilter === st
                      ? "bg-[#357a7e] text-white"
                      : "bg-gray-900 border border-gray-800 text-gray-400 hover:text-white"
                  }`}
                >
                  {st.replace("_", " ")}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-72">
              <FaSearch className="absolute left-3 top-3 text-gray-500 w-3.5 h-3.5" />
              <input
                type="text"
                placeholder="Search order #, customer..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-gray-900 border border-gray-800 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-teal-500"
              />
            </div>
          </div>

          {/* Error Banner */}
          {error && (
            <div className="mt-6 p-4 rounded-xl bg-red-950/60 border border-red-800 flex items-center justify-between text-red-200">
              <div className="flex items-center gap-2 text-sm">
                <FaExclamationTriangle className="text-red-400" />
                <span>{error}</span>
              </div>
              <button
                onClick={fetchOrders}
                className="px-3 py-1 bg-red-800 hover:bg-red-700 text-white rounded text-xs font-semibold"
              >
                Retry
              </button>
            </div>
          )}

          {/* Orders Table */}
          <div className="mt-6 bg-gray-900/80 border border-gray-800 rounded-2xl overflow-hidden">
            {loading ? (
              <div className="p-12 text-center text-gray-400 text-sm animate-pulse">
                Loading marketplace orders...
              </div>
            ) : filteredOrders.length === 0 ? (
              <div className="py-16 text-center text-gray-500 text-sm flex flex-col items-center justify-center gap-2">
                <FaShoppingBag className="w-8 h-8 text-gray-600" />
                <span>No orders found matching the selected criteria.</span>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-gray-300">
                  <thead className="bg-gray-950/80 text-xs uppercase text-gray-400 border-b border-gray-800">
                    <tr>
                      <th className="py-3 px-4">Order #</th>
                      <th className="py-3 px-4">Customer</th>
                      <th className="py-3 px-4">Fulfillment Details</th>
                      <th className="py-3 px-4">Amount</th>
                      <th className="py-3 px-4">Payment</th>
                      <th className="py-3 px-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-800/60">
                    {filteredOrders.map((ord) => (
                      <tr key={ord._id} className="hover:bg-gray-800/30 transition-colors">
                        <td className="py-3 px-4 font-mono text-xs text-teal-300 font-semibold">
                          {ord.orderNumber}
                          <div className="text-[10px] text-gray-500">
                            {new Date(ord.createdAt).toLocaleString()}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-white">{ord.customer?.name || "Customer"}</div>
                          <div className="text-xs text-gray-500">{ord.customer?.email}</div>
                          <div className="text-xs text-gray-400 mt-0.5">
                            {ord.shippingAddress?.city}, {ord.shippingAddress?.state}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="space-y-1">
                            {ord.subOrders?.map((sub, idx) => (
                              <div
                                key={idx}
                                className="text-xs flex items-center justify-between p-1.5 rounded bg-gray-950/60 border border-gray-800/60"
                              >
                                <span className="font-semibold text-gray-300">{sub.sellerStoreName}</span>
                                <span
                                  className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
                                    sub.fulfillmentStatus === "delivered"
                                      ? "bg-emerald-950 text-emerald-400"
                                      : sub.fulfillmentStatus === "shipped"
                                      ? "bg-blue-950 text-blue-400"
                                      : sub.fulfillmentStatus === "cancelled"
                                      ? "bg-rose-950 text-rose-400"
                                      : "bg-amber-950 text-amber-400"
                                  }`}
                                >
                                  {sub.fulfillmentStatus}
                                </span>
                              </div>
                            ))}
                          </div>
                        </td>
                        <td className="py-3 px-4 font-bold text-white whitespace-nowrap">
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
                            className={`text-[11px] font-semibold px-2.5 py-1 rounded-full ${
                              ord.orderStatus === "completed"
                                ? "bg-emerald-950 text-emerald-300 border border-emerald-800/60"
                                : ord.orderStatus === "processing"
                                ? "bg-blue-950 text-blue-300 border border-blue-800/60"
                                : ord.orderStatus === "partially_shipped"
                                ? "bg-amber-950 text-amber-300 border border-amber-800/60"
                                : ord.orderStatus === "cancelled"
                                ? "bg-rose-950 text-rose-300 border border-rose-800/60"
                                : "bg-gray-800 text-gray-300"
                            }`}
                          >
                            {ord.orderStatus.replace("_", " ")}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

export default Orders;
