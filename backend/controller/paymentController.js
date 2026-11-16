import mongoose from "mongoose";
import Order from "../model/orderModel.js";
import SubOrder from "../model/subOrderModel.js";
import PaymentTransaction from "../model/paymentTransactionModel.js";
import WebhookEvent from "../model/webhookEventModel.js";
import {
  createRazorpayOrder,
  verifyPaymentSignature,
  verifyWebhookSignature,
} from "../config/razorpay.js";

/**
 * Customer: Create Razorpay Payment Order for an existing Order
 * Endpoint: POST /api/payments/create-order
 * Access: Authenticated Customer (Order Owner)
 * 
 * SECURITY GUARANTEE: Never trusts client-submitted amount.
 * The amount charged is strictly derived from order.totalPrice in MongoDB.
 */
export const createPaymentOrder = async (req, res) => {
  try {
    const { orderId } = req.body;

    if (!orderId || !mongoose.Types.ObjectId.isValid(orderId)) {
      return res.status(400).json({
        success: false,
        message: "A valid orderId is required to initiate payment.",
      });
    }

    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found.",
      });
    }

    // Ownership check: Only order owner or admin can initiate payment
    const isOwner = order.customer.toString() === req.userId.toString();
    const isAdmin = req.user?.role === "admin";
    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: "Access forbidden. You do not own this order.",
      });
    }

    if (order.orderStatus === "cancelled") {
      return res.status(400).json({
        success: false,
        message: "Cannot initiate payment for a cancelled order.",
      });
    }

    if (order.paymentStatus === "paid") {
      return res.status(400).json({
        success: false,
        message: "This order is already fully paid.",
      });
    }

    // Server-side authority: strictly use order.totalPrice
    const amountInINR = order.totalPrice;
    const rzpOrder = await createRazorpayOrder({
      amountInINR,
      receipt: order.orderNumber,
      notes: {
        orderId: order._id.toString(),
        customerId: req.userId.toString(),
        orderNumber: order.orderNumber,
      },
    });

    // Update parent order with Razorpay Order ID
    order.razorpayOrderId = rzpOrder.id;
    order.paymentMethod = "Razorpay";
    await order.save();

    // Create payment transaction audit record
    await PaymentTransaction.create({
      order: order._id,
      customer: order.customer,
      paymentGateway: "razorpay",
      razorpayOrderId: rzpOrder.id,
      amount: amountInINR,
      currency: rzpOrder.currency || "INR",
      status: "created",
      notes: {
        receipt: order.orderNumber,
      },
    });

    return res.status(200).json({
      success: true,
      message: "Razorpay payment order created successfully.",
      razorpayOrderId: rzpOrder.id,
      amount: rzpOrder.amount, // in paise
      amountInINR,
      currency: rzpOrder.currency,
      keyId: process.env.RAZORPAY_KEY_ID || "",
      order: {
        _id: order._id,
        orderNumber: order.orderNumber,
        totalPrice: order.totalPrice,
      },
    });
  } catch (error) {
    console.error("createPaymentOrder error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to create payment order.",
    });
  }
};

/**
 * Customer: Verify Payment Signature after Client Checkout
 * Endpoint: POST /api/payments/verify-signature
 * Access: Authenticated Customer (Order Owner)
 * 
 * Verifies HMAC-SHA256(order_id + "|" + payment_id, secret).
 * Fails closed if secrets are missing.
 * Prevents mismatched order verification and ensures repeated calls remain consistent.
 */
