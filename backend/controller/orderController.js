import Order from "../model/orderModel.js";
import SubOrder from "../model/subOrderModel.js";
import Product from "../model/productModel.js";
import User from "../model/userModel.js";
import SellerProfile from "../model/sellerProfileModel.js";
import PaymentTransaction from "../model/paymentTransactionModel.js";
import { createRazorpayOrder } from "../config/razorpay.js";
import mongoose from "mongoose";
import { notifyOrderPlacement, notifyOrderStatusUpdate } from "../services/emailService.js";

const MAX_ITEM_QUANTITY = 50;

const isTransactionSupported = () => {
  try {
    const desc = mongoose.connection?.client?.topology?.description;
    if (!desc) return false;
    const type = desc.type;
    if (type === "ReplicaSetWithPrimary" || type === "Sharded") return true;
    if (desc.servers) {
      for (const server of desc.servers.values()) {
        if (server.type === "RSPrimary" || server.type === "Mongos") return true;
      }
    }
    return false;
  } catch (_e) {
    return false;
  }
};

export const checkoutOrder = async (req, res) => {
  let session = null;
  let useDbTransactions = false;
  const reservedItems = [];

  try {
    const { shippingAddress, paymentMethod, items } = req.body;

    if (
      !shippingAddress ||
      !shippingAddress.fullName ||
      !shippingAddress.phone ||
      !shippingAddress.street ||
      !shippingAddress.city ||
      !shippingAddress.state ||
      !shippingAddress.postalCode
    ) {
      return res.status(400).json({
        success: false,
        message: "Complete shipping address (fullName, phone, street, city, state, postalCode) is required.",
      });
    }

    const allowedPaymentMethods = ["COD", "Razorpay"];
    const resolvedPaymentMethod = paymentMethod || "COD";
    if (!allowedPaymentMethods.includes(resolvedPaymentMethod)) {
      return res.status(400).json({
        success: false,
        message: `Invalid payment method '${paymentMethod}'. Allowed: ${allowedPaymentMethods.join(", ")}.`,
      });
    }

    const rawItems = [];
    if (items && Array.isArray(items)) {
      if (items.length === 0) {
        return res.status(400).json({
          success: false,
          message: "Checkout items array cannot be empty.",
        });
      }
      for (const item of items) {
        rawItems.push({
          productId: item.productId,
          size: item.size || "Standard",
          quantity: item.quantity,
        });
      }
    } else {
      const user = await User.findById(req.userId);
      const cartData = user?.cartData || {};
      for (const [productId, sizeObj] of Object.entries(cartData)) {
        for (const [size, qty] of Object.entries(sizeObj)) {
          rawItems.push({
            productId,
            size,
            quantity: qty,
          });
        }
      }
    }

    if (rawItems.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Your shopping cart is empty. Please add products before checking out.",
      });
    }

    const normalizedItems = [];
    for (const item of rawItems) {
      if (!item.productId || !mongoose.Types.ObjectId.isValid(item.productId)) {
        return res.status(400).json({
          success: false,
          message: `Invalid product identifier: '${item.productId}'.`,
        });
      }

      const qty = Number(item.quantity);
      if (!Number.isInteger(qty) || qty <= 0) {
        return res.status(400).json({
          success: false,
          message: `Invalid quantity '${item.quantity}' for product '${item.productId}'. Quantity must be a positive integer.`,
        });
      }

      if (qty > MAX_ITEM_QUANTITY) {
        return res.status(400).json({
          success: false,
          message: `Quantity for product '${item.productId}' exceeds the maximum allowed limit of ${MAX_ITEM_QUANTITY} units per item.`,
        });
      }

      normalizedItems.push({
        productId: item.productId,
        size: item.size || "Standard",
        quantity: qty,
      });
    }

    if (isTransactionSupported()) {
      try {
        session = await mongoose.startSession();
        session.startTransaction();
        useDbTransactions = true;
      } catch (_sessionErr) {
        if (session) {
          await session.endSession().catch(() => {});
          session = null;
        }
        useDbTransactions = false;
      }
    }

    for (const item of normalizedItems) {
      const sessionOption = useDbTransactions ? { session } : {};

      const updatedProduct = await Product.findOneAndUpdate(
        {
          _id: item.productId,
          stock: { $gte: item.quantity },
          status: { $in: ["active", "out_of_stock"] },
        },
        { $inc: { stock: -item.quantity } },
        { returnDocument: "after", ...sessionOption }
      ).populate("seller", "name email status");

      if (!updatedProduct) {
        if (useDbTransactions && session) {
          await session.abortTransaction();
          await session.endSession();
        } else {
          for (const reserved of reservedItems) {
            const restored = await Product.findByIdAndUpdate(
              reserved.productId,
              { $inc: { stock: reserved.quantity } },
              { returnDocument: "after" }
            );
            if (restored && restored.status === "out_of_stock" && restored.stock > 0) {
              await Product.findByIdAndUpdate(reserved.productId, { status: "active" });
            }
          }
        }

        const failedProduct = await Product.findById(item.productId);
        const available = failedProduct ? failedProduct.stock : 0;
        return res.status(400).json({
          success: false,
          message: `Insufficient inventory for '${failedProduct?.name || "Product"}'. Available stock: ${available}, requested: ${item.quantity}.`,
          productId: item.productId,
          availableStock: available,
        });
      }

      if (updatedProduct.stock === 0) {
        await Product.findByIdAndUpdate(item.productId, { status: "out_of_stock" }, sessionOption);
        updatedProduct.status = "out_of_stock";
      }

      reservedItems.push({
        productId: item.productId,
        quantity: item.quantity,
        size: item.size,
        product: updatedProduct,
      });
    }

    const sellerGroups = new Map();
    let totalItemsPrice = 0;

    for (const reserved of reservedItems) {
      const p = reserved.product;
      const sellerId = p.seller?._id ? p.seller._id.toString() : p.seller.toString();
      const itemSubtotal = p.price * reserved.quantity;
      totalItemsPrice += itemSubtotal;

      const itemSnapshot = {
        product: p._id,
        name: p.name,
        image: p.image1 || p.images?.[0]?.url || "https://placehold.co/400",
        price: p.price,
        size: reserved.size,
        quantity: reserved.quantity,
        subtotal: itemSubtotal,
      };

      if (!sellerGroups.has(sellerId)) {
        sellerGroups.set(sellerId, {
          sellerId,
          items: [],
          subtotal: 0,
        });
      }

      const group = sellerGroups.get(sellerId);
      group.items.push(itemSnapshot);
      group.subtotal += itemSubtotal;
    }

    const orderTimestamp = Date.now();
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const parentOrderNumber = `ORD-${orderTimestamp}-${randomSuffix}`;
    const flatShippingFee = 40;
    const finalTotalPrice = totalItemsPrice + flatShippingFee;

    const parentOrderData = {
      customer: req.userId,
      orderNumber: parentOrderNumber,
      shippingAddress: {
        fullName: shippingAddress.fullName.trim(),
        phone: shippingAddress.phone.trim(),
        street: shippingAddress.street.trim(),
        city: shippingAddress.city.trim(),
        state: shippingAddress.state.trim(),
        postalCode: shippingAddress.postalCode.trim(),
        country: shippingAddress.country?.trim() || "India",
      },
      paymentMethod: resolvedPaymentMethod,
      paymentStatus: "pending",
      itemsPrice: totalItemsPrice,
      shippingPrice: flatShippingFee,
      totalPrice: finalTotalPrice,
      orderStatus: resolvedPaymentMethod === "Razorpay" ? "pending" : "processing",
      subOrders: [],
    };

    const sessionOption = useDbTransactions ? { session } : {};
    let parentOrder;

    if (useDbTransactions) {
      const [createdParent] = await Order.create([parentOrderData], { session });
      parentOrder = createdParent;
    } else {
      parentOrder = await Order.create(parentOrderData);
    }

    const createdSubOrders = [];
    let sellerIndex = 1;

    for (const [sellerId, group] of sellerGroups.entries()) {
      let storeName = "Independent Vendor";
      try {
        const profile = await SellerProfile.findOne({ user: sellerId });
        if (profile?.storeName) storeName = profile.storeName;
      } catch (err) {
      }

      const subOrderNumber = `${parentOrderNumber}-S${sellerIndex++}`;
      const sellerShipping = sellerIndex === 2 ? flatShippingFee : 0;

      const subOrderData = {
        parentOrder: parentOrder._id,
        customer: req.userId,
        seller: sellerId,
        sellerStoreName: storeName,
        subOrderNumber,
        items: group.items,
        subtotal: group.subtotal,
        shippingFee: sellerShipping,
        totalAmount: group.subtotal + sellerShipping,
        fulfillmentStatus: "pending",
        statusHistory: [
          {
            status: "pending",
            note: "Order placed by customer",
            timestamp: new Date(),
            updatedBy: req.userId,
          },
        ],
      };

      let subOrder;
      if (useDbTransactions) {
        const [createdSub] = await SubOrder.create([subOrderData], { session });
        subOrder = createdSub;
      } else {
        subOrder = await SubOrder.create(subOrderData);
      }

      createdSubOrders.push(subOrder);
      parentOrder.subOrders.push(subOrder._id);
    }

    if (useDbTransactions) {
      await parentOrder.save({ session });
      await session.commitTransaction();
      await session.endSession();
    } else {
      await parentOrder.save();
    }

    let razorpayOrderData = null;
    let paymentInitFailed = false;
    if (resolvedPaymentMethod === "Razorpay") {
      try {
        const rzpOrder = await createRazorpayOrder({
          amountInINR: finalTotalPrice,
          receipt: parentOrderNumber,
          notes: {
            orderId: parentOrder._id.toString(),
            customerId: req.userId.toString(),
            orderNumber: parentOrderNumber,
          },
        });
        parentOrder.razorpayOrderId = rzpOrder.id;
        await parentOrder.save();

        await PaymentTransaction.create({
          order: parentOrder._id,
          customer: req.userId,
          paymentGateway: "razorpay",
          razorpayOrderId: rzpOrder.id,
          amount: finalTotalPrice,
          currency: rzpOrder.currency || "INR",
          status: "created",
          notes: {
            receipt: parentOrderNumber,
          },
        });

        razorpayOrderData = {
          id: rzpOrder.id,
          amount: rzpOrder.amount,
          currency: rzpOrder.currency,
          keyId: process.env.RAZORPAY_KEY_ID || "",
        };
      } catch (err) {
        paymentInitFailed = true;
        console.warn("Could not create Razorpay order during checkout:", err.message);
      }
    }

    const user = await User.findById(req.userId);
    if (user) {
      user.cartData = {};
      user.markModified("cartData");
      await user.save();
    }

    const emailItems = reservedItems.map((r) => ({
      name: r.product.name,
      size: r.size,
      quantity: r.quantity,
      price: r.product.price,
      subtotal: r.product.price * r.quantity,
    }));
    notifyOrderPlacement(parentOrder, req.user || user, emailItems);

    return res.status(201).json({
      success: true,
      message: "Order placed successfully and split by vendor.",
      order: parentOrder,
      subOrders: createdSubOrders,
      razorpayOrder: razorpayOrderData,
      ...(paymentInitFailed ? { paymentInitFailed: true } : {}),
    });
  } catch (error) {
    console.error("checkoutOrder error:", error);

    if (session && useDbTransactions) {
      await session.abortTransaction().catch(() => {});
      await session.endSession().catch(() => {});
    } else {
      for (const reserved of reservedItems) {
        try {
          const restored = await Product.findByIdAndUpdate(
            reserved.productId,
            { $inc: { stock: reserved.quantity } },
            { returnDocument: "after" }
          );
          if (restored && restored.status === "out_of_stock" && restored.stock > 0) {
            await Product.findByIdAndUpdate(reserved.productId, { status: "active" });
          }
        } catch (_rollbackErr) {
          console.error("Error restoring stock on checkout error:", _rollbackErr);
        }
      }
    }

    return res.status(500).json({
      success: false,
      message: "Internal server error during order checkout.",
    });
  }
};

