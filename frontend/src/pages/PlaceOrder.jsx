import React, { useContext, useState } from "react";
import Title from "../component/Title";
import CartTotal from "../component/CartTotal";
import { shopDataContext } from "../context/ShopContext";
import { authDataContext } from "../context/AuthContext";
import { userDataContext } from "../context/UserContext";
import { loadRazorpayScript } from "../utils/loadRazorpay";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { FaCreditCard, FaMoneyBillWave, FaShieldAlt } from "react-icons/fa";

function PlaceOrder() {
  const { serverUrl } = useContext(authDataContext);
  const { cartItem, setCartItem } = useContext(shopDataContext);
  const { userData } = useContext(userDataContext);
  const navigate = useNavigate();

  const [paymentMethod, setPaymentMethod] = useState("COD");
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const [formData, setFormData] = useState({
    fullName: "",
    phone: "",
    street: "",
    city: "",
    state: "",
    postalCode: "",
    country: "India",
  });

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const getOrderItems = () => {
    const items = [];
    for (const productId in cartItem) {
      for (const size in cartItem[productId]) {
        const qty = cartItem[productId][size];
        if (qty > 0) {
          items.push({
            productId,
            size,
            quantity: qty,
          });
        }
      }
    }
    return items;
  };

  const handleCheckout = async (e) => {
    e.preventDefault();
    setErrorMessage("");

    const items = getOrderItems();
    if (items.length === 0) {
      setErrorMessage("Your cart is empty. Please add items before checking out.");
      return;
    }

    try {
      setLoading(true);

      const checkoutPayload = {
        shippingAddress: formData,
        paymentMethod,
        items,
      };

      const res = await axios.post(`${serverUrl}/api/orders/checkout`, checkoutPayload, {
        withCredentials: true,
      });

      if (!res.data.success) {
        setErrorMessage(res.data.message || "Checkout failed.");
        setLoading(false);
        return;
      }

      const { order, razorpayOrder } = res.data;

      if (paymentMethod === "COD") {
        setCartItem({});
        navigate("/orders");
        return;
      }

      if (paymentMethod === "Razorpay") {
        const razorpayKey = razorpayOrder?.keyId || import.meta.env.VITE_RAZORPAY_KEY_ID;
        if (!razorpayOrder?.id || !razorpayKey) {
          setErrorMessage(
            "Order created, but online payment could not be initialized. Please check your Orders page or try again."
          );
          setCartItem({});
          setTimeout(() => navigate("/orders"), 2000);
          return;
        }

        const isScriptLoaded = await loadRazorpayScript();

        if (!isScriptLoaded || !window.Razorpay) {
          setErrorMessage(
            "Order created, but the Razorpay checkout script failed to load. Please disable any blockers or retry payment from your Orders page."
          );
          setCartItem({});
          setTimeout(() => navigate("/orders"), 2000);
          return;
        }

        const options = {
          key: razorpayKey,
          amount: razorpayOrder.amount,
          currency: razorpayOrder.currency || "INR",
          name: "OneCart Multi-Vendor Marketplace",
          description: `Order #${order.orderNumber}`,
          order_id: razorpayOrder.id,
          prefill: {
            name: formData.fullName,
            email: userData?.email || undefined,
            contact: formData.phone,
          },
          theme: {
            color: "#357a7e",
          },
          modal: {
            ondismiss: () => {
              setCartItem({});
              setErrorMessage(
                "Payment was cancelled before completion. Your order is saved as Pending — you can complete payment from your Orders page."
              );
            },
          },
          handler: async (response) => {
            try {
              const verifyRes = await axios.post(
                `${serverUrl}/api/payments/verify-signature`,
                {
                  orderId: order._id,
                  razorpayOrderId: response.razorpay_order_id,
                  razorpayPaymentId: response.razorpay_payment_id,
                  razorpaySignature: response.razorpay_signature,
                },
                { withCredentials: true }
              );

              if (verifyRes.data.success) {
                setCartItem({});
                navigate("/orders");
              } else {
                setCartItem({});
                alert("Payment verification issue: " + verifyRes.data.message);
                navigate("/orders");
              }
            } catch (vErr) {
              console.error("Verification failed:", vErr);
              setCartItem({});
              alert(
                vErr.response?.data?.message ||
                  "Payment verification could not be completed. Please check your Orders page."
              );
              navigate("/orders");
            }
          },
        };

        const rzpInstance = new window.Razorpay(options);
        rzpInstance.on("payment.failed", function (response) {
          setCartItem({});
          alert(`Payment Failed: ${response.error?.description || "Transaction declined."}`);
          navigate("/orders");
        });
        rzpInstance.open();
      }
    } catch (err) {
      console.error("Checkout error:", err);
      setErrorMessage(
        err.response?.data?.message || "Failed to complete checkout. Please review your details and try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full min-h-screen bg-gradient-to-l from-[#110c14] to-[#0e1e21] text-white pt-[90px] px-4 md:px-12 pb-28 md:pb-20">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-8">
          <Title text1="CHECKOUT &" text2="DELIVERY DETAILS" />
          <p className="text-sm text-gray-400 mt-1">Multi-vendor marketplace order splitting and secure payment</p>
        </div>

        {errorMessage && (
          <div className="mb-6 p-4 rounded-xl bg-red-950/70 border border-red-800 text-red-200 text-sm">
            {errorMessage}
          </div>
        )}

        <form onSubmit={handleCheckout} className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-7 bg-[#1c2e32]/80 border border-gray-800 rounded-2xl p-6 md:p-8 shadow-xl">
            <h2 className="text-lg font-bold text-teal-300 mb-6 flex items-center gap-2">
              <FaShieldAlt className="w-5 h-5 text-teal-400" />
              1. Delivery Shipping Address
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs text-gray-300 font-semibold mb-1">Full Name *</label>
                <input
                  type="text"
                  name="fullName"
                  required
                  placeholder="e.g. John Doe"
                  value={formData.fullName}
                  onChange={handleChange}
                  className="w-full bg-[#111c1e] border border-gray-700 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-teal-400"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs text-gray-300 font-semibold mb-1">Contact Phone Number *</label>
                <input
                  type="tel"
                  name="phone"
                  required
                  placeholder="e.g. +91 9876543210"
                  value={formData.phone}
                  onChange={handleChange}
                  className="w-full bg-[#111c1e] border border-gray-700 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-teal-400"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs text-gray-300 font-semibold mb-1">Street Address / Apartment *</label>
                <input
                  type="text"
                  name="street"
                  required
                  placeholder="e.g. Flat 402, Green Avenue, MG Road"
                  value={formData.street}
                  onChange={handleChange}
                  className="w-full bg-[#111c1e] border border-gray-700 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-teal-400"
                />
              </div>

              <div>
                <label className="block text-xs text-gray-300 font-semibold mb-1">City *</label>
                <input
                  type="text"
                  name="city"
                  required
                  placeholder="e.g. Mumbai"
                  value={formData.city}
                  onChange={handleChange}
                  className="w-full bg-[#111c1e] border border-gray-700 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-teal-400"
                />
              </div>

              <div>
                <label className="block text-xs text-gray-300 font-semibold mb-1">State / Province *</label>
                <input
                  type="text"
                  name="state"
                  required
                  placeholder="e.g. Maharashtra"
                  value={formData.state}
                  onChange={handleChange}
                  className="w-full bg-[#111c1e] border border-gray-700 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-teal-400"
                />
              </div>

              <div>
                <label className="block text-xs text-gray-300 font-semibold mb-1">PIN / Postal Code *</label>
                <input
                  type="text"
                  name="postalCode"
                  required
                  placeholder="e.g. 400001"
                  value={formData.postalCode}
                  onChange={handleChange}
                  className="w-full bg-[#111c1e] border border-gray-700 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-teal-400"
                />
              </div>

              <div>
                <label className="block text-xs text-gray-300 font-semibold mb-1">Country</label>
                <input
                  type="text"
                  name="country"
                  disabled
                  value={formData.country}
                  className="w-full bg-[#111c1e]/60 border border-gray-800 rounded-xl px-4 py-3 text-sm text-gray-400"
                />
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col gap-6">
            <div className="bg-[#1c2e32]/80 border border-gray-800 rounded-2xl p-6 md:p-8 shadow-xl">
              <h2 className="text-lg font-bold text-teal-300 mb-4 flex items-center gap-2">
                <FaCreditCard className="w-5 h-5 text-teal-400" />
                2. Select Payment Method
              </h2>

              <div className="flex flex-col gap-3">
                <label
                  onClick={() => setPaymentMethod("Razorpay")}
                  className={`flex items-center justify-between p-4 rounded-xl border cursor-pointer transition-all ${
                    paymentMethod === "Razorpay"
                      ? "border-teal-400 bg-teal-950/40 text-white"
                      : "border-gray-800 bg-[#111c1e] text-gray-300 hover:border-gray-700"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="radio"
                      name="paymentMethod"
                      value="Razorpay"
                      checked={paymentMethod === "Razorpay"}
                      onChange={() => setPaymentMethod("Razorpay")}
                      className="accent-teal-500"
                    />
                    <div>
                      <p className="font-semibold text-sm">Online Payment (Razorpay)</p>
                      <p className="text-xs text-gray-400">Cards, UPI, NetBanking & Wallets</p>
                    </div>
                  </div>
                  <FaCreditCard className="w-5 h-5 text-teal-400" />
                </label>

                <label
                  onClick={() => setPaymentMethod("COD")}
                  className={`flex items-center justify-between p-4 rounded-xl border cursor-pointer transition-all ${
                    paymentMethod === "COD"
                      ? "border-teal-400 bg-teal-950/40 text-white"
                      : "border-gray-800 bg-[#111c1e] text-gray-300 hover:border-gray-700"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="radio"
                      name="paymentMethod"
                      value="COD"
                      checked={paymentMethod === "COD"}
                      onChange={() => setPaymentMethod("COD")}
                      className="accent-teal-500"
                    />
                    <div>
                      <p className="font-semibold text-sm">Cash on Delivery (COD)</p>
                      <p className="text-xs text-gray-400">Pay cash upon parcel arrival</p>
                    </div>
                  </div>
                  <FaMoneyBillWave className="w-5 h-5 text-emerald-400" />
                </label>
              </div>
            </div>

            <div className="bg-[#1c2e32]/80 border border-gray-800 rounded-2xl p-6 md:p-8 shadow-xl">
              <CartTotal />

              <button
                type="submit"
                disabled={loading}
                className="w-full mt-6 py-4 rounded-xl font-bold text-white bg-gradient-to-r from-teal-600 to-teal-800 hover:from-teal-500 hover:to-teal-700 transition-all shadow-lg shadow-teal-900/40 disabled:opacity-50 cursor-pointer"
              >
                {loading ? "Processing Order..." : `PLACE ORDER (${paymentMethod})`}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

export default PlaceOrder;
