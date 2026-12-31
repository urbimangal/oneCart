import React, { useContext } from "react";
import { useNavigate } from "react-router-dom";
import { FaCheckCircle, FaExclamationCircle, FaInfoCircle, FaTimes, FaShoppingCart } from "react-icons/fa";
import { shopDataContext } from "../context/ShopContext";

function ToastContainer() {
  const { toasts, dismissToast } = useContext(shopDataContext);
  const navigate = useNavigate();

  if (!toasts || toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="fixed bottom-24 md:bottom-6 right-4 left-4 sm:left-auto sm:w-[360px] z-[60] flex flex-col gap-2.5 pointer-events-none"
    >
      {toasts.map((toast) => {
        const isSuccess = toast.type === "success";
        const isError = toast.type === "error";

        const borderClass = isSuccess
          ? "border-teal-500/60 bg-[#0d2224]/95"
          : isError
          ? "border-rose-500/60 bg-[#231217]/95"
          : "border-slate-600/80 bg-[#0f1f22]/95";

        return (
          <div
            key={toast.id}
            role={isError ? "alert" : "status"}
            className={`oc-toast-in pointer-events-auto rounded-xl border ${borderClass} backdrop-blur-md shadow-2xl shadow-black/50 p-3.5 text-slate-100 flex items-start gap-3`}
          >
            <div className="shrink-0 mt-0.5">
              {isSuccess ? (
                <FaCheckCircle className="w-4 h-4 text-teal-400" />
              ) : isError ? (
                <FaExclamationCircle className="w-4 h-4 text-rose-400" />
              ) : (
                <FaInfoCircle className="w-4 h-4 text-sky-400" />
              )}
            </div>

            <div className="flex-1 min-w-0">
              {toast.title && (
                <p className="text-sm font-semibold text-white leading-snug">{toast.title}</p>
              )}
              <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">{toast.message}</p>

              {toast.actionLabel && toast.actionPath && (
                <button
                  type="button"
                  onClick={() => {
                    dismissToast(toast.id);
                    navigate(toast.actionPath);
                  }}
                  className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <FaShoppingCart className="w-3 h-3" />
                  {toast.actionLabel}
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="shrink-0 p-1 rounded-md text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <FaTimes className="w-3 h-3" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

export default ToastContainer;