export const getMyOrders = async (req, res) => {
  try {
    const orders = await Order.find({ customer: req.userId })
      .populate({
        path: "subOrders",
        populate: { path: "seller", select: "name" },
      })
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: orders.length,
      orders,
    });
  } catch (error) {
    console.error("getMyOrders error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error while fetching order history.",
    });
  }
};

export const getOrderById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid order ID format." });
    }

    const order = await Order.findById(id).populate({
      path: "subOrders",
      populate: { path: "seller", select: "name" },
    });

    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found." });
    }

    const isOwner = order.customer.toString() === req.userId.toString();
    const isAdmin = req.user.role === "admin";
    if (!isOwner && !isAdmin) {
      return res.status(403).json({ success: false, message: "Access forbidden. You do not own this order." });
    }

    return res.status(200).json({
      success: true,
      order,
    });
  } catch (error) {
    console.error("getOrderById error:", error);
    return res.status(500).json({ success: false, message: "Internal server error while fetching order." });
  }
};

export const cancelOrder = async (req, res) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid order ID format." });
    }

    const order = await Order.findById(id).populate("subOrders");
    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found." });
    }

    const isOwner = order.customer.toString() === req.userId.toString();
    const isAdmin = req.user.role === "admin";
    if (!isOwner && !isAdmin) {
      return res.status(403).json({ success: false, message: "Access forbidden. You cannot cancel this order." });
    }

    if (order.orderStatus === "cancelled") {
      return res.status(400).json({ success: false, message: "Order is already cancelled." });
    }

    const hasShippedOrDelivered = order.subOrders.some(
      (sub) => sub.fulfillmentStatus === "shipped" || sub.fulfillmentStatus === "delivered"
    );

    if (hasShippedOrDelivered) {
      return res.status(400).json({
        success: false,
        message: "Cannot cancel order. One or more packages have already been dispatched or delivered by vendors.",
      });
    }

    const lockedOrder = await Order.findOneAndUpdate(
      { _id: id, orderStatus: { $ne: "cancelled" } },
      {
        $set: {
          orderStatus: "cancelled",
          cancelledAt: new Date(),
          cancellationReason: reason?.trim() || "Cancelled by customer",
        },
      },
      { returnDocument: "after" }
    );

    if (!lockedOrder) {
      return res.status(400).json({ success: false, message: "Order is already cancelled." });
    }

    for (const subOrder of order.subOrders) {
      const updatedSub = await SubOrder.findOneAndUpdate(
        { _id: subOrder._id, fulfillmentStatus: { $ne: "cancelled" } },
        {
          $set: {
            fulfillmentStatus: "cancelled",
            cancelledAt: new Date(),
            cancellationReason: reason?.trim() || "Cancelled by customer",
          },
          $push: {
            statusHistory: {
              status: "cancelled",
              note: `Order cancelled by ${isAdmin ? "administrator" : "customer"}. Reason: ${reason || "Not specified"}`,
              timestamp: new Date(),
              updatedBy: req.userId,
            },
          },
        },
        { returnDocument: "after" }
      );

      if (!updatedSub) continue;

      for (const item of subOrder.items) {
        const prod = await Product.findByIdAndUpdate(
          item.product,
          { $inc: { stock: item.quantity } },
          { returnDocument: "after" }
        );
        if (prod && prod.status === "out_of_stock" && prod.stock > 0) {
          await Product.findByIdAndUpdate(item.product, { status: "active" });
        }
      }
    }

    const updatedOrder = await Order.findById(id).populate("subOrders");

    return res.status(200).json({
      success: true,
      message: "Order has been cancelled successfully and product inventory has been restored.",
      order: updatedOrder,
    });
  } catch (error) {
    console.error("cancelOrder error:", error);
    return res.status(500).json({ success: false, message: "Internal server error while cancelling order." });
  }
};