export const verifyPaymentSignatureHandler = async (req, res) => {
  try {
    const { orderId, razorpayOrderId, razorpayPaymentId, razorpaySignature } = req.body;

    if (!orderId || !razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
      return res.status(400).json({
        success: false,
        message: "Missing required payment verification fields: orderId, razorpayOrderId, razorpayPaymentId, razorpaySignature.",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(orderId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid orderId format.",
      });
    }

    const order = await Order.findById(orderId).populate("subOrders");
    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found.",
      });
    }

    // Ownership check
    const isOwner = order.customer.toString() === req.userId.toString();
    const isAdmin = req.user?.role === "admin";
    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: "Access forbidden. You do not own this order.",
      });
    }

    if (order.orderStatus === "cancelled") {
      return res.status(400).json({
        success: false,
        message: "Cannot verify payment for a cancelled order.",
      });
    }

    // Idempotent: If already paid, return consistent success without modifying data
    if (order.paymentStatus === "paid") {
      return res.status(200).json({
        success: true,
        message: "Order is already marked as paid.",
        order,
      });
    }

    // Integrity check: Ensure razorpayOrderId matches this specific order's recorded session
    if (!order.razorpayOrderId || order.razorpayOrderId !== razorpayOrderId) {
      return res.status(400).json({
        success: false,
        message: "Order mismatch: razorpayOrderId does not match this order's payment session.",
      });
    }

    // Fail closed if Razorpay secret is missing
    if (!process.env.RAZORPAY_KEY_SECRET && process.env.NODE_ENV !== "test" && process.env.ALLOW_PAYMENT_SIMULATION !== "true") {
      return res.status(500).json({
        success: false,
        message: "Payment gateway configuration error: Secret key missing on server.",
      });
    }

    // Verify Cryptographic Signature
    const isValidSignature = verifyPaymentSignature({
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
    });

    if (!isValidSignature) {
      // Record failed transaction attempt
      await PaymentTransaction.findOneAndUpdate(
        { razorpayOrderId },
        {
          status: "failed",
          razorpayPaymentId,
          razorpaySignature,
          errorDescription: "Cryptographic signature verification failed (tampered or invalid).",
        },
        { upsert: false }
      );

      order.paymentStatus = "failed";
      order.paymentFailureReason = "Cryptographic signature verification failed.";
      await order.save();

      return res.status(400).json({
        success: false,
        message: "Invalid payment signature. Payment verification failed.",
      });
    }

    // -------------------------------------------------------------
    // SIGNATURE VERIFIED: UPDATE ORDER AND SUB-ORDERS CONSISTENTLY
    // -------------------------------------------------------------
    const paidAt = new Date();
    order.paymentStatus = "paid";
    order.paymentMethod = "Razorpay";
    order.razorpayPaymentId = razorpayPaymentId;
    order.razorpaySignature = razorpaySignature;
    order.paymentDetails = {
      transactionId: razorpayPaymentId,
      paidAt,
    };
    order.paymentFailureReason = "";

    // If order was pending payment, move to processing
    if (order.orderStatus === "pending") {
      order.orderStatus = "processing";
    }

    await order.save();

    // Synchronize vendor sub-orders
    if (order.subOrders && order.subOrders.length > 0) {
      for (const subOrder of order.subOrders) {
        if (subOrder.fulfillmentStatus === "pending") {
          subOrder.fulfillmentStatus = "processing";
          subOrder.statusHistory.push({
            status: "processing",
            note: "Payment verified successfully via Razorpay.",
            timestamp: paidAt,
            updatedBy: req.userId,
          });
          await subOrder.save();
        }
      }
    }

    // Update audit transaction record
    await PaymentTransaction.findOneAndUpdate(
      { razorpayOrderId },
      {
        status: "captured",
        razorpayPaymentId,
        razorpaySignature,
      },
      { upsert: true, returnDocument: "after" }
    );

    return res.status(200).json({
      success: true,
      message: "Payment verified successfully.",
      order,
    });
  } catch (error) {
    console.error("verifyPaymentSignatureHandler error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error while verifying payment signature.",
    });
  }
};

/**
 * Webhook Handler: Razorpay Webhook Event Dispatcher
 * Endpoint: POST /api/payments/webhook
 * Access: Public (Dispatched by Razorpay Webhook Service)
 * 
 * Verifies webhook HMAC-SHA256 signature using exact rawBody.
 * Implements safe idempotency and allows failed processing to be retried.
 */
