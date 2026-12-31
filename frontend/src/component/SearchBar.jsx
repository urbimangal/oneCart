import React, { useContext, useEffect, useRef, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { FaSearch, FaTimes } from "react-icons/fa";
import { FaWandMagicSparkles, FaSpinner } from "react-icons/fa6";
import { authDataContext } from "../context/AuthContext";
import { shopDataContext } from "../context/ShopContext";

function resolveProductImage(product) {
  return product?.image1 || product?.images?.[0]?.url || "";
}

function SearchBar({ onClose }) {
  const { serverUrl } = useContext(authDataContext);
  const { search, setSearch, currency, showToast } = useContext(shopDataContext);
  const navigate = useNavigate();

  const [inputValue, setInputValue] = useState(search || "");
  const [suggestions, setSuggestions] = useState([]);
  const [totalMatches, setTotalMatches] = useState(0);
  const [loading, setLoading] = useState(false);
  const [aiSearching, setAiSearching] = useState(false);
  const [error, setError] = useState("");
  const [isOpen, setIsOpen] = useState(false);

  const handleSmartAiSearch = async (queryText) => {
    const trimmed = String(queryText || inputValue).trim();
    if (trimmed.length < 2 || aiSearching) return;
    try {
      setAiSearching(true);
      const res = await axios.post(`${serverUrl}/api/ai/search`, { query: trimmed });
      if (res.data?.success && res.data?.filters) {
        const f = res.data.filters;
        const params = new URLSearchParams();
        if (f.keywords?.length > 0) params.set("search", f.keywords.join(" "));
        if (f.category) params.set("category", f.category);
        if (f.subCategory) params.set("subCategory", f.subCategory);
        if (f.minPrice !== null && f.minPrice !== undefined) params.set("minPrice", String(f.minPrice));
        if (f.maxPrice !== null && f.maxPrice !== undefined) params.set("maxPrice", String(f.maxPrice));
        if (f.sizes?.length > 0) params.set("sizes", f.sizes.join(","));
        if (f.inStock) params.set("inStock", "true");
        if (f.bestSeller) params.set("bestSeller", "true");
        if (f.minRating) params.set("minRating", String(f.minRating));
        if (f.sort && f.sort !== "relevance") params.set("sort", f.sort);
        setIsOpen(false);
        if (onClose) onClose();
        navigate(`/collections?${params.toString()}`);
      }
    } catch (err) {
      showToast({
        type: "error",
        title: "Smart AI Search unavailable",
        message: err.response?.data?.message || "Use regular keyword search while AI search is unavailable.",
      });
    } finally {
      setAiSearching(false);
    }
  };

  const containerRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    setInputValue(search || "");
  }, [search]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const trimmed = inputValue.trim();
    if (!trimmed) {
      setSuggestions([]);
      setTotalMatches(0);
      setError("");
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError("");

    const timer = setTimeout(async () => {
      try {
        const res = await axios.get(`${serverUrl}/api/products`, {
          params: { search: trimmed, limit: 6 },
          signal: controller.signal,
        });
        if (res.data?.success) {
          setSuggestions(res.data.products || []);
          setTotalMatches(Number(res.data.total || 0));
        } else {
          setSuggestions([]);
          setTotalMatches(0);
        }
      } catch (err) {
        if (axios.isCancel(err) || err.name === "CanceledError" || err.name === "AbortError") {
          return;
        }
        setError("Could not load search suggestions.");
        setSuggestions([]);
        setTotalMatches(0);
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [inputValue, serverUrl]);

  const submitSearch = (query) => {
    const trimmed = query.trim();
    setSearch(trimmed);
    setIsOpen(false);
    if (trimmed) {
      navigate(`/collections?search=${encodeURIComponent(trimmed)}`);
    } else {
      navigate("/collections");
    }
    if (onClose) onClose();
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    submitSearch(inputValue);
  };

  const handleClear = () => {
    setInputValue("");
    setSearch("");
    setSuggestions([]);
    setTotalMatches(0);
    setError("");
    inputRef.current?.focus();
  };

  const handleKeyDown = (e) => {
    if (e.key === "Escape") {
      setIsOpen(false);
      if (onClose) onClose();
    }
  };

  const trimmedQuery = inputValue.trim();
  const showDropdown = isOpen && trimmedQuery.length > 0;

  return (
    <div
      ref={containerRef}
      className="w-full bg-[#edf4f4] border-b border-[#c9dada] px-4 md:px-8 py-3 shadow-sm"
    >
      <div className="max-w-3xl mx-auto relative">
        <form onSubmit={handleSubmit} className="relative flex items-center">
          <FaSearch className="w-4 h-4 text-[#4b6465] absolute left-4 pointer-events-none" />
          <input
            ref={inputRef}
            type="text"
            value={inputValue}
            onFocus={() => setIsOpen(true)}
            onKeyDown={handleKeyDown}
            onChange={(e) => {
              setInputValue(e.target.value);
              setIsOpen(true);
            }}
            placeholder="Search by product name, category, subcategory, or description..."
            aria-label="Search products"
            className="w-full h-11 pl-11 pr-24 rounded-lg border border-[#b8cccc] bg-white text-[#111827] placeholder-[#6b7280] text-sm md:text-[15px] focus:outline-none focus:border-[#122528] focus:ring-2 focus:ring-[#122528]/15 transition-colors"
          />
          {inputValue && (
            <button
              type="button"
              onClick={handleClear}
              aria-label="Clear search"
              className="absolute right-16 p-1.5 text-[#6b7280] hover:text-[#111827] cursor-pointer"
            >
              <FaTimes className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="submit"
            className="absolute right-1.5 h-8 px-3.5 rounded-md bg-[#1e351e] hover:bg-[#162816] text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            Search
          </button>
        </form>

        {showDropdown && (
          <div className="absolute left-0 right-0 top-[calc(100%+6px)] bg-white border border-[#d2dfdf] rounded-xl shadow-lg overflow-hidden z-40">
            {loading ? (
              <div className="px-4 py-6 flex items-center justify-center gap-2.5 text-sm text-[#4b5563]">
                <div className="w-4 h-4 border-2 border-[#122528] border-t-transparent rounded-full animate-spin" />
                Searching products...
              </div>
            ) : error ? (
              <div className="px-4 py-4 text-sm text-[#991b1b] bg-[#fef2f2]">
                {error}
              </div>
            ) : suggestions.length === 0 ? (
              <div className="px-4 py-5 text-center">
                <p className="text-sm font-medium text-[#111827]">
                  No products found for "{trimmedQuery}"
                </p>
                <p className="text-xs text-[#6b7280] mt-1">
                  Try another keyword, category, or clear your search.
                </p>
              </div>
            ) : (
              <>
                <ul className="divide-y divide-[#eef3f3] max-h-[340px] overflow-y-auto">
                  {suggestions.map((item) => {
                    const imgSrc = resolveProductImage(item);
                    return (
                      <li key={item._id}>
                        <button
                          type="button"
                          onClick={() => {
                            setIsOpen(false);
                            if (onClose) onClose();
                            navigate(`/productDetail/${item._id}`);
                          }}
                          className="w-full px-4 py-2.5 flex items-center gap-3.5 text-left hover:bg-[#f2f7f7] transition-colors cursor-pointer"
                        >
                          <div className="w-11 h-12 rounded-md bg-[#e8efef] border border-[#dce6e6] overflow-hidden shrink-0 flex items-center justify-center">
                            {imgSrc ? (
                              <img
                                src={imgSrc}
                                alt={item.name}
                                className="w-full h-full object-cover"
                                onError={(e) => {
                                  e.currentTarget.style.display = "none";
                                }}
                              />
                            ) : (
                              <span className="text-[10px] text-[#6b7280]">No img</span>
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-[#111827] truncate">
                              {item.name}
                            </p>
                            <p className="text-xs text-[#5b6f70] truncate">
                              {item.category}
                              {item.subCategory ? ` · ${item.subCategory}` : ""}
                            </p>
                          </div>
                          <span className="text-sm font-semibold text-[#122528] shrink-0">
                            {currency} {item.price}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
                <button
                  type="button"
                  onClick={() => submitSearch(trimmedQuery)}
                  className="w-full px-4 py-2.5 bg-[#f4f8f8] hover:bg-[#e6efef] border-t border-[#e1eaea] text-xs font-semibold text-[#125256] text-center transition-colors cursor-pointer"
                >
                  View all {totalMatches} {totalMatches === 1 ? "result" : "results"} for "{trimmedQuery}"
                </button>
              </>
            )}
            {trimmedQuery.length >= 2 && (
              <button
                type="button"
                disabled={aiSearching}
                onClick={() => handleSmartAiSearch(trimmedQuery)}
                className="w-full px-4 py-2.5 bg-[#0e2226] hover:bg-[#133036] border-t border-[#1e4047] text-xs font-semibold text-teal-300 flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
              >
                {aiSearching ? (
                  <>
                    <FaSpinner className="w-3.5 h-3.5 animate-spin" />
                    Understanding your query with AI...
                  </>
                ) : (
                  <>
                    <FaWandMagicSparkles className="w-3.5 h-3.5" />
                    Smart AI Search for "{trimmedQuery}"
                  </>
                )}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default SearchBar;
