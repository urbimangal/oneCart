import React, { useContext } from "react";
import { useNavigate } from "react-router-dom";
import { FaScaleBalanced, FaXmark } from "react-icons/fa6";
import { compareContext } from "../context/CompareContext";

function CompareBar() {
  const { compareItems, removeCompare, clearCompare, maxCompare } = useContext(compareContext);
  const navigate = useNavigate();

  if (compareItems.length === 0) return null;

  return (
    <div className="fixed bottom-[78px] md:bottom-5 left-1/2 -translate-x-1/2 z-30 w-[calc(100%-24px)] max-w-xl bg-[#0c1e22]/95 backdrop-blur-md border border-teal-500/50 rounded-2xl shadow-2xl shadow-black/60 px-3.5 py-2.5 flex items-center justify-between gap-3">
      <div className="flex items-center gap-2 min-w-0 overflow-x-auto">
        {compareItems.map((item) => (
          <div
            key={item._id}
            className="flex items-center gap-1.5 bg-slate-950/80 border border-slate-700 rounded-lg pl-1.5 pr-1 py-1 shrink-0"
          >
            {item.image && (
              <img src={item.image} alt={item.name} className="w-6 h-6 rounded object-cover" />
            )}
            <span className="text-xs text-slate-200 max-w-[90px] truncate">{item.name}</span>
            <button
              type="button"
              onClick={() => removeCompare(item._id)}
              aria-label={`Remove ${item.name} from compare`}
              className="p-0.5 text-slate-400 hover:text-white cursor-pointer"
            >
              <FaXmark className="w-3 h-3" />
            </button>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={clearCompare}
          className="text-[11px] text-slate-400 hover:text-white cursor-pointer"
        >
          Clear
        </button>
        <button
          type="button"
          disabled={compareItems.length < 2}
          onClick={() => navigate("/compare")}
          className="h-9 px-3.5 rounded-xl bg-teal-600 hover:bg-teal-500 disabled:opacity-45 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
        >
          <FaScaleBalanced className="w-3.5 h-3.5" />
          Compare ({compareItems.length}/{maxCompare})
        </button>
      </div>
    </div>
  );
}

export default CompareBar;
