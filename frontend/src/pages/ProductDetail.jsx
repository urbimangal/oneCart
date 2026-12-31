import React, { useContext, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import {
  FaStar,
  FaStarHalfStroke,
  FaRegStar,
  FaShieldHalved,
  FaTruckFast,
  FaRotateLeft,
  FaStore,
  FaCheck,
  FaMinus,
  FaPlus,
  FaMagnifyingGlassPlus,
  FaXmark,
  FaCartShopping,
  FaSpinner,
  FaScaleBalanced,
} from "react-icons/fa6";
import { authDataContext } from "../context/AuthContext";
import { shopDataContext } from "../context/ShopContext";
import { compareContext, recordRecentlyViewed } from "../context/CompareContext";
import RelatedProduct from "../component/RelatedProduct";

const MAX_QTY = 50;

function renderStars(rating = 0) {
  const stars = [];
  for (let i = 1; i <= 5; i++) {
    if (rating >= i) {
      stars.push(<FaStar key={i} className="w-4 h-4 text-amber-400" />);
    } else if (rating >= i - 0.5) {
      stars.push(<FaStarHalfStroke key={i} className="w-4 h-4 text-amber-400" />);
    } else {
      stars.push(<FaRegStar key={i} className="w-4 h-4 text-slate-600" />);
    }
  }
  return stars;
}

function ProductDetail() {
  const { productId } = useParams();
  const navigate = useNavigate();
  const { serverUrl } = useContext(authDataContext);
  const { products, currency, addToCart, addingMap } = useContext(shopDataContext);
  const { isInCompare, toggleCompare } = useContext(compareContext);

  const [productData, setProductData] = useState(null);
  const [sellerStore, setSellerStore] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [imgFailedMap, setImgFailedMap] = useState({});
  const [zoomOpen, setZoomOpen] = useState(false);

  const [size, setSize] = useState("");
  const [sizeError, setSizeError] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [justAdded, setJustAdded] = useState(false);
  const [activeTab, setActiveTab] = useState("description");

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    const loadProduct = async () => {
      setLoading(true);
      setError("");
      setActiveImageIdx(0);
      setImgFailedMap({});
      setSize("");
      setSizeError("");
      setQuantity(1);
      setJustAdded(false);

      const fallbackProduct = products.find((item) => item._id === productId);
      if (fallbackProduct && active) {
        setProductData(fallbackProduct);
      }

      try {
        const res = await axios.get(`${serverUrl}/api/products/${productId}`, {
          signal: controller.signal,
        });
        if (!active) return;
        if (res.data?.success && res.data?.product) {
          setProductData(res.data.product);
          setSellerStore(res.data.sellerStore || null);
          recordRecentlyViewed(res.data.product._id);
        } else if (!fallbackProduct) {
          setError("Product not found.");
        }
      } catch (err) {
        if (axios.isCancel(err) || err.name === "CanceledError" || err.name === "AbortError") {
          return;
        }
        if (!active) return;
        if (!fallbackProduct) {
          setError(err.response?.data?.message || "Could not load this product. Please try again.");
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadProduct();
    window.scrollTo({ top: 0, behavior: "smooth" });
    return () => {
      active = false;
      controller.abort();
    };
  }, [productId, serverUrl, products]);

  const galleryImages = useMemo(() => {
    if (!productData) return [];
    const seen = new Set();
    const list = [];
    const candidates = [
      productData.image1,
      productData.image2,
      productData.image3,
      productData.image4,
      ...(Array.isArray(productData.images) ? productData.images.map((i) => i?.url) : []),
    ];
    for (const url of candidates) {
      if (url && typeof url === "string" && !seen.has(url)) {
        seen.add(url);
        list.push(url);
      }
    }
    return list;
  }, [productData]);

  const activeImage = galleryImages[activeImageIdx] || "";
  const hasSizes = Array.isArray(productData?.sizes) && productData.sizes.length > 0;
  const isOutOfStock =
    productData?.status !== "active" ||
    (typeof productData?.stock === "number" && productData.stock <= 0);
  const maxOrderQty =
    typeof productData?.stock === "number" && productData.stock > 0
      ? Math.min(productData.stock, MAX_QTY)
      : MAX_QTY;
  const isAdding = Boolean(addingMap?.[productData?._id]);

  const handleAddToCart = async () => {
    if (!productData || isOutOfStock || isAdding) return;
    if (hasSizes && !size) {
      setSizeError("Please select a size to continue.");
      await addToCart(productData._id, "", quantity, productData);
      return;
    }
    setSizeError("");
    const result = await addToCart(productData._id, size || "Standard", quantity, productData);
    if (result?.ok) {
      setJustAdded(true);
      setTimeout(() => setJustAdded(false), 2000);
    }
  };

  if (loading && !productData) {
    return (
      <div className="w-full min-h-screen bg-[#0d1c1f] pt-[96px] pb-24 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 animate-pulse">
          <div className="lg:col-span-6 space-y-4">
            <div className="w-full aspect-square rounded-2xl bg-[#142b2d] border border-[#1f3e40]" />
            <div className="grid grid-cols-4 gap-3">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="aspect-square rounded-xl bg-[#142b2d]" />
              ))}
            </div>
          </div>
          <div className="lg:col-span-6 space-y-4 pt-2">
            <div className="h-4 w-40 bg-[#183335] rounded" />
            <div className="h-9 w-3/4 bg-[#183335] rounded" />
            <div className="h-8 w-32 bg-[#183335] rounded" />
            <div className="h-24 w-full bg-[#142b2d] rounded-xl" />
            <div className="h-12 w-full bg-[#183335] rounded-xl" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !productData) {
    return (
      <div className="w-full min-h-screen bg-[#0d1c1f] pt-[120px] pb-24 px-4">
        <div className="max-w-md mx-auto bg-slate-950/70 border border-slate-800 rounded-2xl p-8 text-center">
          <h1 className="text-xl font-bold text-white">Product Unavailable</h1>
          <p className="text-sm text-slate-400 mt-2">{error || "We could not find the product you were looking for."}</p>
          <button
            type="button"
            onClick={() => navigate("/collections")}
            className="mt-6 px-6 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            Browse Collections
          </button>
        </div>
      </div>
    );
  }

  const ratingAvg = Number(productData.ratingAverage || 0);
  const numReviews = Number(productData.numReviews || 0);
  const storeName = sellerStore?.storeName || productData.seller?.name || "Verified OneCart Seller";

  return (
    <div className="w-full min-h-screen bg-gradient-to-b from-[#0b181b] via-[#0e1f22] to-[#110c14] text-slate-100 pt-[90px] pb-28 md:pb-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap items-center gap-2 text-xs text-slate-400">
          <Link to="/" className="hover:text-teal-300 transition-colors">Home</Link>
          <span>/</span>
          <Link to="/collections" className="hover:text-teal-300 transition-colors">Collections</Link>
          {productData.category && (
            <>
              <span>/</span>
              <Link
                to={`/collections?category=${encodeURIComponent(productData.category)}`}
                className="hover:text-teal-300 transition-colors"
              >
                {productData.category}
              </Link>
            </>
          )}
          <span>/</span>
          <span className="text-slate-200 truncate max-w-[220px] sm:max-w-xs">{productData.name}</span>
        </nav>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Interactive Gallery */}
          <div className="lg:col-span-6 space-y-4">
            <div className="relative group w-full aspect-[4/5] sm:aspect-square rounded-2xl bg-[#0a1719] border border-slate-800/90 overflow-hidden shadow-xl shadow-black/30">
              {activeImage && !imgFailedMap[activeImage] ? (
                <>
                  <img
                    src={activeImage}
                    alt={productData.name}
                    onError={() => setImgFailedMap((prev) => ({ ...prev, [activeImage]: true }))}
                    onClick={() => setZoomOpen(true)}
                    className="w-full h-full object-contain sm:object-cover cursor-zoom-in transition-transform duration-300 group-hover:scale-[1.04]"
                  />
                  <button
                    type="button"
                    onClick={() => setZoomOpen(true)}
                    aria-label="Zoom product image"
                    className="absolute bottom-3 right-3 p-2.5 rounded-xl bg-black/65 hover:bg-black/85 border border-white/15 text-white backdrop-blur-sm transition-colors cursor-pointer"
                  >
                    <FaMagnifyingGlassPlus className="w-4 h-4" />
                  </button>
                </>
              ) : (
                <div className="w-full h-full flex items-center justify-center text-slate-500 text-sm">
                  No product image available
                </div>
              )}

              {(productData.bestSeller || isOutOfStock) && (
                <div className="absolute top-3 left-3 flex flex-wrap gap-2">
                  {isOutOfStock ? (
                    <span className="px-2.5 py-1 rounded-lg bg-rose-950/90 border border-rose-700/70 text-rose-200 text-xs font-semibold">
                      Out of Stock
                    </span>
                  ) : (
                    <span className="px-2.5 py-1 rounded-lg bg-teal-950/90 border border-teal-500/60 text-teal-200 text-xs font-semibold">
                      Best Seller
                    </span>
                  )}
                </div>
              )}
            </div>

            {galleryImages.length > 1 && (
              <div className="grid grid-cols-4 sm:grid-cols-5 gap-3">
                {galleryImages.map((url, idx) => (
                  <button
                    key={url}
                    type="button"
                    onClick={() => setActiveImageIdx(idx)}
                    aria-label={`View image ${idx + 1}`}
                    className={`relative aspect-square rounded-xl overflow-hidden bg-[#0a1719] border-2 transition-all cursor-pointer ${
                      activeImageIdx === idx
                        ? "border-teal-400 ring-2 ring-teal-400/30"
                        : "border-slate-800 hover:border-slate-600 opacity-75 hover:opacity-100"
                    }`}
                  >
                    {!imgFailedMap[url] ? (
                      <img
                        src={url}
                        alt={`${productData.name} view ${idx + 1}`}
                        onError={() => setImgFailedMap((prev) => ({ ...prev, [url]: true }))}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-[10px] text-slate-500">N/A</span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Product Details */}
          <div className="lg:col-span-6 space-y-6">
            <div className="space-y-3 pb-5 border-b border-slate-800/80">
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium uppercase tracking-wider text-teal-300">
                <span>{productData.category}</span>
                {productData.subCategory && (
                  <>
                    <span className="text-slate-600">•</span>
                    <span className="text-slate-400">{productData.subCategory}</span>
                  </>
                )}
              </div>

              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-white leading-tight tracking-tight">
                {productData.name}
              </h1>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                {numReviews > 0 ? (
                  <div className="flex items-center gap-1.5">
                    <div className="flex items-center gap-0.5">{renderStars(ratingAvg)}</div>
                    <span className="text-sm font-semibold text-white">{ratingAvg.toFixed(1)}</span>
                    <span className="text-xs text-slate-400">
                      ({numReviews} {numReviews === 1 ? "review" : "reviews"})
                    </span>
                  </div>
                ) : (
                  <span className="text-xs text-slate-400">No customer reviews yet</span>
                )}

                <span className="text-slate-700">|</span>

                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border ${
                    isOutOfStock
                      ? "bg-rose-950/70 text-rose-300 border-rose-800/70"
                      : productData.stock <= 5
                      ? "bg-amber-950/70 text-amber-300 border-amber-700/70"
                      : "bg-emerald-950/70 text-emerald-300 border-emerald-800/70"
                  }`}
                >
                  {isOutOfStock
                    ? "Currently out of stock"
                    : productData.stock <= 5
                    ? `Only ${productData.stock} left in stock`
                    : `In stock (${productData.stock} available)`}
                </span>
              </div>

              <div className="pt-2 flex items-baseline gap-2">
                <span className="text-3xl font-bold text-teal-300">
                  {currency} {Number(productData.price || 0).toLocaleString("en-IN")}
                </span>
                <span className="text-xs text-slate-400">Inclusive of all taxes</span>
              </div>
            </div>

            <p className="text-sm sm:text-base text-slate-300 leading-relaxed whitespace-pre-line">
              {productData.description}
            </p>

            {/* Size selector */}
            {hasSizes && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                    Select Size
                  </span>
                  {size && (
                    <span className="text-xs text-teal-300 font-medium">Selected: {size}</span>
                  )}
                </div>
                <div className="flex flex-wrap gap-2.5">
                  {productData.sizes.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => {
                        setSize(item);
                        setSizeError("");
                      }}
                      className={`min-w-[52px] h-11 px-4 rounded-xl text-sm font-semibold border transition-all cursor-pointer ${
                        item === size
                          ? "bg-teal-600 border-teal-400 text-white shadow-md shadow-teal-900/40"
                          : "bg-slate-900/80 border-slate-700 text-slate-200 hover:border-teal-500/60 hover:text-white"
                      }`}
                    >
                      {item}
                    </button>
                  ))}
                </div>
                {sizeError && <p className="text-xs text-rose-400 font-medium">{sizeError}</p>}
              </div>
            )}

            {/* Quantity selector & CTA */}
            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              {!isOutOfStock && (
                <div className="inline-flex items-center justify-between sm:justify-start bg-slate-900/90 border border-slate-700 rounded-xl h-12 px-1 shrink-0">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    disabled={quantity <= 1}
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="w-10 h-10 rounded-lg flex items-center justify-center text-slate-300 hover:bg-slate-800 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <FaMinus className="w-3 h-3" />
                  </button>
                  <span className="w-10 text-center text-sm font-semibold text-white">{quantity}</span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    disabled={quantity >= maxOrderQty}
                    onClick={() => setQuantity((q) => Math.min(maxOrderQty, q + 1))}
                    className="w-10 h-10 rounded-lg flex items-center justify-center text-slate-300 hover:bg-slate-800 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <FaPlus className="w-3 h-3" />
                  </button>
                </div>
              )}

              <button
                type="button"
                disabled={isOutOfStock || isAdding}
                onClick={handleAddToCart}
                className={`flex-1 h-12 px-6 rounded-xl font-semibold text-sm inline-flex items-center justify-center gap-2.5 transition-all cursor-pointer disabled:cursor-not-allowed ${
                  isOutOfStock
                    ? "bg-slate-800 text-slate-400 border border-slate-700"
                    : justAdded
                    ? "bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-950/50"
                    : "bg-teal-600 hover:bg-teal-500 text-white shadow-lg shadow-teal-950/50 disabled:opacity-70"
                }`}
              >
                {isAdding ? (
                  <>
                    <FaSpinner className="w-4 h-4 animate-spin" />
                    Adding...
                  </>
                ) : justAdded ? (
                  <>
                    <FaCheck className="w-4 h-4" />
                    Added to Cart
                  </>
                ) : isOutOfStock ? (
                  "Out of Stock"
                ) : (
                  <>
                    <FaCartShopping className="w-4 h-4" />
                    Add to Cart
                  </>
                )}
              </button>

              {justAdded && (
                <button
                  type="button"
                  onClick={() => navigate("/cart")}
                  className="h-12 px-5 rounded-xl border border-teal-500/60 bg-teal-950/60 hover:bg-teal-900/70 text-teal-200 text-sm font-semibold transition-colors cursor-pointer"
                >
                  View Cart
                </button>
              )}

              <button
                type="button"
                aria-label={isInCompare(productData._id) ? "Remove from compare" : "Add to compare"}
                title={isInCompare(productData._id) ? "Remove from compare" : "Compare product"}
                onClick={() => toggleCompare(productData)}
                className={`h-12 px-4 rounded-xl border text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer shrink-0 ${
                  isInCompare(productData._id)
                    ? "bg-teal-950 border-teal-400 text-teal-200"
                    : "bg-slate-900/80 border-slate-700 text-slate-300 hover:border-teal-500/60 hover:text-white"
                }`}
              >
                <FaScaleBalanced className="w-4 h-4" />
                <span className="hidden sm:inline">{isInCompare(productData._id) ? "Compared" : "Compare"}</span>
              </button>
            </div>

            {/* Seller card */}
            <div className="bg-slate-950/60 border border-slate-800/80 rounded-2xl p-4 flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-teal-950 border border-teal-800/60 flex items-center justify-center text-teal-400 shrink-0 overflow-hidden">
                {sellerStore?.storeLogo ? (
                  <img src={sellerStore.storeLogo} alt={storeName} className="w-full h-full object-cover" />
                ) : (
                  <FaStore className="w-5 h-5" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">Sold By</p>
                <p className="text-sm font-semibold text-white truncate">{storeName}</p>
                {sellerStore?.storeDescription && (
                  <p className="text-xs text-slate-400 truncate mt-0.5">{sellerStore.storeDescription}</p>
                )}
              </div>
            </div>

            {/* Service guarantees */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="bg-slate-950/50 border border-slate-800/70 rounded-xl p-3.5 flex items-center gap-3">
                <FaTruckFast className="w-4 h-4 text-teal-400 shrink-0" />
                <span className="text-xs text-slate-300 leading-snug">Cash on Delivery available</span>
              </div>
              <div className="bg-slate-950/50 border border-slate-800/70 rounded-xl p-3.5 flex items-center gap-3">
                <FaRotateLeft className="w-4 h-4 text-teal-400 shrink-0" />
                <span className="text-xs text-slate-300 leading-snug">7-day return & exchange</span>
              </div>
              <div className="bg-slate-950/50 border border-slate-800/70 rounded-xl p-3.5 flex items-center gap-3">
                <FaShieldHalved className="w-4 h-4 text-teal-400 shrink-0" />
                <span className="text-xs text-slate-300 leading-snug">Razorpay secure payments</span>
              </div>
            </div>
          </div>
        </div>

        {/* Details Tabs */}
        <section className="mt-14 bg-slate-950/60 border border-slate-800/80 rounded-2xl p-5 sm:p-7">
          <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-4 mb-5">
            {[
              { id: "description", label: "Description" },
              { id: "specs", label: "Specifications" },
              { id: "reviews", label: `Reviews (${numReviews})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  activeTab === tab.id
                    ? "bg-teal-600 text-white"
                    : "bg-slate-900 text-slate-400 hover:text-white border border-slate-800"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeTab === "description" && (
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed whitespace-pre-line max-w-4xl">
              {productData.description}
            </p>
          )}

          {activeTab === "specs" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              {[
                { label: "Category", value: productData.category || "—" },
                { label: "Sub-Category", value: productData.subCategory || "—" },
                { label: "Available Sizes", value: hasSizes ? productData.sizes.join(", ") : "Standard" },
                { label: "Availability", value: isOutOfStock ? "Out of stock" : `In stock (${productData.stock} units)` },
                { label: "Seller", value: storeName },
                { label: "Best Seller", value: productData.bestSeller ? "Yes" : "No" },
              ].map((row) => (
                <div
                  key={row.label}
                  className="flex items-center justify-between gap-4 px-4 py-3 rounded-xl bg-slate-900/70 border border-slate-800/80"
                >
                  <span className="text-slate-400">{row.label}</span>
                  <span className="font-medium text-white text-right">{row.value}</span>
                </div>
              ))}
            </div>
          )}

          {activeTab === "reviews" && (
            <div className="text-sm text-slate-300">
              {numReviews > 0 ? (
                <div className="flex items-center gap-4">
                  <div className="text-4xl font-bold text-white">{ratingAvg.toFixed(1)}</div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-1">{renderStars(ratingAvg)}</div>
                    <p className="text-xs text-slate-400">
                      Based on {numReviews} verified {numReviews === 1 ? "review" : "reviews"}
                    </p>
                  </div>
                </div>
              ) : (
                <p className="text-slate-400 py-4">
                  No customer reviews have been submitted for this product yet.
                </p>
              )}
            </div>
          )}
        </section>

        <RelatedProduct
          category={productData.category}
          subCategory={productData.subCategory}
          currentProductId={productData._id}
        />
      </div>

      {/* Lightbox Zoom Modal */}
      {zoomOpen && activeImage && (
        <div
          className="fixed inset-0 z-[70] bg-black/90 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setZoomOpen(false)}
        >
          <button
            type="button"
            aria-label="Close zoomed image"
            onClick={() => setZoomOpen(false)}
            className="absolute top-5 right-5 p-3 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            <FaXmark className="w-5 h-5" />
          </button>
          <img
            src={activeImage}
            alt={productData.name}
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[88vh] rounded-xl object-contain shadow-2xl"
          />
        </div>
      )}
    </div>
  );
}

export default ProductDetail;