export const handleRazorpayWebhook = async (req, res) => {
  let webhookRecord = null;
  try {
    const signature = req.headers["x-razorpay-signature"];

    if (!signature) {
      return res.status(400).json({
        success: false,
        message: "Missing 'x-razorpay-signature' header in webhook request.",
      });
    }

    if (!process.env.RAZORPAY_WEBHOOK_SECRET && process.env.NODE_ENV !== "test" && process.env.ALLOW_PAYMENT_SIMULATION !== "true") {
      return res.status(500).json({
        success: false,
        message: "Webhook configuration error: Secret key missing on server.",
      });
    }

    // Raw body verification
    const rawBody = req.rawBody || JSON.stringify(req.body);
    const isValidSignature = verifyWebhookSignature({
      rawBody,
      signature,
    });

    if (!isValidSignature) {
      return res.status(400).json({
        success: false,
        message: "Invalid webhook signature.",
      });
    }

    const { event, payload } = req.body;
    if (!event) {
      return res.status(400).json({
        success: false,
        message: "Invalid webhook payload: missing event field.",
      });
    }

    // Determine unique event ID for idempotency
    const eventId =
      req.headers["x-razorpay-event-id"] ||
      req.body.event_id ||
      req.body.id ||
      `${event}_${payload?.payment?.entity?.id || payload?.order?.entity?.id || Date.now()}`;

    // -------------------------------------------------------------
    // IDEMPOTENCY CHECK & EVENT RECORDING
    // -------------------------------------------------------------
    webhookRecord = await WebhookEvent.findOne({ eventId });

    if (webhookRecord) {
      if (webhookRecord.status === "processed" && webhookRecord.processed) {
        return res.status(200).json({
          success: true,
          message: "Webhook event already processed (idempotent).",
          eventId,
        });
      }
      // If previous processing failed, increment attempts and retry
      webhookRecord.attempts += 1;
      webhookRecord.status = "processing";
      await webhookRecord.save();
    } else {
      // Record initial event as processing (NOT yet processed)
      try {
        webhookRecord = await WebhookEvent.create({
          eventId,
          event,
          paymentId: payload?.payment?.entity?.id || "",
          orderId: payload?.payment?.entity?.order_id || payload?.order?.entity?.id || "",
          payload: req.body,
          status: "processing",
          processed: false,
          attempts: 1,
        });
      } catch (err) {
        if (err.code === 11000) {
          return res.status(200).json({
            success: true,
            message: "Webhook event already processed (idempotent).",
            eventId,
          });
        }
        throw err;
      }
    }

    // -------------------------------------------------------------
    // BUSINESS OPERATIONS: PROCESS WEBHOOK EVENTS
    // -------------------------------------------------------------
    const paymentEntity = payload?.payment?.entity;
    const rzpOrderId = paymentEntity?.order_id || payload?.order?.entity?.id;

    if (event === "payment.captured" || event === "order.paid") {
      if (rzpOrderId) {
        const order = await Order.findOne({ razorpayOrderId: rzpOrderId }).populate("subOrders");
        if (order) {
          if (order.paymentStatus !== "paid") {
            const paidAt = new Date();
            order.paymentStatus = "paid";
            order.paymentMethod = "Razorpay";
            if (paymentEntity?.id) {
              order.razorpayPaymentId = paymentEntity.id;
              order.paymentDetails.transactionId = paymentEntity.id;
            }
            order.paymentDetails.paidAt = paidAt;
            if (order.orderStatus === "pending") {
              order.orderStatus = "processing";
            }
            order.paymentFailureReason = "";
            await order.save();

            // Synchronize sub-orders
            if (order.subOrders && order.subOrders.length > 0) {
              for (const subOrder of order.subOrders) {
                if (subOrder.fulfillmentStatus === "pending") {
                  subOrder.fulfillmentStatus = "processing";
                  subOrder.statusHistory.push({
                    status: "processing",
                    note: "Payment captured via Razorpay webhook.",
                    timestamp: paidAt,
                  });
                  await subOrder.save();
                }
              }
            }

            // Record transaction
            await PaymentTransaction.findOneAndUpdate(
              { razorpayOrderId: rzpOrderId },
              {
                status: "captured",
                razorpayPaymentId: paymentEntity?.id || "",
                method: paymentEntity?.method || "",
                bank: paymentEntity?.bank || "",
                wallet: paymentEntity?.wallet || "",
                vpa: paymentEntity?.vpa || "",
              },
              { upsert: true }
            );
          }
        }
      }
    } else if (event === "payment.failed") {
      if (rzpOrderId) {
        const order = await Order.findOne({ razorpayOrderId: rzpOrderId });
        if (order && order.paymentStatus !== "paid") {
          const reason =
            paymentEntity?.error_description ||
            paymentEntity?.error_reason ||
            "Payment failed at payment gateway";
          order.paymentStatus = "failed";
          order.paymentFailureReason = reason;
          await order.save();

          await PaymentTransaction.findOneAndUpdate(
            { razorpayOrderId: rzpOrderId },
            {
              status: "failed",
              razorpayPaymentId: paymentEntity?.id || "",
              errorCode: paymentEntity?.error_code || "",
              errorDescription: reason,
            },
            { upsert: true }
          );
        }
      }
    }

    // -------------------------------------------------------------
    // MARK COMPLETED ONLY AFTER OPERATIONS SUCCEED
    // -------------------------------------------------------------
    webhookRecord.status = "processed";
    webhookRecord.processed = true;
    webhookRecord.processedAt = new Date();
    webhookRecord.lastError = "";
    await webhookRecord.save();

    return res.status(200).json({
      success: true,
      message: "Webhook event processed successfully.",
      event,
      eventId,
    });
  } catch (error) {
    console.error("handleRazorpayWebhook error:", error);
    // If we have a webhook record, record failure so it can be retried safely
    if (webhookRecord) {
      webhookRecord.status = "failed";
      webhookRecord.processed = false;
      webhookRecord.lastError = error.message;
      await webhookRecord.save().catch(() => {});
    }
    return res.status(500).json({
      success: false,
      message: "Internal server error while processing webhook.",
    });
  }
};

