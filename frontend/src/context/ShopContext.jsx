import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { authDataContext } from "./AuthContext.jsx";
import axios from "axios";
import { userDataContext } from "./UserContext.jsx";

export const shopDataContext = createContext();

const GUEST_CART_KEY = "onecart_guest_cart";
const MAX_CART_QTY = 50;

function sanitizeCartMap(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const cleaned = {};
  for (const [productId, sizes] of Object.entries(raw)) {
    if (!sizes || typeof sizes !== "object" || Array.isArray(sizes)) continue;
    for (const [size, qty] of Object.entries(sizes)) {
      const n = Number(qty);
      if (Number.isInteger(n) && n > 0) {
        if (!cleaned[productId]) cleaned[productId] = {};
        cleaned[productId][size] = Math.min(n, MAX_CART_QTY);
      }
    }
  }
  return cleaned;
}

function loadGuestCart() {
  try {
    const raw = localStorage.getItem(GUEST_CART_KEY);
    if (!raw) return {};
    return sanitizeCartMap(JSON.parse(raw));
  } catch {
    return {};
  }
}

function saveGuestCart(cartData) {
  try {
    const cleaned = sanitizeCartMap(cartData);
    if (Object.keys(cleaned).length === 0) {
      localStorage.removeItem(GUEST_CART_KEY);
    } else {
      localStorage.setItem(GUEST_CART_KEY, JSON.stringify(cleaned));
    }
  } catch {
    localStorage.removeItem(GUEST_CART_KEY);
  }
}

function clearGuestCart() {
  try {
    localStorage.removeItem(GUEST_CART_KEY);
  } catch {
    // ignore storage errors
  }
}

function hasCartItems(cartMap) {
  for (const sizes of Object.values(cartMap || {})) {
    for (const qty of Object.values(sizes || {})) {
      if (Number(qty) > 0) return true;
    }
  }
  return false;
}