export const getSellerOrders = async (req, res) => {
  try {
    const { status, page, limit } = req.query;
    const query = { seller: req.userId };

    if (status) {
      query.fulfillmentStatus = status;
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const skip = (pageNum - 1) * limitNum;

    const totalSubOrders = await SubOrder.countDocuments(query);
    const subOrders = await SubOrder.find(query)
      .populate("customer", "name email phone")
      .populate("parentOrder", "shippingAddress paymentMethod paymentStatus orderNumber")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum);

    return res.status(200).json({
      success: true,
      total: totalSubOrders,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(totalSubOrders / limitNum) || 1,
      subOrders,
    });
  } catch (error) {
    console.error("getSellerOrders error:", error);
    return res.status(500).json({ success: false, message: "Internal server error while retrieving seller orders." });
  }
};

export const getSellerOrderById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid sub-order ID format." });
    }

    const subOrder = await SubOrder.findById(id)
      .populate("customer", "name email phone")
      .populate("parentOrder", "shippingAddress paymentMethod paymentStatus orderNumber");

    if (!subOrder) {
      return res.status(404).json({ success: false, message: "Sub-order not found." });
    }

    const isOwner = subOrder.seller.toString() === req.userId.toString();
    const isAdmin = req.user.role === "admin";
    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: "Access forbidden. You do not have permission to view this vendor order.",
      });
    }

    return res.status(200).json({
      success: true,
      subOrder,
    });
  } catch (error) {
    console.error("getSellerOrderById error:", error);
    return res.status(500).json({ success: false, message: "Internal server error while fetching seller order." });
  }
};

