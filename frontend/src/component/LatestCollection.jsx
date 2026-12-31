import React, { useContext, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import Title from "./Title";
import { shopDataContext } from "../context/ShopContext";
import Card from "./Card";

function LatestCollection() {
  const { products, productsLoading, productsError, getProducts } = useContext(shopDataContext);
  const navigate = useNavigate();

  const latestProducts = useMemo(() => {
    if (!Array.isArray(products)) return [];
    const seen = new Set();
    return products
      .filter((item) => {
        if (!item?._id || seen.has(item._id)) return false;
        seen.add(item._id);
        return true;
      })
      .slice(0, 8);
  }, [products]);

  const categoryHighlights = useMemo(() => {
    if (!Array.isArray(products) || products.length === 0) return [];
    const map = new Map();
    for (const item of products) {
      if (!item?.category) continue;
      const key = item.category.trim();
      if (!map.has(key)) {
        map.set(key, { name: key, count: 0, image: item.image1 || item.images?.[0]?.url || "" });
      }
      const entry = map.get(key);
      entry.count += 1;
      if (!entry.image && (item.image1 || item.images?.[0]?.url)) {
        entry.image = item.image1 || item.images?.[0]?.url;
      }
    }
    return Array.from(map.values()).slice(0, 4);
  }, [products]);

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16">
      {categoryHighlights.length > 0 && (
        <div className="mb-14">
          <div className="flex items-end justify-between gap-4 mb-6">
            <div>
              <Title text1="SHOP BY" text2="CATEGORY" />
              <p className="text-sm text-slate-400 mt-1">Explore live categories from our catalog.</p>
            </div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {categoryHighlights.map((cat) => (
              <button
                key={cat.name}
                type="button"
                onClick={() => navigate(`/collections?category=${encodeURIComponent(cat.name)}`)}
                className="group relative rounded-2xl overflow-hidden bg-slate-950 border border-slate-800 hover:border-teal-500/60 h-32 sm:h-36 text-left transition-all cursor-pointer"
              >
                {cat.image && (
                  <img
                    src={cat.image}
                    alt={cat.name}
                    className="absolute inset-0 w-full h-full object-cover opacity-40 group-hover:opacity-55 group-hover:scale-105 transition-all duration-300"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#081315]/95 via-[#081315]/55 to-transparent" />
                <div className="relative z-10 h-full p-4 flex flex-col justify-end">
                  <span className="text-base sm:text-lg font-bold text-white">{cat.name}</span>
                  <span className="text-xs text-teal-300 font-medium">
                    {cat.count} {cat.count === 1 ? "product" : "products"}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-8">
        <div>
          <Title text1="LATEST" text2="COLLECTIONS" />
          <p className="text-sm md:text-base text-slate-400 mt-1">
            Fresh arrivals from independent sellers on OneCart.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate("/collections?sort=newest")}
          className="self-start sm:self-auto px-4 py-2 rounded-xl border border-slate-700 hover:border-teal-500/60 hover:bg-slate-900 text-sm font-medium text-slate-200 transition-colors cursor-pointer"
        >
          View All Collections
        </button>
      </div>

      {productsLoading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-5">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="bg-slate-950/70 border border-slate-800 rounded-2xl overflow-hidden animate-pulse"
            >
              <div className="w-full aspect-[4/5] bg-slate-900" />
              <div className="p-4 space-y-2">
                <div className="h-3 w-1/3 bg-slate-800 rounded" />
                <div className="h-4 w-5/6 bg-slate-800 rounded" />
                <div className="h-4 w-1/2 bg-slate-800 rounded" />
              </div>
            </div>
          ))}
        </div>
      ) : productsError ? (
        <div className="bg-rose-950/20 border border-rose-800/60 rounded-2xl p-8 text-center">
          <p className="text-sm text-rose-200">{productsError}</p>
          <button
            type="button"
            onClick={getProducts}
            className="mt-4 px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-sm font-semibold cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : latestProducts.length === 0 ? (
        <div className="bg-slate-950/60 border border-slate-800 rounded-2xl p-10 text-center">
          <p className="text-sm text-slate-300">No products are available yet. Check back soon.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-5">
          {latestProducts.map((item) => (
            <Card
              key={item._id}
              id={item._id}
              name={item.name}
              image={item.image1 || item.images?.[0]?.url || ""}
              price={item.price}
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
      )}
    </section>
  );
}

export default LatestCollection;
