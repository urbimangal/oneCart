import User from "../model/userModel.js";
import Product from "../model/productModel.js";
import SellerProfile from "../model/sellerProfileModel.js";
import mongoose from "mongoose";

/**
 * Add Item to Cart
 * Endpoint: POST /api/cart/add and POST /api/cart/items
 * Access: Authenticated Customer
 */
export const addToCart = async (req, res) => {
  try {
    const { itemId, size } = req.body;

    if (!itemId || !mongoose.Types.ObjectId.isValid(itemId)) {
      return res.status(400).json({ success: false, message: "A valid product itemId is required." });
    }

    const product = await Product.findById(itemId);
    if (!product) {
      return res.status(404).json({ success: false, message: "Product not found." });
    }

    if (product.status !== "active") {
      return res.status(400).json({ success: false, message: "This product is currently unavailable." });
    }

    if (product.stock <= 0) {
      return res.status(400).json({ success: false, message: "This product is currently out of stock." });
    }

    const selectedSize = size ? String(size).trim() : "Standard";

    const user = await User.findById(req.userId);
    if (!user) {
      return res.status(404).json({ success: false, message: "User account not found." });
    }

    const cartData = user.cartData || {};

    let currentQty = 0;
    if (cartData[itemId] && cartData[itemId][selectedSize]) {
      currentQty = cartData[itemId][selectedSize];
    }

    // Backend Inventory Validation: Never allow adding beyond available stock
    if (currentQty + 1 > product.stock) {
      return res.status(400).json({
        success: false,
        message: `Cannot add more units. Available stock is ${product.stock}.`,
        availableStock: product.stock,
      });
    }

    if (!cartData[itemId]) {
      cartData[itemId] = {};
    }
    cartData[itemId][selectedSize] = currentQty + 1;

    user.cartData = cartData;
    user.markModified("cartData");
    await user.save();

    return res.status(200).json({
      success: true,
      message: "Item added to cart successfully.",
      cartData: user.cartData,
    });
  } catch (error) {
    console.error("addToCart error:", error);
    return res.status(500).json({ success: false, message: "Internal server error while adding to cart." });
  }
};

/**
 * Update Cart Item Quantity
 * Endpoint: POST /api/cart/update and PUT /api/cart/items
 * Access: Authenticated Customer
 */
export const updateCart = async (req, res) => {
  try {
    const { itemId, size, quantity } = req.body;

    if (!itemId || !mongoose.Types.ObjectId.isValid(itemId)) {
      return res.status(400).json({ success: false, message: "Valid product itemId is required." });
    }

    const selectedSize = size ? String(size).trim() : "Standard";
    const qty = Number(quantity);

    if (isNaN(qty)) {
      return res.status(400).json({ success: false, message: "Quantity must be a valid number." });
    }

    const user = await User.findById(req.userId);
    if (!user) {
      return res.status(404).json({ success: false, message: "User account not found." });
    }

    const cartData = user.cartData || {};

    if (qty <= 0) {
      // Remove item if quantity is zero or negative
      if (cartData[itemId]) {
        delete cartData[itemId][selectedSize];
        if (Object.keys(cartData[itemId]).length === 0) {
          delete cartData[itemId];
        }
      }
    } else {
      // Validate requested quantity against live stock in DB
      const product = await Product.findById(itemId);
      if (!product) {
        return res.status(404).json({ success: false, message: "Product not found." });
      }

      if (qty > product.stock) {
        return res.status(400).json({
          success: false,
          message: `Requested quantity (${qty}) exceeds available stock (${product.stock}).`,
          availableStock: product.stock,
        });
      }

      if (!cartData[itemId]) {
        cartData[itemId] = {};
      }
      cartData[itemId][selectedSize] = qty;
    }

    user.cartData = cartData;
    user.markModified("cartData");
    await user.save();

    return res.status(200).json({
      success: true,
      message: "Cart updated successfully.",
      cartData: user.cartData,
    });
  } catch (error) {
    console.error("updateCart error:", error);
    return res.status(500).json({ success: false, message: "Internal server error while updating cart." });
  }
};

