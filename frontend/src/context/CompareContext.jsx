import React, { createContext, useCallback, useContext, useState } from "react";
import { shopDataContext } from "./ShopContext";

export const compareContext = createContext();

const MAX_COMPARE = 3;
const RECENTLY_VIEWED_KEY = "onecart_recently_viewed";

export function recordRecentlyViewed(productId) {
  if (!productId) return;
  try {
    const raw = localStorage.getItem(RECENTLY_VIEWED_KEY);
    const list = raw ? JSON.parse(raw) : [];
    const safeList = Array.isArray(list) ? list : [];
    const next = [productId, ...safeList.filter((id) => id !== productId)].slice(0, 8);
    localStorage.setItem(RECENTLY_VIEWED_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

export function getRecentlyViewedIds() {
  try {
    const raw = localStorage.getItem(RECENTLY_VIEWED_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.filter((id) => typeof id === "string").slice(0, 8) : [];
  } catch {
    return [];
  }
}

function CompareProvider({ children }) {
  const { showToast } = useContext(shopDataContext);
  const [compareItems, setCompareItems] = useState([]);

  const isInCompare = useCallback(
    (productId) => compareItems.some((item) => item._id === productId),
    [compareItems]
  );

  const toggleCompare = useCallback(
    (product) => {
      if (!product?._id) return;
      setCompareItems((prev) => {
        const exists = prev.some((item) => item._id === product._id);
        if (exists) {
          return prev.filter((item) => item._id !== product._id);
        }
        if (prev.length >= MAX_COMPARE) {
          showToast({
            type: "info",
            title: "Compare limit reached",
            message: `You can compare up to ${MAX_COMPARE} products at a time. Remove one to add another.`,
          });
          return prev;
        }
        return [
          ...prev,
          {
            _id: product._id,
            name: product.name,
            price: product.price,
            image: product.image || product.image1 || product.images?.[0]?.url || "",
            category: product.category || "",
          },
        ];
      });
    },
    [showToast]
  );

  const removeCompare = useCallback((productId) => {
    setCompareItems((prev) => prev.filter((item) => item._id !== productId));
  }, []);

  const clearCompare = useCallback(() => {
    setCompareItems([]);
  }, []);

  return (
    <compareContext.Provider
      value={{
        compareItems,
        isInCompare,
        toggleCompare,
        removeCompare,
        clearCompare,
        maxCompare: MAX_COMPARE,
      }}
    >
      {children}
    </compareContext.Provider>
  );
}

export default CompareProvider;
