import React, { useContext, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import {
  FaWandMagicSparkles,
  FaPaperPlane,
  FaXmark,
  FaRotateRight,
  FaCartShopping,
  FaSpinner,
  FaTrashCan,
} from "react-icons/fa6";
import { authDataContext } from "../context/AuthContext";
import { shopDataContext } from "../context/ShopContext";

const SUGGESTED_PROMPTS = [
  "Suggest casual shirts under ₹2000",
  "Show winter wear for women",
  "Best sellers under ₹1500",
  "In-stock men's top wear",
];

const INITIAL_MESSAGE = {
  id: "welcome",
  role: "assistant",
  text: "Hi! I'm your OneCart Shopping Assistant. Tell me what you're looking for (category, budget, size, or style) and I'll find real matching products from our catalog.",
  products: [],
};

function AiAssistant() {
  const { serverUrl } = useContext(authDataContext);
  const { currency, addToCart, addingMap } = useContext(shopDataContext);
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState([INITIAL_MESSAGE]);
  const [loading, setLoading] = useState(false);
  const [lastFailedQuery, setLastFailedQuery] = useState("");
  const [aiStatus, setAiStatus] = useState(null);

  const endRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    inputRef.current?.focus();
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  useEffect(() => {
    if (open && aiStatus === null) {
      axios
        .get(`${serverUrl}/api/ai/status`)
        .then((res) => setAiStatus(Boolean(res.data?.configured)))
        .catch(() => setAiStatus(false));
    }
  }, [open, aiStatus, serverUrl]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading, open]);

  const sendQuery = async (rawQuery) => {
    const query = String(rawQuery || input).trim();
    if (!query || loading) return;

    setInput("");
    setLastFailedQuery("");
    const userMsg = { id: `u-${Date.now()}`, role: "user", text: query, products: [] };
    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);

    try {
      const res = await axios.post(`${serverUrl}/api/ai/assistant`, { query });
      if (res.data?.success) {
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: "assistant",
            text: res.data.reply,
            products: Array.isArray(res.data.products) ? res.data.products : [],
            criteria: res.data.criteria || null,
          },
        ]);
      } else {
        throw new Error(res.data?.message || "Could not process your request.");
      }
    } catch (err) {
      const code = err.response?.data?.code;
      const errText =
        err.response?.data?.message ||
        "The AI assistant could not respond right now. Please try again or use normal search.";
      if (code === "AI_NOT_CONFIGURED") {
        setAiStatus(false);
      }
      setLastFailedQuery(code === "AI_NOT_CONFIGURED" ? "" : query);
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: "assistant",
          isError: true,
          text: errText,
          products: [],
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendQuery(input);
  };

  const handleReset = () => {
    setMessages([INITIAL_MESSAGE]);
    setLastFailedQuery("");
    setInput("");
  };

  const handleCardAdd = async (prod) => {
    const sizes = Array.isArray(prod.sizes) ? prod.sizes : [];
    if (sizes.length > 1) {
      setOpen(false);
      navigate(`/productDetail/${prod._id}`);
      return;
    }
    await addToCart(prod._id, sizes[0] || "Standard", 1, prod);
  };

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open AI Shopping Assistant"
          className="fixed bottom-[86px] md:bottom-6 right-4 md:right-6 z-30 h-12 px-4 rounded-full bg-teal-600 hover:bg-teal-500 text-white shadow-xl shadow-black/40 border border-teal-400/50 inline-flex items-center gap-2 text-sm font-semibold transition-all hover:scale-[1.03] cursor-pointer"
        >
          <FaWandMagicSparkles className="w-4 h-4" />
          <span className="hidden sm:inline">Ask AI</span>
        </button>
      )}

      {open && (
        <div
          role="dialog"
          aria-label="OneCart AI Shopping Assistant"
          className="fixed bottom-[82px] md:bottom-6 right-3 left-3 sm:left-auto sm:right-6 sm:w-[400px] max-h-[76vh] md:max-h-[600px] z-50 rounded-2xl bg-[#0b191c] border border-slate-700/90 shadow-2xl shadow-black/70 flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="px-4 py-3.5 bg-[#0e2226] border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-teal-600/20 border border-teal-500/40 flex items-center justify-center text-teal-300 shrink-0">
                <FaWandMagicSparkles className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-white leading-tight truncate">
                  OneCart AI Assistant
                </h2>
                <p className="text-[11px] text-teal-300/90 leading-tight">
                  {aiStatus === false ? "Setup required (GEMINI_API_KEY)" : "Real MongoDB product recommendations"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleReset}
                title="Clear conversation"
                aria-label="Clear conversation"
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <FaTrashCan className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close AI Shopping Assistant"
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <FaXmark className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === "user" ? "items-end" : "items-start"}`}
              >
                <div
                  className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                    msg.role === "user"
                      ? "bg-teal-600 text-white rounded-br-sm"
                      : msg.isError
                      ? "bg-rose-950/70 border border-rose-700/70 text-rose-200 rounded-bl-sm"
                      : "bg-slate-900 border border-slate-800 text-slate-200 rounded-bl-sm"
                  }`}
                >
                  {msg.text}
                </div>

                {Array.isArray(msg.products) && msg.products.length > 0 && (
                  <div className="w-full mt-2.5 space-y-2">
                    {msg.products.map((prod) => {
                      const img = prod.image1 || prod.images?.[0]?.url || "";
                      const isAdding = Boolean(addingMap?.[prod._id]);
                      const outOfStock = prod.status !== "active" || prod.stock <= 0;
                      const multiSize = Array.isArray(prod.sizes) && prod.sizes.length > 1;
                      return (
                        <div
                          key={prod._id}
                          className="rounded-xl bg-slate-950/80 border border-slate-800 p-2.5 flex items-center gap-3 hover:border-teal-500/40 transition-colors"
                        >
                          <div
                            onClick={() => {
                              setOpen(false);
                              navigate(`/productDetail/${prod._id}`);
                            }}
                            className="w-14 h-16 rounded-lg bg-slate-900 overflow-hidden shrink-0 cursor-pointer"
                          >
                            {img ? (
                              <img src={img} alt={prod.name} className="w-full h-full object-cover" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-[10px] text-slate-500">
                                N/A
                              </div>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-white truncate">{prod.name}</p>
                            <p className="text-[11px] text-slate-400 truncate">
                              {prod.category}
                              {prod.subCategory ? ` · ${prod.subCategory}` : ""}
                            </p>
                            <p className="text-xs font-bold text-teal-300 mt-0.5">
                              {currency} {Number(prod.price || 0).toLocaleString("en-IN")}
                            </p>
                          </div>
                          <div className="flex flex-col gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setOpen(false);
                                navigate(`/productDetail/${prod._id}`);
                              }}
                              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-medium text-slate-200 cursor-pointer"
                            >
                              View
                            </button>
                            {!outOfStock && (
                              <button
                                type="button"
                                disabled={isAdding}
                                onClick={() => handleCardAdd(prod)}
                                className="px-2.5 py-1 rounded-lg bg-teal-600 hover:bg-teal-500 text-[11px] font-semibold text-white inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60"
                              >
                                {isAdding ? (
                                  <FaSpinner className="w-3 h-3 animate-spin" />
                                ) : (
                                  <>
                                    <FaCartShopping className="w-2.5 h-2.5" />
                                    {multiSize ? "Size" : "Add"}
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="flex items-center gap-2 text-xs text-teal-300 bg-slate-900/80 border border-slate-800 rounded-xl px-3.5 py-2.5 w-fit">
                <FaSpinner className="w-3.5 h-3.5 animate-spin" />
                Searching OneCart catalog...
              </div>
            )}

            {lastFailedQuery && !loading && (
              <button
                type="button"
                onClick={() => sendQuery(lastFailedQuery)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-teal-300 font-medium cursor-pointer"
              >
                <FaRotateRight className="w-3 h-3" />
                Retry last query
              </button>
            )}

            {messages.length <= 1 && !loading && (
              <div className="space-y-1.5 pt-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Try asking
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {SUGGESTED_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => sendQuery(prompt)}
                      className="text-left text-xs px-3 py-1.5 rounded-full bg-slate-900 hover:bg-teal-950 border border-slate-700 hover:border-teal-500/60 text-slate-300 hover:text-teal-200 transition-colors cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div ref={endRef} />
          </div>

          {/* Input */}
          <form onSubmit={handleSubmit} className="p-3 bg-[#0e2226] border-t border-slate-800 flex items-center gap-2 shrink-0">
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask for shirts under ₹2000..."
              maxLength={300}
              className="flex-1 h-10 px-3.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-teal-400"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send message"
              className="w-10 h-10 rounded-xl bg-teal-600 hover:bg-teal-500 disabled:opacity-40 text-white flex items-center justify-center transition-colors cursor-pointer disabled:cursor-not-allowed shrink-0"
            >
              <FaPaperPlane className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}

export default AiAssistant;