/**
 * Get User Cart (Raw Object for ShopContext backward compatibility)
 * Endpoint: POST /api/cart/get and GET /api/cart/raw
 * Access: Authenticated Customer
 */
export const getUserCart = async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) {
      return res.status(404).json({ success: false, message: "User account not found." });
    }
    return res.status(200).json(user.cartData || {});
  } catch (error) {
    console.error("getUserCart error:", error);
    return res.status(500).json({ success: false, message: "Internal server error while retrieving cart." });
  }
};

/**
 * Get Detailed Multi-Vendor Cart with Live Prices & Stock Validation
 * Endpoint: GET /api/cart and GET /api/cart/details
 * Access: Authenticated Customer
 */
export const getCartDetails = async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) {
      return res.status(404).json({ success: false, message: "User account not found." });
    }

    const rawCart = user.cartData || {};
    const items = [];
    let subtotal = 0;
    const sellersMap = new Map();

    for (const [productId, sizeObj] of Object.entries(rawCart)) {
      if (!mongoose.Types.ObjectId.isValid(productId)) continue;

      const product = await Product.findById(productId).populate("seller", "name email");
      if (!product) continue;

      let sellerStoreName = "Independent Seller";
      if (product.seller?._id) {
        const profile = await SellerProfile.findOne({ user: product.seller._id });
        if (profile?.storeName) sellerStoreName = profile.storeName;
      }

      for (const [size, qty] of Object.entries(sizeObj)) {
        const quantity = Number(qty);
        if (quantity <= 0) continue;

        const isStockAvailable = product.status === "active" && product.stock >= quantity;
        const itemSubtotal = product.price * quantity;

        if (isStockAvailable) {
          subtotal += itemSubtotal;
        }

        const cartItem = {
          productId: product._id,
          name: product.name,
          image: product.image1 || product.images?.[0]?.url || "",
          price: product.price, // Authenticated live database price
          size,
          quantity,
          subtotal: itemSubtotal,
          availableStock: product.stock,
          isAvailable: isStockAvailable,
          seller: {
            _id: product.seller?._id,
            name: product.seller?.name,
            storeName: sellerStoreName,
          },
        };

        items.push(cartItem);

        // Grouping key by seller
        const sellerKey = product.seller?._id?.toString() || "unknown";
        if (!sellersMap.has(sellerKey)) {
          sellersMap.set(sellerKey, {
            sellerId: sellerKey,
            storeName: sellerStoreName,
            items: [],
            sellerSubtotal: 0,
          });
        }
        const group = sellersMap.get(sellerKey);
        group.items.push(cartItem);
        group.sellerSubtotal += itemSubtotal;
      }
    }

    const shippingFee = items.length > 0 ? 40 : 0;
    const totalAmount = subtotal > 0 ? subtotal + shippingFee : 0;

    return res.status(200).json({
      success: true,
      items,
      sellersGrouped: Array.from(sellersMap.values()),
      subtotal,
      shippingFee,
      totalAmount,
      itemsCount: items.reduce((sum, item) => sum + item.quantity, 0),
      rawCart,
    });
  } catch (error) {
    console.error("getCartDetails error:", error);
    return res.status(500).json({ success: false, message: "Internal server error while loading cart details." });
  }
};

/**
 * Clear Customer Cart
 * Endpoint: DELETE /api/cart
 * Access: Authenticated Customer
 */
export const clearCart = async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) {
      return res.status(404).json({ success: false, message: "User account not found." });
    }

    user.cartData = {};
    user.markModified("cartData");
    await user.save();

    return res.status(200).json({
      success: true,
      message: "Cart has been cleared.",
      cartData: {},
    });
  } catch (error) {
    console.error("clearCart error:", error);
    return res.status(500).json({ success: false, message: "Internal server error while clearing cart." });
  }
};