/**
 * Customer / Admin: Get Payment Status and Audit Trail for an Order
 * Endpoint: GET /api/payments/status/:orderId
 * Access: Order Owner (Customer) or Admin
 */
export const getPaymentStatus = async (req, res) => {
  try {
    const { orderId } = req.params;

    if (!orderId || !mongoose.Types.ObjectId.isValid(orderId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order ID format.",
      });
    }

    const order = await Order.findById(orderId).select(
      "orderNumber paymentMethod paymentStatus paymentDetails razorpayOrderId razorpayPaymentId paymentFailureReason totalPrice orderStatus customer"
    );

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found.",
      });
    }

    // Ownership check
    const isOwner = order.customer.toString() === req.userId.toString();
    const isAdmin = req.user?.role === "admin";
    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: "Access forbidden. You do not own this order.",
      });
    }

    const transactions = await PaymentTransaction.find({ order: order._id }).sort({
      createdAt: -1,
    });

    return res.status(200).json({
      success: true,
      order: {
        _id: order._id,
        orderNumber: order.orderNumber,
        totalPrice: order.totalPrice,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        paymentDetails: order.paymentDetails,
        razorpayOrderId: order.razorpayOrderId,
        razorpayPaymentId: order.razorpayPaymentId,
        paymentFailureReason: order.paymentFailureReason,
        orderStatus: order.orderStatus,
      },
      transactions,
    });
  } catch (error) {
    console.error("getPaymentStatus error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error while fetching payment status.",
    });
  }
};
