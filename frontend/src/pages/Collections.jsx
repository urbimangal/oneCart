import React, { useCallback, useContext, useEffect, useMemo, useState } from "react";
import axios from "axios";
import { useSearchParams } from "react-router-dom";
import {
  FaFilter,
  FaSearch,
  FaTimes,
  FaChevronLeft,
  FaChevronRight,
} from "react-icons/fa";
import Title from "../component/Title";
import Card from "../component/Card";
import { authDataContext } from "../context/AuthContext";
import { shopDataContext } from "../context/ShopContext";

const DEFAULT_CATEGORIES = ["Men", "Women", "Kids"];
const DEFAULT_SUBCATEGORIES = [
  { value: "TopWear", label: "Top Wear" },
  { value: "BottomWear", label: "Bottom Wear" },
  { value: "WinterWear", label: "Winter Wear" },
];

const SORT_OPTIONS = [
  { value: "relevance", label: "Relevance" },
  { value: "newest", label: "Newest Arrivals" },
  { value: "price_asc", label: "Price: Low to High" },
  { value: "price_desc", label: "Price: High to Low" },
  { value: "bestseller", label: "Best Sellers" },
  { value: "rating", label: "Top Rated" },
];

const PAGE_LIMIT = 24;

function parseListParam(value) {
  if (!value) return [];
  return value
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);
}