function ShopContext({ children }) {
  const [products, setProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState("");
  const { userData, authLoading } = useContext(userDataContext);
  const { serverUrl } = useContext(authDataContext);
  const [search, setSearch] = useState("");
  const [showSearch, setShowSearch] = useState(false);
  const [cartItem, setCartItem] = useState(() => loadGuestCart());
  const [addingMap, setAddingMap] = useState({});
  const [toasts, setToasts] = useState([]);
  const [cartPulse, setCartPulse] = useState(0);

  const syncingUserIdRef = useRef(null);
  const addingLockRef = useRef(new Set());
  const toastTimersRef = useRef(new Map());

  const currency = "₹";
  const delivery_fee = 40;

  const dismissToast = useCallback((id) => {
    const timer = toastTimersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      toastTimersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    ({ type = "info", title = "", message = "", actionLabel = "", actionPath = "", duration = 4000 }) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      setToasts((prev) => [...prev.slice(-2), { id, type, title, message, actionLabel, actionPath }]);
      if (duration > 0) {
        const timer = setTimeout(() => dismissToast(id), duration);
        toastTimersRef.current.set(id, timer);
      }
      return id;
    },
    [dismissToast]
  );

  useEffect(() => {
    const timers = toastTimersRef.current;
    return () => {
      for (const timer of timers.values()) {
        clearTimeout(timer);
      }
      timers.clear();
    };
  }, []);

  const getProducts = useCallback(async () => {
    const baseUrl = String(serverUrl || "").replace(/\/+$/, "");
    const url = `${baseUrl}/api/product/list`;
    try {
      setProductsLoading(true);
      setProductsError("");
      if (import.meta.env.DEV) {
        console.debug("[ShopContext] Fetching products from:", url);
      }
      const result = await axios.get(url);
      const list = Array.isArray(result.data)
        ? result.data
        : Array.isArray(result.data?.products)
        ? result.data.products
        : [];
      if (import.meta.env.DEV) {
        console.debug("[ShopContext] Products response:", {
          url,
          status: result.status,
          format: Array.isArray(result.data) ? "array" : "paginated",
          count: list.length,
        });
      }
      setProducts(list);
    } catch (error) {
      setProductsError(error.response?.data?.message || "Failed to load products. Please try again.");
      if (import.meta.env.DEV) {
        console.error("[ShopContext] Failed to fetch products:", {
          url,
          status: error.response?.status,
          message: error.response?.data?.message || error.message,
        });
      } else {
        console.error("Failed to fetch products:", error.message);
      }
    } finally {
      setProductsLoading(false);
    }
  }, [serverUrl]);

  const addToCart = async (itemId, size, quantity = 1, productMeta = null) => {
    if (!itemId) {
      showToast({ type: "error", title: "Unable to add item", message: "Invalid product reference." });
      return { ok: false, message: "Invalid product reference." };
    }

    const product = productMeta || products.find((p) => p._id === itemId);
    const hasSizes = Array.isArray(product?.sizes) && product.sizes.length > 0;
    const selectedSize = size ? String(size).trim() : hasSizes ? "" : "Standard";

    if (hasSizes && !selectedSize) {
      const msg = "Please select a size before adding this item to your cart.";
      showToast({ type: "error", title: "Select a size", message: msg });
      return { ok: false, message: msg };
    }

    if (product && (product.status === "out_of_stock" || (typeof product.stock === "number" && product.stock <= 0))) {
      const msg = "This product is currently out of stock.";
      showToast({ type: "error", title: "Out of stock", message: msg });
      return { ok: false, message: msg };
    }

    const addQty = Math.floor(Number(quantity));
    if (!Number.isInteger(addQty) || addQty < 1) {
      const msg = "Please choose a valid quantity of at least 1.";
      showToast({ type: "error", title: "Invalid quantity", message: msg });
      return { ok: false, message: msg };
    }

    if (addingLockRef.current.has(itemId)) {
      return { ok: false, message: "Already adding this item." };
    }

    const currentQty = Number(cartItem?.[itemId]?.[selectedSize] || 0);
    const maxAllowed =
      typeof product?.stock === "number" && product.stock > 0
        ? Math.min(product.stock, MAX_CART_QTY)
        : MAX_CART_QTY;
    const targetQty = currentQty + addQty;

    if (targetQty > maxAllowed) {
      const msg =
        typeof product?.stock === "number" && product.stock < MAX_CART_QTY
          ? `Only ${product.stock} unit${product.stock === 1 ? "" : "s"} available in stock (${currentQty} already in cart).`
          : `You can keep up to ${MAX_CART_QTY} units of this item in your cart.`;
      showToast({ type: "error", title: "Stock limit reached", message: msg });
      return { ok: false, message: msg };
    }

    addingLockRef.current.add(itemId);
    setAddingMap((prev) => ({ ...prev, [itemId]: true }));

    const prevCart = structuredClone(cartItem);
    const nextCart = structuredClone(cartItem);
    if (!nextCart[itemId]) nextCart[itemId] = {};
    nextCart[itemId][selectedSize] = targetQty;

    setCartItem(nextCart);
    const displayName = product?.name || "Item";
    const qtyLabel = addQty > 1 ? `${addQty} × ${displayName}` : displayName;
    const sizeLabel = selectedSize !== "Standard" ? ` (Size: ${selectedSize})` : "";

    try {
      if (userData) {
        if (addQty === 1 && currentQty === 0) {
          await axios.post(
            `${serverUrl}/api/cart/add`,
            { itemId, size: selectedSize },
            { withCredentials: true }
          );
        } else {
          await axios.post(
            `${serverUrl}/api/cart/update`,
            { itemId, size: selectedSize, quantity: targetQty },
            { withCredentials: true }
          );
        }
      } else {
        saveGuestCart(nextCart);
      }

      setCartPulse((p) => p + 1);
      showToast({
        type: "success",
        title: "Added to cart",
        message: `${qtyLabel}${sizeLabel} has been added to your cart.`,
        actionLabel: "View Cart",
        actionPath: "/cart",
      });
      return { ok: true };
    } catch (error) {
      setCartItem(prevCart);
      const msg = error.response?.data?.message || "Could not add item to cart. Please try again.";
      showToast({ type: "error", title: "Add to cart failed", message: msg });
      return { ok: false, message: msg };
    } finally {
      addingLockRef.current.delete(itemId);
      setAddingMap((prev) => {
        const copy = { ...prev };
        delete copy[itemId];
        return copy;
      });
    }
  };

  const syncAndLoadUserCart = async () => {
    try {
      const guestCart = loadGuestCart();
      const serverRes = await axios.post(`${serverUrl}/api/cart/get`, {}, { withCredentials: true });
      const serverCart = sanitizeCartMap(serverRes.data || {});

      if (!hasCartItems(guestCart)) {
        setCartItem(serverCart);
        return;
      }

      const mergedCart = structuredClone(serverCart);
      const itemsToSync = [];

      for (const [productId, sizes] of Object.entries(guestCart)) {
        for (const [size, guestQty] of Object.entries(sizes)) {
          const existingQty = Number(mergedCart[productId]?.[size] || 0);
          const targetQty = Math.min(existingQty + Number(guestQty), MAX_CART_QTY);
          if (targetQty > 0) {
            if (!mergedCart[productId]) mergedCart[productId] = {};
            mergedCart[productId][size] = targetQty;
            itemsToSync.push({ itemId: productId, size, quantity: targetQty });
          }
        }
      }

      for (const entry of itemsToSync) {
        try {
          await axios.post(`${serverUrl}/api/cart/update`, entry, { withCredentials: true });
        } catch (syncErr) {
          const availableStock = Number(syncErr.response?.data?.availableStock);
          if (Number.isInteger(availableStock) && availableStock > 0 && availableStock < entry.quantity) {
            try {
              await axios.post(
                `${serverUrl}/api/cart/update`,
                { ...entry, quantity: availableStock },
                { withCredentials: true }
              );
            } catch {
              // skip item if backend still rejects
            }
          }
        }
      }

      clearGuestCart();
      const refreshed = await axios.post(`${serverUrl}/api/cart/get`, {}, { withCredentials: true });
      setCartItem(sanitizeCartMap(refreshed.data || {}));
    } catch (error) {
      console.error(error.response?.data?.message || error.message);
    }
  };

  const getCartCount = () => {
    let totalCount = 0;
    for (const items in cartItem) {
      for (const item in cartItem[items]) {
        const qty = Number(cartItem[items][item]);
        if (qty > 0) {
          totalCount += qty;
        }
      }
    }
    return totalCount;
  };

  const updateQuantity = async (itemId, size, quantity) => {
    const prevCart = structuredClone(cartItem);
    const parsedQty = Math.max(0, Math.min(Number(quantity) || 0, MAX_CART_QTY));
    const cartData = structuredClone(cartItem);
    if (parsedQty <= 0) {
      if (cartData[itemId]) {
        delete cartData[itemId][size];
        if (Object.keys(cartData[itemId]).length === 0) {
          delete cartData[itemId];
        }
      }
    } else {
      if (!cartData[itemId]) cartData[itemId] = {};
      cartData[itemId][size] = parsedQty;
    }
    setCartItem(cartData);
    if (userData) {
      try {
        await axios.post(
          `${serverUrl}/api/cart/update`,
          { itemId, size, quantity: parsedQty },
          { withCredentials: true }
        );
      } catch (error) {
        setCartItem(prevCart);
        showToast({
          type: "error",
          title: "Cart update failed",
          message: error.response?.data?.message || "Could not update cart quantity.",
        });
      }
    } else {
      saveGuestCart(cartData);
    }
  };

  const getCartAmount = () => {
    let totalAmount = 0;
    for (const items in cartItem) {
      const itemInfo = products.find((product) => product._id === items);
      if (!itemInfo) continue;
      for (const item in cartItem[items]) {
        const qty = Number(cartItem[items][item]);
        if (qty > 0 && itemInfo.price) {
          totalAmount += itemInfo.price * qty;
        }
      }
    }
    return totalAmount;
  };

  useEffect(() => {
    getProducts();
  }, [getProducts]);

  useEffect(() => {
    if (authLoading) return;
    if (userData?._id) {
      if (syncingUserIdRef.current !== userData._id) {
        syncingUserIdRef.current = userData._id;
        syncAndLoadUserCart();
      }
    } else {
      syncingUserIdRef.current = null;
      setCartItem(loadGuestCart());
    }
  }, [userData, authLoading]);

  const value = {
    products,
    productsLoading,
    productsError,
    currency,
    delivery_fee,
    getProducts,
    search,
    setSearch,
    showSearch,
    setShowSearch,
    cartItem,
    addToCart,
    addingMap,
    getCartCount,
    setCartItem,
    updateQuantity,
    getCartAmount,
    toasts,
    showToast,
    dismissToast,
    cartPulse,
  };

  return <shopDataContext.Provider value={value}>{children}</shopDataContext.Provider>;
}

export default ShopContext;
