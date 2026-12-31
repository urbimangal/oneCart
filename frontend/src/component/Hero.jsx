import React from "react";
import { useNavigate } from "react-router-dom";
import { FaArrowRight } from "react-icons/fa6";

function Hero({ heroData, heroCount, setHeroCount, totalSlides = 4 }) {
  const navigate = useNavigate();

  return (
    <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-full flex flex-col justify-center py-14 md:py-20">
      <div className="max-w-xl space-y-5">
        <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-950/80 border border-teal-500/40 text-teal-300 text-xs font-semibold tracking-wider uppercase backdrop-blur-sm">
          {heroData.badge || "OneCart Marketplace"}
        </span>

        <h1 className="text-3xl sm:text-5xl lg:text-6xl font-bold text-white leading-[1.08] tracking-tight">
          {heroData.text1}
          <span className="block text-teal-300 mt-1">{heroData.text2}</span>
        </h1>

        <p className="text-sm sm:text-base text-slate-300 max-w-md leading-relaxed">
          {heroData.subtitle ||
            "Shop curated products from verified independent sellers with secure Razorpay checkout and reliable delivery."}
        </p>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => navigate("/collections")}
            className="inline-flex items-center gap-2 h-11 px-6 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-sm font-semibold shadow-lg shadow-teal-950/60 transition-colors cursor-pointer"
          >
            Shop Collections
            <FaArrowRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => navigate("/collections?sort=bestseller")}
            className="inline-flex items-center h-11 px-6 rounded-xl bg-slate-900/75 hover:bg-slate-800/90 border border-slate-700/80 text-slate-100 text-sm font-semibold backdrop-blur-sm transition-colors cursor-pointer"
          >
            Best Sellers
          </button>
        </div>

        <div className="flex items-center gap-2 pt-4" role="tablist" aria-label="Hero slides">
          {Array.from({ length: totalSlides }).map((_, idx) => (
            <button
              key={idx}
              type="button"
              role="tab"
              aria-selected={heroCount === idx}
              aria-label={`Show slide ${idx + 1}`}
              onClick={() => setHeroCount(idx)}
              className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                heroCount === idx
                  ? "w-8 bg-teal-400"
                  : "w-2.5 bg-slate-500/70 hover:bg-slate-300"
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export default Hero;
