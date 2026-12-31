import React, { useContext, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { shopDataContext } from "../context/ShopContext";
import Card from "./Card";
import Title from "./Title";

function BestSeller() {
  const { products, productsLoading, productsError, getProducts } = useContext(shopDataContext);
  const navigate = useNavigate();

  const bestSeller = useMemo(() => {
    if (!Array.isArray(products)) return [];
    const seen = new Set();
    return products
      .filter((item) => {
        if (!item?._id || item.bestSeller !== true || seen.has(item._id)) return false;
        seen.add(item._id);
        return true;
      })
      .slice(0, 4);
  }, [products]);

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16 border-t border-slate-800/60">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-8">
        <div>
          <Title text1="BEST" text2="SELLERS" />
          <p className="text-sm md:text-base text-slate-400 mt-1">
            Popular picks customers keep coming back for.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate("/collections?sort=bestseller")}
          className="self-start sm:self-auto px-4 py-2 rounded-xl border border-slate-700 hover:border-teal-500/60 hover:bg-slate-900 text-sm font-medium text-slate-200 transition-colors cursor-pointer"
        >
          Explore Best Sellers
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
      ) : bestSeller.length === 0 ? (
        <div className="bg-slate-950/60 border border-slate-800 rounded-2xl p-10 text-center">
          <p className="text-sm text-slate-300">
            No best sellers are tagged yet.{" "}
            <button
              type="button"
              onClick={() => navigate("/collections")}
              className="text-teal-300 font-semibold hover:underline cursor-pointer"
            >
              Browse all collections
            </button>
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-5">
          {bestSeller.map((item) => (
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

export default BestSeller;
