import nodemailer from "nodemailer";
import { templates } from "./emailTemplates.js";

const MAX_LOG_ENTRIES = 100;
const notificationLogs = [];

const deduplicationCache = new Map();
const DEDUP_TTL_MS = 10 * 60 * 1000;

function cleanupDedupCache() {
  const now = Date.now();
  for (const [key, timestamp] of deduplicationCache.entries()) {
    if (now - timestamp > DEDUP_TTL_MS) {
      deduplicationCache.delete(key);
    }
  }
}

let transporterInstance = null;

export function getTransporter() {
  if (transporterInstance) {
    return transporterInstance;
  }

  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;

  if (process.env.NODE_ENV === "test" || !SMTP_HOST) {
    transporterInstance = nodemailer.createTransport({
      jsonTransport: true,
    });
  } else {
    transporterInstance = nodemailer.createTransport({
      host: SMTP_HOST,
      port: Number(SMTP_PORT) || 587,
      secure: Number(SMTP_PORT) === 465,
      auth: {
        user: SMTP_USER,
        pass: SMTP_PASS,
      },
    });
  }

  return transporterInstance;
}

function recordLog(entry) {
  notificationLogs.unshift({
    id: `notif_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    timestamp: new Date().toISOString(),
    ...entry,
  });

  if (notificationLogs.length > MAX_LOG_ENTRIES) {
    notificationLogs.pop();
  }
}

export async function sendEmail({
  to,
  templateName,
  data,
  deduplicationKey,
  maxRetries = 3,
}) {
  if (!to) {
    console.warn(`[EmailService] Attempted to send email with no recipient for template: ${templateName}`);
    return false;
  }

  if (deduplicationKey) {
    cleanupDedupCache();
    if (deduplicationCache.has(deduplicationKey)) {
      console.log(`[EmailService] Deduplication match for key '${deduplicationKey}'. Skipping duplicate email.`);
      recordLog({
        to,
        templateName,
        status: "skipped_duplicate",
        deduplicationKey,
      });
      return true;
    }
    deduplicationCache.set(deduplicationKey, Date.now());
  }

  const templateFn = templates[templateName];
  if (!templateFn) {
    console.error(`[EmailService] Unknown email template: ${templateName}`);
    recordLog({
      to,
      templateName,
      status: "error_invalid_template",
    });
    return false;
  }

  const rendered = templateFn(data || {});
  const fromAddress = process.env.SMTP_FROM || '"OneCart Marketplace" <no-reply@onecart.com>';

  const mailOptions = {
    from: fromAddress,
    to,
    subject: rendered.subject,
    text: rendered.text,
    html: rendered.html,
  };

  const transporter = getTransporter();

  let attempt = 0;
  while (attempt < maxRetries) {
    attempt++;
    try {
      const info = await transporter.sendMail(mailOptions);
      recordLog({
        to,
        templateName,
        subject: rendered.subject,
        status: "delivered",
        attempt,
        messageId: info.messageId,
      });
      return true;
    } catch (err) {
      console.error(`[EmailService] Attempt ${attempt}/${maxRetries} failed for ${to} (${templateName}):`, err.message);
      if (attempt >= maxRetries) {
        recordLog({
          to,
          templateName,
          subject: rendered.subject,
          status: "failed",
          attempt,
          error: err.message,
        });
        return false;
      }
      await new Promise((resolve) => setTimeout(resolve, attempt * 300));
    }
  }

  return false;
}

export function sendEmailAsync(options) {
  setImmediate(() => {
    sendEmail(options).catch((err) => {
      console.error("[EmailService] Unhandled error during asynchronous email dispatch:", err);
    });
  });
}

export const notifyCustomerRegistration = (user) => {
  sendEmailAsync({
    to: user.email,
    templateName: "customerRegistration",
    data: {
      name: user.name,
      email: user.email,
      portalUrl: process.env.FRONTEND_URL || "http://localhost:5173",
    },
    deduplicationKey: `reg_${user._id || user.email}`,
  });
};

export const notifySellerApplicationSubmitted = (sellerProfile, user) => {
  const recipient = sellerProfile.businessEmail || user.email;
  sendEmailAsync({
    to: recipient,
    templateName: "sellerApplicationSubmitted",
    data: {
      name: user.name,
      storeName: sellerProfile.storeName,
      businessEmail: recipient,
    },
    deduplicationKey: `seller_apply_${sellerProfile._id}_${sellerProfile.updatedAt ? new Date(sellerProfile.updatedAt).getTime() : Date.now()}`,
  });
};

export const notifySellerStatusDecision = (sellerProfile, user, status, reason = "") => {
  const recipient = sellerProfile.businessEmail || user.email;
  const isApproved = status === "approved";
  const templateName = isApproved ? "sellerApproval" : "sellerRejection";

  sendEmailAsync({
    to: recipient,
    templateName,
    data: {
      name: user.name,
      storeName: sellerProfile.storeName,
      reason,
      loginUrl: (process.env.FRONTEND_URL || "http://localhost:5173") + "/seller/dashboard",
    },
    deduplicationKey: `seller_decision_${sellerProfile._id}_${status}`,
  });
};

export const notifyOrderPlacement = (order, customer, items) => {
  if (!customer?.email) return;

  sendEmailAsync({
    to: customer.email,
    templateName: "orderPlaced",
    data: {
      customerName: customer.name || "Valued Customer",
      orderNumber: order.orderNumber,
      items: items || [],
      totalPrice: order.totalPrice,
      shippingAddress: order.shippingAddress,
      trackingUrl: (process.env.FRONTEND_URL || "http://localhost:5173") + "/orders",
    },
    deduplicationKey: `order_placed_${order._id}`,
  });
};

export const notifyPaymentConfirmation = (order, customer, paymentDetails = {}) => {
  if (!customer?.email) return;

  sendEmailAsync({
    to: customer.email,
    templateName: "paymentConfirmed",
    data: {
      customerName: customer.name || "Valued Customer",
      orderNumber: order.orderNumber,
      transactionId: paymentDetails.transactionId || order.razorpayPaymentId,
      paymentMethod: order.paymentMethod,
      amountPaid: order.totalPrice,
    },
    deduplicationKey: `pay_confirm_${order._id}`,
  });
};

export const notifyOrderStatusUpdate = (subOrder, customer, status, options = {}) => {
  if (!customer?.email) return;

  sendEmailAsync({
    to: customer.email,
    templateName: "orderStatusUpdated",
    data: {
      customerName: customer.name || "Customer",
      orderNumber: subOrder.subOrderNumber || "Sub-Order",
      status,
      courierName: options.courierName || subOrder.courierName,
      trackingNumber: options.trackingNumber || subOrder.trackingNumber,
      note: options.note,
    },
    deduplicationKey: `order_status_${subOrder._id}_${status}`,
  });
};

export const notifyPasswordReset = (user, resetToken) => {
  const resetUrl = `${process.env.FRONTEND_URL || "http://localhost:5173"}/reset-password/${resetToken}`;
  sendEmailAsync({
    to: user.email,
    templateName: "passwordReset",
    data: {
      name: user.name,
      resetUrl,
      expiresInMinutes: 15,
    },
    deduplicationKey: `pwd_reset_${user._id}_${Date.now()}`,
  });
};

export function getNotificationLogs() {
  return [...notificationLogs];
}

export function clearNotificationLogs() {
  notificationLogs.length = 0;
  deduplicationCache.clear();
}
