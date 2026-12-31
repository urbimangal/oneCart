import React, { useContext, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import {
  FaScaleBalanced,
  FaWandMagicSparkles,
  FaStar,
  FaCartShopping,
  FaSpinner,
  FaXmark,
  FaCircleInfo,
} from "react-icons/fa6";
import Title from "../component/Title";
import { compareContext } from "../context/CompareContext";
import { authDataContext } from "../context/AuthContext";
import { shopDataContext } from "../context/ShopContext";

function Compare() {
  const { compareItems, removeCompare, clearCompare } = useContext(compareContext);
  const { serverUrl } = useContext(authDataContext);
  const { currency, addToCart, addingMap } = useContext(shopDataContext);
  const navigate = useNavigate();

  const [products, setProducts] = useState([]);
  const [aiAvailable, setAiAvailable] = useState(null);
  const [aiInsights, setAiInsights] = useState(null);
  const [aiError, setAiError] = useState("");
  const [loading, setLoading] = useState(false);
  const [focus, setFocus] = useState("");
  const [fetchError, setFetchError] = useState("");

  const fetchComparison = async (userFocus = "") => {
    if (compareItems.length < 2) {
      setProducts([]);
      setAiInsights(null);
      return;
    }
    try {
      setLoading(true);
      setFetchError("");
      setAiError("");
      const res = await axios.post(`${serverUrl}/api/ai/compare`, {
        productIds: compareItems.map((i) => i._id),
        focus: userFocus,
      });
      if (res.data?.success) {
        setProducts(res.data.products || []);
        setAiAvailable(Boolean(res.data.aiAvailable));
        setAiInsights(res.data.aiInsights || null);
        setAiError(res.data.aiError || "");
      }
    } catch (err) {
      setFetchError(err.response?.data?.message || "Could not load product comparison.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchComparison("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [compareItems.map((i) => i._id).join(",")]);

  const handleAskAi = (e) => {
    e.preventDefault();
    fetchComparison(focus);
  };

  if (compareItems.length < 2) {
    return (
      <div className="w-full min-h-screen bg-gradient-to-b from-[#0b181b] via-[#0e1f22] to-[#110c14] text-white pt-[110px] pb-24 px-4">
        <div className="max-w-lg mx-auto bg-slate-950/70 border border-slate-800 rounded-2xl p-8 text-center">
          <FaScaleBalanced className="w-10 h-10 text-teal-400 mx-auto mb-3" />
          <h1 className="text-xl font-bold text-white">Select 2 or 3 products to compare</h1>
          <p className="text-sm text-slate-400 mt-2">
            Use the compare icon on any product card in Collections or on the homepage to compare real specifications side by side.
          </p>
          <button
            type="button"
            onClick={() => navigate("/collections")}
            className="mt-6 px-6 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-sm font-semibold cursor-pointer"
          >
            Browse Collections
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full min-h-screen bg-gradient-to-b from-[#0b181b] via-[#0e1f22] to-[#110c14] text-slate-100 pt-[94px] pb-28 md:pb-16 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-800">
          <div>
            <Title text1="COMPARE" text2="PRODUCTS" />
            <p className="text-sm text-slate-400 mt-1">
              Side-by-side factual specifications from MongoDB with optional AI comparison insights.
            </p>
          </div>
          <button
            type="button"
            onClick={clearCompare}
            className="self-start sm:self-auto px-4 py-2 rounded-xl border border-slate-700 hover:bg-slate-800 text-xs font-semibold text-slate-300 cursor-pointer"
          >
            Clear All
          </button>
        </div>

        {fetchError && (
          <div className="p-4 rounded-xl bg-rose-950/50 border border-rose-700/70 text-rose-200 text-sm">
            {fetchError}
          </div>
        )}

        {/* AI Insights Panel */}
        <section className="rounded-2xl bg-[#0d2226] border border-teal-700/50 p-5 sm:p-6 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-teal-600/20 border border-teal-500/40 flex items-center justify-center text-teal-300">
                <FaWandMagicSparkles className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-white">AI Comparison Summary</h2>
                <p className="text-xs text-teal-300/80">
                  AI-generated explanation based strictly on the factual specs below.
                </p>
              </div>
            </div>

            <form onSubmit={handleAskAi} className="flex gap-2 w-full md:w-auto">
              <input
                type="text"
                value={focus}
                onChange={(e) => setFocus(e.target.value)}
                placeholder="Focus (e.g., daily college use)"
                maxLength={120}
                className="flex-1 md:w-60 h-9 px-3 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-teal-400"
              />
              <button
                type="submit"
                disabled={loading}
                className="h-9 px-4 rounded-xl bg-teal-600 hover:bg-teal-500 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer shrink-0"
              >
                {loading ? "Analyzing..." : "Ask AI"}
              </button>
            </form>
          </div>

          {loading ? (
            <div className="flex items-center gap-2 text-sm text-teal-300 py-2">
              <FaSpinner className="w-4 h-4 animate-spin" />
              Comparing real product specifications...
            </div>
          ) : aiInsights ? (
            <div className="space-y-4">
              <p className="text-sm text-slate-200 leading-relaxed">{aiInsights.summary}</p>
              {aiInsights.bestFor && (
                <div className="px-4 py-3 rounded-xl bg-slate-950/60 border border-slate-800 text-xs text-slate-300">
                  <strong className="text-teal-300">Best fit: </strong>
                  {aiInsights.bestFor}
                </div>
              )}
              {Array.isArray(aiInsights.highlights) && aiInsights.highlights.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {aiInsights.highlights.map((h) => {
                    const prod = products.find((p) => p._id === h.productId);
                    if (!prod) return null;
                    return (
                      <div
                        key={h.productId}
                        className={`rounded-xl p-3.5 border text-xs space-y-1.5 ${
                          aiInsights.bestValueProductId === h.productId
                            ? "bg-teal-950/40 border-teal-500/60"
                            : "bg-slate-950/60 border-slate-800"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-white truncate">{prod.name}</span>
                          {aiInsights.bestValueProductId === h.productId && (
                            <span className="px-1.5 py-0.5 rounded bg-teal-600 text-[10px] font-bold text-white shrink-0">
                              Best Value
                            </span>
                          )}
                        </div>
                        <p className="text-emerald-300">
                          <strong>Strengths:</strong> {h.strengths}
                        </p>
                        <p className="text-amber-300/90">
                          <strong>Consider:</strong> {h.considerations}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-start gap-2.5 text-xs text-slate-400 bg-slate-950/50 border border-slate-800 rounded-xl p-3.5">
              <FaCircleInfo className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
              <span>
                {aiError ||
                  (aiAvailable === false
                    ? "AI comparison insights require GEMINI_API_KEY in backend/.env. The factual product table below works without it."
                    : "Click 'Ask AI' above to generate an explanation for your selected products.")}
              </span>
            </div>
          )}
        </section>

        {/* Factual Comparison Table */}
        <section className="overflow-x-auto rounded-2xl bg-slate-950/70 border border-slate-800">
          <table className="w-full min-w-[640px] text-left text-sm border-collapse">
            <thead>
              <tr className="border-b border-slate-800">
                <th className="p-4 w-44 text-xs uppercase tracking-wider text-slate-400 font-semibold align-top">
                  Specification
                  <span className="block text-[10px] normal-case font-normal text-slate-500 mt-1">
                    Factual MongoDB data
                  </span>
                </th>
                {products.map((prod) => (
                  <th key={prod._id} className="p-4 align-top border-l border-slate-800/80">
                    <div className="relative space-y-2.5">
                      <button
                        type="button"
                        onClick={() => removeCompare(prod._id)}
                        aria-label={`Remove ${prod.name}`}
                        className="absolute top-0 right-0 p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
                      >
                        <FaXmark className="w-3.5 h-3.5" />
                      </button>
                      <div
                        onClick={() => navigate(`/productDetail/${prod._id}`)}
                        className="w-full h-44 rounded-xl bg-slate-900 overflow-hidden cursor-pointer"
                      >
                        {prod.image ? (
                          <img src={prod.image} alt={prod.name} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-xs text-slate-500">
                            No image
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate(`/productDetail/${prod._id}`)}
                        className="text-left text-sm font-bold text-white hover:text-teal-300 line-clamp-2 cursor-pointer"
                      >
                        {prod.name}
                      </button>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={prod.status !== "active" || prod.stock <= 0 || Boolean(addingMap?.[prod._id])}
                          onClick={() => {
                            if (prod.sizes?.length > 1) {
                              navigate(`/productDetail/${prod._id}`);
                            } else {
                              addToCart(prod._id, prod.sizes?.[0] || "Standard", 1, prod);
                            }
                          }}
                          className="flex-1 h-9 rounded-xl bg-teal-600 hover:bg-teal-500 disabled:opacity-45 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
                        >
                          <FaCartShopping className="w-3 h-3" />
                          {prod.stock <= 0 ? "Out of Stock" : prod.sizes?.length > 1 ? "Select Size" : "Add to Cart"}
                        </button>
                      </div>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              <tr>
                <td className="p-4 text-slate-400 font-medium">Price</td>
                {products.map((p) => (
                  <td key={p._id} className="p-4 border-l border-slate-800/80 text-teal-300 font-bold text-base">
                    {currency} {Number(p.price || 0).toLocaleString("en-IN")}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 text-slate-400 font-medium">Category</td>
                {products.map((p) => (
                  <td key={p._id} className="p-4 border-l border-slate-800/80 text-white">
                    {p.category || "—"}
                    {p.subCategory ? ` · ${p.subCategory}` : ""}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 text-slate-400 font-medium">Seller</td>
                {products.map((p) => (
                  <td key={p._id} className="p-4 border-l border-slate-800/80 text-slate-200">
                    {p.storeName}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 text-slate-400 font-medium">Sizes</td>
                {products.map((p) => (
                  <td key={p._id} className="p-4 border-l border-slate-800/80 text-slate-200">
                    {p.sizes?.length > 0 ? p.sizes.join(", ") : "Standard"}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 text-slate-400 font-medium">Stock</td>
                {products.map((p) => (
                  <td key={p._id} className="p-4 border-l border-slate-800/80">
                    {p.stock > 0 && p.status === "active" ? (
                      <span className="text-emerald-400 font-semibold">In stock ({p.stock})</span>
                    ) : (
                      <span className="text-rose-400 font-semibold">Out of stock</span>
                    )}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 text-slate-400 font-medium">Customer Rating</td>
                {products.map((p) => (
                  <td key={p._id} className="p-4 border-l border-slate-800/80 text-slate-200">
                    {p.numReviews > 0 ? (
                      <span className="inline-flex items-center gap-1.5">
                        <FaStar className="w-3.5 h-3.5 text-amber-400" />
                        <strong>{p.ratingAverage.toFixed(1)}</strong>
                        <span className="text-xs text-slate-400">({p.numReviews})</span>
                      </span>
                    ) : (
                      <span className="text-xs text-slate-500">No reviews yet</span>
                    )}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 text-slate-400 font-medium">Best Seller</td>
                {products.map((p) => (
                  <td key={p._id} className="p-4 border-l border-slate-800/80 text-slate-200">
                    {p.bestSeller ? "Yes" : "No"}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 text-slate-400 font-medium align-top">Description</td>
                {products.map((p) => (
                  <td key={p._id} className="p-4 border-l border-slate-800/80 text-xs text-slate-300 leading-relaxed align-top">
                    {p.description}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
}

export default Compare;
