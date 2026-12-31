import Razorpay from "razorpay";
import crypto from "crypto";

let razorpayClient = null;
let cachedCredentialsKey = null;

export const isSimulationAllowed = () => {
  return (
    process.env.ALLOW_PAYMENT_SIMULATION === "true" ||
    process.env.NODE_ENV === "test"
  );
};

export const getRazorpayInstance = () => {
  const key_id = process.env.RAZORPAY_KEY_ID;
  const key_secret = process.env.RAZORPAY_KEY_SECRET;

  if (!key_id || !key_secret) {
    if (!isSimulationAllowed()) {
      throw new Error(
        "Razorpay credentials (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET) are not configured. Payment gateway is unavailable."
      );
    }
  }

  if (key_id && key_secret) {
    const credsKey = `${key_id}:${key_secret}`;
    if (!razorpayClient || cachedCredentialsKey !== credsKey) {
      razorpayClient = new Razorpay({
        key_id,
        key_secret,
      });
      cachedCredentialsKey = credsKey;
    }
  }
  return razorpayClient;
};

export const createRazorpayOrder = async ({ amountInINR, receipt, notes = {} }) => {
  const amountInPaise = Math.round(Number(amountInINR) * 100);

  if (!Number.isInteger(amountInPaise) || amountInPaise < 100) {
    throw new Error("Invalid order amount. Amount must be at least ₹1.00 (100 paise)");
  }

  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  const hasLegitKeys =
    Boolean(keyId) &&
    Boolean(keySecret) &&
    (keyId.startsWith("rzp_test_") || keyId.startsWith("rzp_live_"));

  if (hasLegitKeys) {
    try {
      const client = getRazorpayInstance();
      const rzpOrder = await client.orders.create({
        amount: amountInPaise,
        currency: "INR",
        receipt: receipt.toString().slice(0, 40),
        notes,
      });
      return rzpOrder;
    } catch (err) {
      const errMsg = err?.error?.description || err?.message || "Unknown Razorpay gateway error";
      console.error("Razorpay API order creation failed:", errMsg);
      if (isSimulationAllowed()) {
        console.warn("Test mode: simulating order creation following gateway error:", errMsg);
      } else {
        throw new Error(`Razorpay gateway order creation failed: ${errMsg}`);
      }
    }
  }

  if (!isSimulationAllowed()) {
    throw new Error(
      "Payment gateway is not configured for production. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET."
    );
  }

  const simulatedId = `order_${crypto.randomBytes(12).toString("hex")}`;
  return {
    id: simulatedId,
    entity: "order",
    amount: amountInPaise,
    amount_paid: 0,
    amount_due: amountInPaise,
    currency: "INR",
    receipt: receipt.toString(),
    status: "created",
    attempts: 0,
    notes,
    created_at: Math.floor(Date.now() / 1000),
  };
};

export const verifyPaymentSignature = ({
  razorpayOrderId,
  razorpayPaymentId,
  razorpaySignature,
  secret = null,
}) => {
  if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
    return false;
  }

  const effectiveSecret = secret || process.env.RAZORPAY_KEY_SECRET;

  if (!effectiveSecret) {
    console.error("Payment signature verification failed: RAZORPAY_KEY_SECRET is not configured.");
    return false;
  }

  const payload = `${razorpayOrderId}|${razorpayPaymentId}`;
  const expectedSignature = crypto
    .createHmac("sha256", effectiveSecret)
    .update(payload)
    .digest("hex");

  try {
    const expectedBuffer = Buffer.from(expectedSignature, "utf8");
    const actualBuffer = Buffer.from(razorpaySignature, "utf8");

    if (expectedBuffer.length !== actualBuffer.length) {
      return false;
    }

    return crypto.timingSafeEqual(expectedBuffer, actualBuffer);
  } catch (e) {
    return false;
  }
};

export const verifyWebhookSignature = ({
  rawBody,
  signature,
  secret = null,
}) => {
  if (!rawBody || !signature) {
    return false;
  }

  const effectiveSecret = secret || process.env.RAZORPAY_WEBHOOK_SECRET;

  if (!effectiveSecret) {
    console.error("Webhook signature verification failed: RAZORPAY_WEBHOOK_SECRET is not configured.");
    return false;
  }

  const payload = typeof rawBody === "string" ? rawBody : JSON.stringify(rawBody);
  const expectedSignature = crypto
    .createHmac("sha256", effectiveSecret)
    .update(payload)
    .digest("hex");

  try {
    const expectedBuffer = Buffer.from(expectedSignature, "utf8");
    const actualBuffer = Buffer.from(signature, "utf8");

    if (expectedBuffer.length !== actualBuffer.length) {
      return false;
    }

    return crypto.timingSafeEqual(expectedBuffer, actualBuffer);
  } catch (e) {
    return false;
  }
};
