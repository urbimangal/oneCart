import React, { useContext, useEffect, useState } from "react";
import Title from "../component/Title";
import { authDataContext } from "../context/AuthContext";
import axios from "axios";
import { FaBoxOpen, FaTruck, FaCheckCircle, FaTimesCircle, FaClock, FaStore } from "react-icons/fa";

function Orders() {
  const { serverUrl } = useContext(authDataContext);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionLoading, setActionLoading] = useState(false);

  const fetchOrders = async () => {
    try {
      setLoading(true);
      setError("");
      const res = await axios.get(`${serverUrl}/api/orders/my-orders`, { withCredentials: true });
      if (res.data.success) {
        setOrders(res.data.orders || []);
      } else {
        setError(res.data.message || "Failed to load orders.");
      }
    } catch (err) {
      console.error("fetchOrders error:", err);
      setError(err.response?.data?.message || "Failed to load orders history.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  const handleCancelOrder = async (orderId, orderNumber) => {
    const reason = window.prompt(`Enter reason for cancelling order ${orderNumber}:`, "Changed my mind");
    if (reason === null) return;

    try {
      setActionLoading(true);
      const res = await axios.put(
        `${serverUrl}/api/orders/${orderId}/cancel`,
        { reason },
        { withCredentials: true }
      );
      if (res.data.success) {
        alert("Order cancelled successfully.");
        fetchOrders();
      }
    } catch (err) {
      console.error("Cancel order error:", err);
      alert(err.response?.data?.message || "Failed to cancel order.");
    } finally {
      setActionLoading(false);
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case "delivered":
      case "completed":
        return <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-950/80 text-emerald-300 border border-emerald-800"><FaCheckCircle /> Delivered</span>;
      case "shipped":
      case "partially_shipped":
        return <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-indigo-950/80 text-indigo-300 border border-indigo-800"><FaTruck /> Shipped</span>;
      case "processing":
        return <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-blue-950/80 text-blue-300 border border-blue-800"><FaClock /> Processing</span>;
      case "cancelled":
        return <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-rose-950/80 text-rose-300 border border-rose-800"><FaTimesCircle /> Cancelled</span>;
      default:
        return <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-amber-950/80 text-amber-300 border border-amber-800"><FaClock /> Pending</span>;
    }
  };

  return (
    <div className="w-[100vw] min-h-[100vh] bg-gradient-to-l from-[#110c14] to-[#101f23] text-white pt-[90px] px-4 md:px-16 pb-20">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-8">
          <Title text1="MY" text2="ORDERS" />
          <p className="text-sm text-gray-400 mt-1">Track packages, view delivery status and review multi-vendor order history</p>
        </div>

        {error && (
          <div className="mb-6 p-4 rounded-xl bg-red-950/60 border border-red-800 text-red-200 text-sm">
            {error}
          </div>
        )}

        {loading ? (
          <div className="flex flex-col items-center justify-center py-20">
            <div className="w-10 h-10 border-4 border-teal-500 border-t-transparent rounded-full animate-spin"></div>
            <p className="text-gray-400 text-sm mt-3">Loading order history...</p>
          </div>
        ) : orders.length === 0 ? (
          <div className="bg-[#1c2e32]/60 border border-gray-800 rounded-2xl p-12 text-center">
            <FaBoxOpen className="w-16 h-16 text-gray-500 mx-auto mb-4" />
            <h3 className="text-xl font-bold text-gray-200">No Orders Placed Yet</h3>
            <p className="text-gray-400 text-sm mt-1 mb-6">Looks like you haven't placed any orders yet.</p>
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            {orders.map((order) => {
              const canCancel =
                order.orderStatus !== "cancelled" &&
                order.orderStatus !== "completed" &&
                !order.subOrders?.some(
                  (s) => s.fulfillmentStatus === "shipped" || s.fulfillmentStatus === "delivered"
                );

              return (
                <div
                  key={order._id}
                  className="bg-[#1c2e32]/80 border border-gray-800 rounded-2xl overflow-hidden shadow-xl"
                >
                  {/* Order Header */}
                  <div className="p-4 md:p-6 bg-[#162528] border-b border-gray-800/80 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono font-bold text-teal-300 text-base md:text-lg">
                          {order.orderNumber}
                        </span>
                        {getStatusBadge(order.orderStatus)}
                      </div>
                      <p className="text-xs text-gray-400 mt-1">
                        Placed on {new Date(order.createdAt).toLocaleDateString()} at{" "}
                        {new Date(order.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </p>
                    </div>

                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <p className="text-xs text-gray-400">Total Price</p>
                        <p className="font-bold text-teal-300 text-lg">₹ {order.totalPrice}</p>
                      </div>

                      {canCancel && (
                        <button
                          onClick={() => handleCancelOrder(order._id, order.orderNumber)}
                          disabled={actionLoading}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-950/60 text-rose-300 border border-rose-800/80 hover:bg-rose-900 transition-colors cursor-pointer"
                        >
                          Cancel Order
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Vendor Packages / Sub-Orders */}
                  <div className="p-4 md:p-6 flex flex-col gap-6">
                    {order.subOrders && order.subOrders.length > 0 ? (
                      order.subOrders.map((sub, idx) => (
                        <div
                          key={sub._id || idx}
                          className="bg-[#121f22] border border-gray-800/70 rounded-xl p-4"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-gray-800/60">
                            <div className="flex items-center gap-2 text-sm text-teal-300 font-semibold">
                              <FaStore className="w-4 h-4 text-teal-400" />
                              Package from: {sub.sellerStoreName || "Vendor"}
                              <span className="text-xs text-gray-500 font-mono">({sub.subOrderNumber})</span>
                            </div>
                            <div className="flex items-center gap-3">
                              {getStatusBadge(sub.fulfillmentStatus)}
                              {sub.courierName && (
                                <span className="text-xs text-gray-400">
                                  Courier: <strong className="text-gray-200">{sub.courierName}</strong>{" "}
                                  {sub.trackingNumber && <span>(Tracking: {sub.trackingNumber})</span>}
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Items in this vendor package */}
                          <div className="flex flex-col gap-3">
                            {sub.items?.map((item, i) => (
                              <div key={i} className="flex items-center gap-4">
                                <img
                                  src={item.image || "https://placehold.co/100"}
                                  alt={item.name}
                                  className="w-14 h-14 object-cover rounded-lg bg-gray-800 border border-gray-700"
                                />
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm font-semibold text-gray-200 truncate">{item.name}</p>
                                  <p className="text-xs text-gray-400">
                                    Size: {item.size || "Standard"} • Qty: {item.quantity} • ₹ {item.price} each
                                  </p>
                                </div>
                                <div className="text-right">
                                  <p className="font-semibold text-sm text-teal-300">₹ {item.subtotal}</p>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))
                    ) : (
                      <p className="text-xs text-gray-400">No sub-order details available.</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default Orders;