export const updateSubOrderStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, courierName, trackingNumber, note } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid sub-order ID format." });
    }

    const subOrder = await SubOrder.findById(id);
    if (!subOrder) {
      return res.status(404).json({ success: false, message: "Sub-order not found." });
    }

    const isOwner = subOrder.seller.toString() === req.userId.toString();
    const isAdmin = req.user.role === "admin";
    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: "Access forbidden. You do not own this order.",
      });
    }

    const validTransitions = {
      pending: ["processing", "cancelled"],
      processing: ["shipped", "cancelled"],
      shipped: ["delivered"],
      delivered: [],
      cancelled: [],
    };

    const currentStatus = subOrder.fulfillmentStatus;
    if (!status || !validTransitions[currentStatus]?.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status transition from '${currentStatus}' to '${status}'. Allowed: [${validTransitions[currentStatus]?.join(", ") || "None (terminal state)"}].`,
      });
    }

    const updateFields = { fulfillmentStatus: status };
    if (courierName) updateFields.courierName = courierName.trim();
    if (trackingNumber) updateFields.trackingNumber = trackingNumber.trim();
    if (status === "shipped") updateFields.shippedAt = new Date();
    if (status === "delivered") updateFields.deliveredAt = new Date();
    if (status === "cancelled") updateFields.cancelledAt = new Date();

    const updatedSubOrder = await SubOrder.findOneAndUpdate(
      { _id: id, fulfillmentStatus: currentStatus },
      {
        $set: updateFields,
        $push: {
          statusHistory: {
            status,
            note: note?.trim() || `Status updated to ${status}`,
            timestamp: new Date(),
            updatedBy: req.userId,
          },
        },
      },
      { returnDocument: "after" }
    );

    if (!updatedSubOrder) {
      return res.status(409).json({
        success: false,
        message: "Order status was modified concurrently. Please refresh and try again.",
      });
    }

    if (status === "cancelled") {
      for (const item of updatedSubOrder.items) {
        const prod = await Product.findByIdAndUpdate(
          item.product,
          { $inc: { stock: item.quantity } },
          { returnDocument: "after" }
        );
        if (prod && prod.status === "out_of_stock" && prod.stock > 0) {
          await Product.findByIdAndUpdate(item.product, { status: "active" });
        }
      }
    }

    const parent = await Order.findById(updatedSubOrder.parentOrder).populate("subOrders");
    if (parent && parent.subOrders) {
      const allDelivered = parent.subOrders.every((s) => s.fulfillmentStatus === "delivered");
      const allCancelled = parent.subOrders.every((s) => s.fulfillmentStatus === "cancelled");
      const anyShipped = parent.subOrders.some(
        (s) => s.fulfillmentStatus === "shipped" || s.fulfillmentStatus === "delivered"
      );

      if (allDelivered) {
        parent.orderStatus = "completed";
      } else if (allCancelled) {
        parent.orderStatus = "cancelled";
      } else if (anyShipped) {
        parent.orderStatus = "partially_shipped";
      }
      await parent.save();
    }

    if (status === "shipped" || status === "delivered") {
      const customer = await User.findById(updatedSubOrder.customer);
      if (customer) {
        notifyOrderStatusUpdate(updatedSubOrder, customer, status, {
          courierName: updatedSubOrder.courierName,
          trackingNumber: updatedSubOrder.trackingNumber,
          note,
        });
      }
    }

    return res.status(200).json({
      success: true,
      message: `Order fulfillment status updated to '${status}'.`,
      subOrder: updatedSubOrder,
    });
  } catch (error) {
    console.error("updateSubOrderStatus error:", error);
    return res.status(500).json({ success: false, message: "Internal server error while updating fulfillment status." });
  }
};

export const adminGetOrders = async (req, res) => {
  try {
    const { page, limit, status } = req.query;
    const query = {};

    if (status) query.orderStatus = status;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const skip = (pageNum - 1) * limitNum;

    const totalOrders = await Order.countDocuments(query);
    const orders = await Order.find(query)
      .populate("customer", "name email phone")
      .populate({
        path: "subOrders",
        populate: { path: "seller", select: "name email" },
      })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum);

    return res.status(200).json({
      success: true,
      total: totalOrders,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(totalOrders / limitNum) || 1,
      orders,
    });
  } catch (error) {
    console.error("adminGetOrders error:", error);
    return res.status(500).json({ success: false, message: "Internal server error while fetching admin orders." });
  }
};