function Collections() {
  const { serverUrl } = useContext(authDataContext);
  const { setSearch, products: catalogProducts } = useContext(shopDataContext);
  const [searchParams, setSearchParams] = useSearchParams();

  const [products, setProducts] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  // Derive real filter facets from loaded catalog products (zero fake data)
  const facets = useMemo(() => {
    const catSet = new Set(DEFAULT_CATEGORIES);
    const subMap = new Map(DEFAULT_SUBCATEGORIES.map((s) => [s.value, s.label]));
    const sizeSet = new Set();
    let maxCatalogPrice = 0;

    if (Array.isArray(catalogProducts)) {
      for (const item of catalogProducts) {
        if (item?.category) catSet.add(item.category.trim());
        if (item?.subCategory) {
          const val = item.subCategory.trim();
          if (!subMap.has(val)) subMap.set(val, val.replace(/([a-z])([A-Z])/g, "$1 $2"));
        }
        if (Array.isArray(item?.sizes)) {
          item.sizes.forEach((sz) => {
            if (sz && String(sz).trim()) sizeSet.add(String(sz).trim());
          });
        }
        if (typeof item?.price === "number" && item.price > maxCatalogPrice) {
          maxCatalogPrice = item.price;
        }
      }
    }

    return {
      categories: Array.from(catSet).map((v) => ({ value: v, label: v })),
      subCategories: Array.from(subMap.entries()).map(([value, label]) => ({ value, label })),
      sizes: Array.from(sizeSet),
      sliderMax: Math.max(5000, Math.ceil(maxCatalogPrice / 500) * 500),
    };
  }, [catalogProducts]);

  const searchQuery = searchParams.get("search") || "";
  const selectedCategories = useMemo(
    () => parseListParam(searchParams.get("category")),
    [searchParams]
  );
  const selectedSubCategories = useMemo(
    () => parseListParam(searchParams.get("subCategory")),
    [searchParams]
  );
  const selectedSizes = useMemo(
    () => parseListParam(searchParams.get("sizes")),
    [searchParams]
  );
  const minPriceParam = searchParams.get("minPrice") || "";
  const maxPriceParam = searchParams.get("maxPrice") || "";
  const inStockOnly = searchParams.get("inStock") === "true";
  const bestSellerOnly = searchParams.get("bestSeller") === "true";
  const sortType = searchParams.get("sort") || "relevance";
  const currentPage = Math.max(1, parseInt(searchParams.get("page"), 10) || 1);

  const [minPriceDraft, setMinPriceDraft] = useState(minPriceParam);
  const [maxPriceDraft, setMaxPriceDraft] = useState(maxPriceParam);
  const [priceError, setPriceError] = useState("");

  useEffect(() => {
    setMinPriceDraft(minPriceParam);
    setMaxPriceDraft(maxPriceParam);
  }, [minPriceParam, maxPriceParam]);

  useEffect(() => {
    setSearch(searchQuery);
  }, [searchQuery, setSearch]);

  const updateParams = useCallback(
    (updates, resetPage = true) => {
      const next = new URLSearchParams(searchParams);
      for (const [key, val] of Object.entries(updates)) {
        if (val === undefined || val === null || val === "" || (Array.isArray(val) && val.length === 0)) {
          next.delete(key);
        } else if (Array.isArray(val)) {
          next.set(key, val.join(","));
        } else {
          next.set(key, String(val));
        }
      }
      if (resetPage) next.delete("page");
      setSearchParams(next, { replace: false });
    },
    [searchParams, setSearchParams]
  );

  const fetchCollections = useCallback(
    async (signal) => {
      setLoading(true);
      setError("");

      const params = { page: currentPage, limit: PAGE_LIMIT };
      if (searchQuery.trim()) params.search = searchQuery.trim();
      if (selectedCategories.length > 0) params.category = selectedCategories.join(",");
      if (selectedSubCategories.length > 0) params.subCategory = selectedSubCategories.join(",");
      if (selectedSizes.length > 0) params.sizes = selectedSizes.join(",");
      if (minPriceParam !== "") params.minPrice = minPriceParam;
      if (maxPriceParam !== "") params.maxPrice = maxPriceParam;
      if (inStockOnly) params.inStock = "true";
      if (bestSellerOnly) params.bestSeller = "true";
      if (sortType && sortType !== "relevance") params.sort = sortType;

      try {
        const res = await axios.get(`${serverUrl}/api/products`, { params, signal });
        if (res.data?.success) {
          setProducts(res.data.products || []);
          setTotal(Number(res.data.total || 0));
          setTotalPages(Number(res.data.totalPages || 1));
        } else if (Array.isArray(res.data)) {
          setProducts(res.data);
          setTotal(res.data.length);
          setTotalPages(1);
        } else {
          setProducts([]);
          setTotal(0);
          setTotalPages(1);
        }
      } catch (err) {
        if (axios.isCancel(err) || err.name === "CanceledError" || err.name === "AbortError") {
          return;
        }
        setError(err.response?.data?.message || "Could not load products. Please try again.");
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [
      serverUrl,
      currentPage,
      searchQuery,
      selectedCategories,
      selectedSubCategories,
      selectedSizes,
      minPriceParam,
      maxPriceParam,
      inStockOnly,
      bestSellerOnly,
      sortType,
    ]
  );

  useEffect(() => {
    const controller = new AbortController();
    fetchCollections(controller.signal);
    return () => controller.abort();
  }, [fetchCollections]);

  const toggleListFilter = (key, currentList, value) => {
    const next = currentList.includes(value)
      ? currentList.filter((item) => item !== value)
      : [...currentList, value];
    updateParams({ [key]: next });
  };

  const applyPriceFilter = (e) => {
    e.preventDefault();
    setPriceError("");
    const min = minPriceDraft.trim();
    const max = maxPriceDraft.trim();

    if (min !== "" && (isNaN(Number(min)) || Number(min) < 0)) {
      setPriceError("Min price must be a non-negative number.");
      return;
    }
    if (max !== "" && (isNaN(Number(max)) || Number(max) < 0)) {
      setPriceError("Max price must be a non-negative number.");
      return;
    }
    if (min !== "" && max !== "" && Number(min) > Number(max)) {
      setPriceError("Min price cannot be greater than max price.");
      return;
    }
    updateParams({ minPrice: min, maxPrice: max });
  };

  const clearPriceFilter = () => {
    setMinPriceDraft("");
    setMaxPriceDraft("");
    setPriceError("");
    updateParams({ minPrice: "", maxPrice: "" });
  };

  const clearSearch = () => {
    setSearch("");
    updateParams({ search: "" });
  };

  const clearAllFilters = () => {
    setSearch("");
    setMinPriceDraft("");
    setMaxPriceDraft("");
    setPriceError("");
    setSearchParams({}, { replace: false });
    setMobileFilterOpen(false);
  };

  const activeFilterChips = [];
  if (searchQuery.trim()) {
    activeFilterChips.push({
      key: `search-${searchQuery}`,
      label: `Search: "${searchQuery.trim()}"`,
      onRemove: clearSearch,
    });
  }
  selectedCategories.forEach((cat) => {
    activeFilterChips.push({
      key: `cat-${cat}`,
      label: cat,
      onRemove: () => toggleListFilter("category", selectedCategories, cat),
    });
  });
  selectedSubCategories.forEach((sub) => {
    const meta = facets.subCategories.find((o) => o.value === sub);
    activeFilterChips.push({
      key: `sub-${sub}`,
      label: meta ? meta.label : sub,
      onRemove: () => toggleListFilter("subCategory", selectedSubCategories, sub),
    });
  });
  selectedSizes.forEach((sz) => {
    activeFilterChips.push({
      key: `size-${sz}`,
      label: `Size: ${sz}`,
      onRemove: () => toggleListFilter("sizes", selectedSizes, sz),
    });
  });
  if (minPriceParam !== "" || maxPriceParam !== "") {
    const priceLabel =
      minPriceParam && maxPriceParam
        ? `₹${minPriceParam} – ₹${maxPriceParam}`
        : minPriceParam
        ? `From ₹${minPriceParam}`
        : `Up to ₹${maxPriceParam}`;
    activeFilterChips.push({
      key: "price",
      label: priceLabel,
      onRemove: clearPriceFilter,
    });
  }
  if (inStockOnly) {
    activeFilterChips.push({
      key: "inStock",
      label: "In stock only",
      onRemove: () => updateParams({ inStock: "" }),
    });
  }
  if (bestSellerOnly) {
    activeFilterChips.push({
      key: "bestSeller",
      label: "Best Sellers",
      onRemove: () => updateParams({ bestSeller: "" }),
    });
  }

  const filterCount = activeFilterChips.length;
  const sliderValue = maxPriceDraft !== "" ? Math.min(Number(maxPriceDraft) || facets.sliderMax, facets.sliderMax) : facets.sliderMax;

  const renderFilterControls = () => (
    <div className="space-y-6">
      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-teal-400 mb-3">
          Categories
        </h3>
        <div className="space-y-2.5">
          {facets.categories.map((opt) => (
            <label
              key={opt.value}
              className="flex items-center gap-2.5 text-sm text-slate-200 cursor-pointer select-none hover:text-white"
            >
              <input
                type="checkbox"
                checked={selectedCategories.includes(opt.value)}
                onChange={() => toggleListFilter("category", selectedCategories, opt.value)}
                className="w-4 h-4 rounded accent-teal-500 cursor-pointer"
              />
              {opt.label}
            </label>
          ))}
        </div>
      </div>

      <div className="border-t border-slate-800/80 pt-5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-teal-400 mb-3">
          Sub-Categories
        </h3>
        <div className="space-y-2.5">
          {facets.subCategories.map((opt) => (
            <label
              key={opt.value}
              className="flex items-center gap-2.5 text-sm text-slate-200 cursor-pointer select-none hover:text-white"
            >
              <input
                type="checkbox"
                checked={selectedSubCategories.includes(opt.value)}
                onChange={() => toggleListFilter("subCategory", selectedSubCategories, opt.value)}
                className="w-4 h-4 rounded accent-teal-500 cursor-pointer"
              />
              {opt.label}
            </label>
          ))}
        </div>
      </div>

      {facets.sizes.length > 0 && (
        <div className="border-t border-slate-800/80 pt-5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-teal-400 mb-3">
            Size
          </h3>
          <div className="flex flex-wrap gap-2">
            {facets.sizes.map((sz) => {
              const active = selectedSizes.includes(sz);
              return (
                <button
                  key={sz}
                  type="button"
                  onClick={() => toggleListFilter("sizes", selectedSizes, sz)}
                  className={`min-w-[40px] h-8 px-2.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                    active
                      ? "bg-teal-600 border-teal-400 text-white"
                      : "bg-slate-900 border-slate-700 text-slate-300 hover:border-teal-500/60"
                  }`}
                >
                  {sz}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="border-t border-slate-800/80 pt-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-teal-400">
            Price Range (₹)
          </h3>
          <span className="text-[11px] text-slate-400">
            Up to ₹{sliderValue.toLocaleString("en-IN")}
          </span>
        </div>
        <form onSubmit={applyPriceFilter} className="space-y-3">
          <input
            type="range"
            min="0"
            max={facets.sliderMax}
            step="100"
            value={sliderValue}
            aria-label="Maximum price slider"
            onChange={(e) => setMaxPriceDraft(e.target.value)}
            className="w-full oc-slider cursor-pointer"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min="0"
              placeholder="Min"
              aria-label="Minimum price"
              value={minPriceDraft}
              onChange={(e) => setMinPriceDraft(e.target.value)}
              className="w-full h-9 px-2.5 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-teal-400"
            />
            <input
              type="number"
              min="0"
              placeholder="Max"
              aria-label="Maximum price"
              value={maxPriceDraft}
              onChange={(e) => setMaxPriceDraft(e.target.value)}
              className="w-full h-9 px-2.5 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-teal-400"
            />
          </div>
          {priceError && <p className="text-xs text-rose-400">{priceError}</p>}
          <div className="flex gap-2">
            <button
              type="submit"
              className="flex-1 h-9 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              Apply
            </button>
            {(minPriceParam !== "" || maxPriceParam !== "") && (
              <button
                type="button"
                onClick={clearPriceFilter}
                className="px-3 h-9 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-300 text-xs font-medium cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
        </form>
      </div>

      <div className="border-t border-slate-800/80 pt-5 space-y-2.5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-teal-400 mb-2">
          Availability & Picks
        </h3>
        <label className="flex items-center gap-2.5 text-sm text-slate-200 cursor-pointer select-none hover:text-white">
          <input
            type="checkbox"
            checked={inStockOnly}
            onChange={(e) => updateParams({ inStock: e.target.checked ? "true" : "" })}
            className="w-4 h-4 rounded accent-teal-500 cursor-pointer"
          />
          In stock only
        </label>
        <label className="flex items-center gap-2.5 text-sm text-slate-200 cursor-pointer select-none hover:text-white">
          <input
            type="checkbox"
            checked={bestSellerOnly}
            onChange={(e) => updateParams({ bestSeller: e.target.checked ? "true" : "" })}
            className="w-4 h-4 rounded accent-teal-500 cursor-pointer"
          />
          Best sellers only
        </label>
      </div>

      {filterCount > 0 && (
        <div className="border-t border-slate-800/80 pt-4">
          <button
            type="button"
            onClick={clearAllFilters}
            className="w-full h-9 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
          >
            Clear All Filters ({filterCount})
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="w-full min-h-screen bg-gradient-to-b from-[#0b181b] via-[#0e1f22] to-[#110c14] text-white pt-[92px] pb-28 md:pb-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 pb-6 border-b border-slate-800/80">
          <div>
            <Title text1="ALL" text2="COLLECTIONS" />
            <p className="text-sm text-slate-400 mt-1">
              {loading
                ? "Loading products..."
                : error
                ? "Unable to load products"
                : `Showing ${products.length} of ${total} ${total === 1 ? "product" : "products"}`}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileFilterOpen(true)}
              className="lg:hidden inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-slate-900 border border-slate-700 text-sm font-medium text-white cursor-pointer"
            >
              <FaFilter className="w-3.5 h-3.5 text-teal-400" />
              Filters
              {filterCount > 0 && (
                <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-teal-600 text-[11px] font-semibold flex items-center justify-center">
                  {filterCount}
                </span>
              )}
            </button>

            <div className="flex items-center gap-2">
              <label htmlFor="sort-select" className="hidden sm:inline text-xs font-medium text-slate-400">
                Sort by
              </label>
              <select
                id="sort-select"
                value={sortType}
                onChange={(e) => updateParams({ sort: e.target.value === "relevance" ? "" : e.target.value })}
                className="h-10 px-3 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-teal-400 cursor-pointer"
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value} className="bg-slate-900 text-white">
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {searchQuery.trim() && (
          <div className="mt-5 px-4 py-3 rounded-xl bg-slate-950/70 border border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-sm text-slate-200">
              <FaSearch className="w-3.5 h-3.5 text-teal-400 shrink-0" />
              <span>
                Showing results for{" "}
                <strong className="text-white">"{searchQuery.trim()}"</strong>
                {!loading && !error && (
                  <span className="text-slate-400"> ({total} found)</span>
                )}
              </span>
            </div>
            <button
              type="button"
              onClick={clearSearch}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-300 hover:text-white cursor-pointer"
            >
              <FaTimes className="w-3 h-3" />
              Clear search
            </button>
          </div>
        )}

        {activeFilterChips.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {activeFilterChips.map((chip) => (
              <span
                key={chip.key}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-950/90 border border-teal-700/60 text-xs font-medium text-teal-200"
              >
                {chip.label}
                <button
                  type="button"
                  onClick={chip.onRemove}
                  aria-label={`Remove ${chip.label} filter`}
                  className="text-teal-300 hover:text-white cursor-pointer"
                >
                  <FaTimes className="w-2.5 h-2.5" />
                </button>
              </span>
            ))}
            <button
              type="button"
              onClick={clearAllFilters}
              className="text-xs font-semibold text-teal-300 hover:underline px-1 cursor-pointer"
            >
              Clear all
            </button>
          </div>
        )}

        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <aside className="hidden lg:block lg:col-span-3 bg-slate-950/65 border border-slate-800/80 rounded-2xl p-5 sticky top-[90px]">
            <div className="flex items-center justify-between mb-5 pb-3 border-b border-slate-800">
              <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                <FaFilter className="w-3.5 h-3.5 text-teal-400" />
                Filters
              </h2>
              {filterCount > 0 && (
                <span className="text-xs font-medium text-teal-300">{filterCount} active</span>
              )}
            </div>
            {renderFilterControls()}
          </aside>

          <section className="lg:col-span-9 min-h-[55vh]">
            {loading ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 md:gap-5">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="bg-slate-950/70 border border-slate-800 rounded-2xl overflow-hidden animate-pulse"
                  >
                    <div className="w-full aspect-[4/5] bg-slate-900" />
                    <div className="p-4 space-y-2.5">
                      <div className="h-3 w-1/3 bg-slate-800 rounded" />
                      <div className="h-4 w-5/6 bg-slate-800 rounded" />
                      <div className="h-4 w-1/2 bg-slate-800 rounded" />
                    </div>
                  </div>
                ))}
              </div>
            ) : error ? (
              <div className="bg-rose-950/20 border border-rose-800/70 rounded-2xl p-10 text-center">
                <h3 className="text-lg font-semibold text-white">Failed to load products</h3>
                <p className="text-sm text-rose-200/90 mt-1.5">{error}</p>
                <button
                  type="button"
                  onClick={() => fetchCollections()}
                  className="mt-5 px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-sm font-semibold cursor-pointer"
                >
                  Retry
                </button>
              </div>
            ) : products.length === 0 ? (
              <div className="bg-slate-950/60 border border-slate-800 rounded-2xl p-10 text-center">
                <h3 className="text-lg font-semibold text-white">No matching products found</h3>
                <p className="text-sm text-slate-400 mt-1.5 max-w-md mx-auto">
                  {filterCount > 0
                    ? "Try removing a filter or using a broader search term to see more products."
                    : "No active products are currently available in the catalog."}
                </p>
                {filterCount > 0 && (
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="mt-5 px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-sm font-semibold cursor-pointer"
                  >
                    Clear All Filters
                  </button>
                )}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 md:gap-5">
                  {products.map((item) => (
                    <Card
                      key={item._id}
                      id={item._id}
                      name={item.name}
                      price={item.price}
                      image={item.image1 || item.images?.[0]?.url || ""}
                      category={item.category}
                      subCategory={item.subCategory}
                      stock={item.stock}
                      status={item.status}
                      bestSeller={item.bestSeller}
                      sizes={item.sizes}
                      ratingAverage={item.ratingAverage}
                      numReviews={item.numReviews}
                    />
                  ))}
                </div>

                {totalPages > 1 && (
                  <div className="mt-10 flex items-center justify-center gap-3">
                    <button
                      type="button"
                      disabled={currentPage <= 1}
                      onClick={() => updateParams({ page: currentPage - 1 }, false)}
                      className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <FaChevronLeft className="w-3 h-3" />
                      Prev
                    </button>
                    <span className="text-sm text-slate-300 px-2">
                      Page {currentPage} of {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={currentPage >= totalPages}
                      onClick={() => updateParams({ page: currentPage + 1 }, false)}
                      className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                    >
                      Next
                      <FaChevronRight className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      </div>

      {/* Mobile slide-over filter drawer (independent scrolling only inside drawer) */}
      {mobileFilterOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={() => setMobileFilterOpen(false)}
          />
          <div className="relative ml-auto w-full max-w-[320px] h-full bg-[#0b191c] border-l border-slate-800 p-5 overflow-y-auto z-10 flex flex-col">
            <div className="flex items-center justify-between pb-4 mb-5 border-b border-slate-800">
              <h2 className="text-base font-semibold text-white">Filters</h2>
              <button
                type="button"
                aria-label="Close filters"
                onClick={() => setMobileFilterOpen(false)}
                className="p-1.5 rounded-md text-slate-400 hover:text-white cursor-pointer"
              >
                <FaTimes className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1">{renderFilterControls()}</div>
            <button
              type="button"
              onClick={() => setMobileFilterOpen(false)}
              className="mt-6 w-full h-11 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-sm font-semibold cursor-pointer"
            >
              Show {total} {total === 1 ? "Product" : "Products"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default Collections;
