import React, { useContext, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FaStar, FaCartShopping, FaSpinner, FaScaleBalanced } from "react-icons/fa6";
import { shopDataContext } from "../context/ShopContext";
import { compareContext } from "../context/CompareContext";

function Card({
  name,
  image,
  id,
  price,
  category,
  subCategory,
  stock,
  status,
  bestSeller,
  sizes,
  ratingAverage,
  numReviews,
}) {
  const { currency, addToCart, addingMap } = useContext(shopDataContext);
  const { isInCompare, toggleCompare } = useContext(compareContext);
  const navigate = useNavigate();
  const [imgFailed, setImgFailed] = useState(false);
  const compared = isInCompare(id);

  const showImage = Boolean(image) && !imgFailed;
  const isOutOfStock = status === "out_of_stock" || (typeof stock === "number" && stock <= 0);
  const hasMultipleSizes = Array.isArray(sizes) && sizes.length > 1;
  const singleSize = Array.isArray(sizes) && sizes.length === 1 ? sizes[0] : "Standard";
  const isAdding = Boolean(addingMap?.[id]);
  const reviewsCount = Number(numReviews || 0);
  const ratingValue = Number(ratingAverage || 0);

  const handleQuickAdd = async (e) => {
    e.stopPropagation();
    if (isOutOfStock || isAdding) return;
    if (hasMultipleSizes) {
      navigate(`/productDetail/${id}`);
      return;
    }
    await addToCart(id, singleSize, 1, {
      _id: id,
      name,
      price,
      stock,
      status: status || (isOutOfStock ? "out_of_stock" : "active"),
      sizes,
    });
  };

  return (
    <article
      onClick={() => navigate(`/productDetail/${id}`)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          navigate(`/productDetail/${id}`);
        }
      }}
      role="button"
      tabIndex={0}
      className="group w-full h-full bg-slate-950/65 hover:bg-slate-900/80 border border-slate-800/90 hover:border-teal-500/50 rounded-2xl overflow-hidden flex flex-col cursor-pointer transition-all duration-200 shadow-lg shadow-black/20 focus:outline-none focus:ring-2 focus:ring-teal-400/60"
    >
      <div className="relative w-full aspect-[4/5] bg-[#0a1618] overflow-hidden">
        {showImage ? (
          <img
            src={image}
            alt={name || "Product"}
            loading="lazy"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center text-slate-500 px-4 text-center">
            <span className="text-xs font-medium">No image available</span>
          </div>
        )}

        {(bestSeller || isOutOfStock) && (
          <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1.5">
            {isOutOfStock ? (
              <span className="px-2 py-0.5 rounded-md bg-rose-950/90 border border-rose-700/70 text-rose-200 text-[10px] font-semibold uppercase tracking-wide">
                Out of stock
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded-md bg-[#0b1f21]/90 border border-teal-500/50 text-teal-200 text-[10px] font-semibold uppercase tracking-wide">
                Best Seller
              </span>
            )}
          </div>
        )}

        <button
          type="button"
          aria-label={compared ? `Remove ${name} from compare` : `Compare ${name}`}
          title={compared ? "Remove from compare" : "Add to compare"}
          onClick={(e) => {
            e.stopPropagation();
            toggleCompare({ _id: id, name, price, image, category });
          }}
          className={`absolute top-2.5 right-2.5 w-8 h-8 rounded-lg flex items-center justify-center border backdrop-blur-sm transition-colors cursor-pointer ${
            compared
              ? "bg-teal-600 border-teal-400 text-white"
              : "bg-black/55 border-white/15 text-slate-200 hover:bg-teal-950 hover:border-teal-500/60 hover:text-teal-200"
          }`}
        >
          <FaScaleBalanced className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex flex-col flex-1 p-3.5 sm:p-4 gap-1.5">
        <div className="flex items-center justify-between gap-2 min-h-[16px]">
          {(category || subCategory) && (
            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400 truncate">
              {category}
              {category && subCategory ? " · " : ""}
              {subCategory}
            </p>
          )}
          {reviewsCount > 0 && (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-300 shrink-0">
              <FaStar className="w-2.5 h-2.5" />
              {ratingValue.toFixed(1)}
            </span>
          )}
        </div>

        <h3 className="text-[14px] md:text-[15px] font-semibold text-slate-100 leading-snug line-clamp-2 min-h-[2.6em] group-hover:text-white transition-colors">
          {name || "Untitled Product"}
        </h3>

        <div className="mt-auto pt-2.5 flex items-center justify-between gap-2">
          <div>
            <span className="text-[15px] md:text-[16px] font-bold text-teal-300 block leading-none">
              {currency} {Number(price || 0).toLocaleString("en-IN")}
            </span>
            {typeof stock === "number" && stock > 0 && stock <= 5 && (
              <span className="text-[10px] font-medium text-amber-300 mt-1 block">
                Only {stock} left
              </span>
            )}
          </div>

          {!isOutOfStock && (
            <button
              type="button"
              disabled={isAdding}
              aria-label={hasMultipleSizes ? `Select size for ${name}` : `Add ${name} to cart`}
              title={hasMultipleSizes ? "Select size" : "Quick add to cart"}
              onClick={handleQuickAdd}
              className="h-9 px-3 rounded-xl bg-teal-950/90 hover:bg-teal-600 border border-teal-700/60 hover:border-teal-500 text-teal-200 hover:text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 shrink-0"
            >
              {isAdding ? (
                <FaSpinner className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <>
                  <FaCartShopping className="w-3 h-3" />
                  <span className="hidden sm:inline">{hasMultipleSizes ? "Select" : "Add"}</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

export default Card;
