import Razorpay from "razorpay";
import crypto from "crypto";

let razorpayClient = null;

/**
 * Checks whether payment simulation is explicitly enabled.
 * Simulation is ONLY permitted when explicitly enabled via environment variable
 * or when executing inside the automated test environment (NODE_ENV === "test").
 * In production, it fails closed if real credentials are not configured.
 */
export const isSimulationAllowed = () => {
  return (
    process.env.ALLOW_PAYMENT_SIMULATION === "true" ||
    process.env.NODE_ENV === "test"
  );
};

/**
 * Returns a cached Razorpay client instance.
 * Throws an explicit error if credentials are missing and simulation is not allowed.
 */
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

  if (!razorpayClient && key_id && key_secret) {
    razorpayClient = new Razorpay({
      key_id,
      key_secret,
    });
  }
  return razorpayClient;
};

/**
 * Creates a Razorpay Order
 * Enforces server-side amount calculation strictly in paise (1 INR = 100 paise).
 * Supports both legitimate Razorpay test keys (rzp_test_*) and live keys (rzp_live_*).
 * Never silently falls back to simulated payment when live Razorpay API fails.
 */
export const createRazorpayOrder = async ({ amountInINR, receipt, notes = {} }) => {
  const amountInPaise = Math.round(Number(amountInINR) * 100);

  if (isNaN(amountInPaise) || amountInPaise < 100) {
    throw new Error("Invalid order amount. Amount must be at least ₹1.00 (100 paise)");
  }

  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  const hasLegitKeys =
    Boolean(keyId) &&
    Boolean(keySecret) &&
    (keyId.startsWith("rzp_test_") || keyId.startsWith("rzp_live_"));

  if (hasLegitKeys) {
    // When legitimate credentials are provided, always call the real Razorpay API.
    // If it fails, do NOT silently fall back to simulation - throw real error.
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
      console.error("Razorpay API order creation failed:", err.message);
      // In explicit test mode only, allow simulation if gateway is unreachable (e.g. offline tests)
      if (isSimulationAllowed()) {
        console.warn("Test mode: simulating order creation following gateway error:", err.message);
      } else {
        throw new Error(`Razorpay gateway order creation failed: ${err.message}`);
      }
    }
  }

  // Simulation is only allowed when explicitly configured for test environments
  if (!isSimulationAllowed()) {
    throw new Error(
      "Payment gateway is not configured for production. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET."
    );
  }

  // Controlled deterministic simulation for explicit test mode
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

/**
 * Verifies Razorpay payment signature from client checkout
 * Formula: HMAC-SHA256(order_id + "|" + payment_id, secret)
 * Uses constant-time buffer comparison to prevent timing attacks.
 * Fails closed if secrets are missing.
 */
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

/**
 * Verifies Razorpay webhook signature
 * Formula: HMAC-SHA256(rawBody, webhookSecret)
 * Uses constant-time buffer comparison to prevent timing attacks.
 * Fails closed if secrets are missing.
 */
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
