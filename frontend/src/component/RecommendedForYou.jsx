import React, { useContext, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import Title from "./Title";
import Card from "./Card";
import { authDataContext } from "../context/AuthContext";
import { userDataContext } from "../context/UserContext";
import { getRecentlyViewedIds } from "../context/CompareContext";

function RecommendedForYou() {
  const { serverUrl } = useContext(authDataContext);
  const { userData } = useContext(userDataContext);
  const navigate = useNavigate();

  const [items, setItems] = useState([]);
  const [reason, setReason] = useState("");
  const [mode, setMode] = useState("catalog");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const recentIds = getRecentlyViewedIds();
    const params = recentIds.length > 0 ? { recentIds: recentIds.join(",") } : {};

    axios
      .get(`${serverUrl}/api/ai/recommendations`, { params, withCredentials: true })
      .then((res) => {
        if (!active) return;
        if (res.data?.success && Array.isArray(res.data.products)) {
          setItems(res.data.products);
          setReason(res.data.reason || "");
          setMode(res.data.mode || "catalog");
        }
      })
      .catch(() => {
        if (active) setItems([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [serverUrl, userData?._id]);

  // Don't clutter homepage if database has zero active products
  if (!loading && items.length === 0) return null;

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16 border-t border-slate-800/60">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-8">
        <div>
          <Title
            text1={mode === "personalized" ? "RECOMMENDED" : "DISCOVER"}
            text2={mode === "personalized" ? "FOR YOU" : "MORE"}
          />
          <p className="text-sm md:text-base text-slate-400 mt-1">
            {reason || "Curated active picks from OneCart."}
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate("/collections")}
          className="self-start sm:self-auto px-4 py-2 rounded-xl border border-slate-700 hover:border-teal-500/60 hover:bg-slate-900 text-sm font-medium text-slate-200 transition-colors cursor-pointer"
        >
          View All
        </button>
      </div>

      {loading ? (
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
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-5">
          {items.map((item) => (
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

export default RecommendedForYou;
