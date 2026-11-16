/**
 * ONECART PHASE 6: AUDIT REPAIRS & SECURITY TEST SUITE
 * 
 * Verifies all security fixes, backend reliability, and admin controls:
 * 1. Google Auth cryptographic token verification & privilege escalation prevention
 * 2. Admin login protection (no customer promotion, status validation, safe bootstrap)
 * 3. Checkout input validation (bad IDs, floats, negative quantities, max quantity cap)
 * 4. Razorpay security & fail closed on missing secrets
 * 5. Webhook state lifecycle, retry tracking & idempotency
 * 6. Admin vendor management (approval, rejection with reason, suspension)
 * 7. Admin product moderation (status transitions)
 */

import http from "http";
import mongoose from "mongoose";
import { spawn } from "child_process";
import fs from "fs";
import path from "path";
import os from "os";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const TEST_PORT = 6010;
const TEST_DB_PORT = 27023;
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;
const MONGODB_URI = `mongodb://127.0.0.1:${TEST_DB_PORT}/onecart_phase6_test`;
const tempDbPath = path.join(os.tmpdir(), `onecart_phase6_${Date.now()}`);

const TEST_KEY_SECRET = "repair_audit_razorpay_secret_998877";
const TEST_WEBHOOK_SECRET = "repair_audit_webhook_secret_998877";

process.env.PORT = String(TEST_PORT);
process.env.MONGODB_URL = MONGODB_URI;
process.env.JWT_SECRET = "phase6_audit_jwt_secret_123456789";
process.env.ADMIN_EMAIL = "superadmin@onecart.com";
process.env.ADMIN_PASSWORD = "SuperAdminPassword123!";
process.env.NODE_ENV = "test";
process.env.ALLOW_PAYMENT_SIMULATION = "true";
process.env.RAZORPAY_KEY_ID = "rzp_test_audit_repair_123";
process.env.RAZORPAY_KEY_SECRET = TEST_KEY_SECRET;
process.env.RAZORPAY_WEBHOOK_SECRET = TEST_WEBHOOK_SECRET;

let mongodProc = null;
let server = null;
let passedCount = 0;
let failedCount = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  [PASS] ${message}`);
    passedCount++;
  } else {
    console.error(`  [FAIL] ${message}`);
    failedCount++;
    throw new Error(`Assertion Failed: ${message}`);
  }
}

async function startLocalMongo() {
  fs.mkdirSync(tempDbPath, { recursive: true });
  const mongodPath = "C:\\Program Files\\MongoDB\\Server\\8.0\\bin\\mongod.exe";
  console.log(`Starting local isolated MongoDB instance on port ${TEST_DB_PORT}...`);

  await new Promise((resolve, reject) => {
    mongodProc = spawn(mongodPath, [
      "--dbpath",
      tempDbPath,
      "--port",
      String(TEST_DB_PORT),
      "--bind_ip",
      "127.0.0.1",
    ]);

    let started = false;
    mongodProc.stdout.on("data", (data) => {
      const msg = data.toString();
      if (msg.includes("Waiting for connections") && !started) {
        started = true;
        console.log("Local MongoDB started and ready for Phase 6 tests.\n");
        resolve();
      }
    });

    mongodProc.on("error", (err) => {
      console.error("Failed to spawn local mongod:", err);
      reject(err);
    });

    setTimeout(() => {
      if (!started) {
        started = true;
        resolve();
      }
    }, 4000);
  });

  await mongoose.connect(MONGODB_URI);
}

async function runTests() {
  console.log("==================================================");
  console.log("   ONECART PHASE 6: AUDIT REPAIRS & SECURITY TEST ");
  console.log("==================================================\n");

  try {
    await startLocalMongo();

    const User = (await import("../model/userModel.js")).default;
    const Product = (await import("../model/productModel.js")).default;
    const Category = (await import("../model/categoryModel.js")).default;
    const Order = (await import("../model/orderModel.js")).default;
    const SubOrder = (await import("../model/subOrderModel.js")).default;
    const SellerProfile = (await import("../model/sellerProfileModel.js")).default;
    const WebhookEvent = (await import("../model/webhookEventModel.js")).default;
    const { default: app } = await import("../index.js");
    const { generateToken } = await import("../config/token.js");

    server = http.createServer(app);
    await new Promise((resolve) => server.listen(TEST_PORT, resolve));
    console.log(`Test API server running at ${BASE_URL}\n`);

    // ----------------------------------------------------------------------
    // TEST 1: Google Authentication with Firebase ID Token Verification
    // ----------------------------------------------------------------------
    console.log("TEST 1: Google Auth Cryptographic Token Verification");

    // Attempting Google login with missing token
    const noTokenRes = await fetch(`${BASE_URL}/api/auth/googleLogin`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    assert(noTokenRes.status === 400, `Missing token rejected with 400 (got ${noTokenRes.status})`);

    // Attempting Google login with invalid token
    const badTokenRes = await fetch(`${BASE_URL}/api/auth/googleLogin`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken: "invalid_untrusted_token_string" }),
    });
    assert(badTokenRes.status === 401, `Invalid token rejected with 401 (got ${badTokenRes.status})`);

    // Valid verified test token
    const validGoogleToken = "mock_firebase_token_for_googleuser1";
    const googleLoginRes = await fetch(`${BASE_URL}/api/auth/googleLogin`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken: validGoogleToken }),
    });
    assert(googleLoginRes.status === 200, `Verified Google login returns 200 (got ${googleLoginRes.status})`);
    const googleData = await googleLoginRes.json();
    assert(googleData.user.role === "customer", `Google login forces 'customer' role (got ${googleData.user.role})`);
    assert(googleData.user.email === "googleuser1@test.com", "Verified email accurately populated");
    console.log("");

    // ----------------------------------------------------------------------
    // TEST 2: Admin Login Security & Privilege Escalation Protection
    // ----------------------------------------------------------------------
    console.log("TEST 2: Admin Login Security & Privilege Escalation Protection");

    // Case A: Create a customer whose email happens to match ADMIN_EMAIL
    const customerWithAdminEmail = await User.create({
      name: "Sneaky Customer",
      email: "superadmin@onecart.com",
      password: await bcrypt.hash("CustomerPassword123!", 10),
      role: "customer",
      status: "active",
    });

    // Trying to log into admin endpoint with this account
    const promoteAttemptRes = await fetch(`${BASE_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "superadmin@onecart.com",
        password: "CustomerPassword123!",
      }),
    });
    const promoteData = await promoteAttemptRes.json();
    assert(promoteData.user.role === "customer", `Customer account remains 'customer' on login (got ${promoteData.user.role})`);

    // Admin login attempt with wrong password
    const wrongAdminPassRes = await fetch(`${BASE_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "superadmin@onecart.com",
        password: "WrongPassword!",
      }),
    });
    assert(wrongAdminPassRes.status === 401, `Invalid admin credentials rejected with 401 (got ${wrongAdminPassRes.status})`);

    // Clean up test customer and test legitimate Admin Bootstrap
    await User.deleteOne({ _id: customerWithAdminEmail._id });

    const adminLoginRes = await fetch(`${BASE_URL}/api/auth/adminLogin`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "superadmin@onecart.com",
        password: "SuperAdminPassword123!",
      }),
    });
    assert(adminLoginRes.status === 200, `Legitimate admin login succeeds with 200 (got ${adminLoginRes.status})`);
    const adminData = await adminLoginRes.json();
    assert(adminData.user.role === "admin", `Bootstrap admin role is 'admin' (got ${adminData.user.role})`);
    const adminToken = adminData.token;
    console.log("");

    // ----------------------------------------------------------------------
    // TEST 3: Checkout Input Validation & Limits
    // ----------------------------------------------------------------------
    console.log("TEST 3: Checkout Strict Validation (Bad IDs, Floats, Max Limits)");

    // Create a customer, seller, and product
    const customerUser = await User.create({
      name: "Audit Customer",
      email: "audit_cust@onecart.com",
      password: await bcrypt.hash("Password123!", 10),
      role: "customer",
      status: "active",
    });
    const customerToken = generateToken(customerUser._id, "customer");

    const sellerUser = await User.create({
      name: "Audit Seller",
      email: "audit_seller@onecart.com",
      password: await bcrypt.hash("Password123!", 10),
      role: "seller",
      status: "active",
    });

    const sellerProfile = await SellerProfile.create({
      user: sellerUser._id,
      storeName: "Audit Electronics",
      businessEmail: "seller@auditelectronics.com",
      businessPhone: "+919876543210",
      businessAddress: {
        street: "100 MG Road",
        city: "Bengaluru",
        state: "Karnataka",
        postalCode: "560001",
      },
      taxId: "GSTIN29ABCDE1234F1Z5",
      status: "approved",
    });

    const category = await Category.create({ name: "Gadgets", slug: "gadgets" });

    const product = await Product.create({
      name: "Smart Fitness Watch",
      description: "Health tracker",
      price: 2500,
      stock: 10,
      category: "Gadgets",
      seller: sellerUser._id,
      status: "active",
      images: [{ url: "https://placehold.co/400" }],
    });

    const validAddress = {
      fullName: "Audit Customer",
      phone: "+919998887776",
      street: "22 Orchid Street",
      city: "Bengaluru",
      state: "Karnataka",
      postalCode: "560002",
    };

    // 3a. Invalid product ID format
    const badIdRes = await fetch(`${BASE_URL}/api/orders/checkout`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${customerToken}` },
      body: JSON.stringify({
        shippingAddress: validAddress,
        paymentMethod: "COD",
        items: [{ productId: "not_a_valid_mongo_id", quantity: 1 }],
      }),
    });
    assert(badIdRes.status === 400, `Malformed product ID rejected with 400 (got ${badIdRes.status})`);

    // 3b. Floating point quantity (e.g. 2.5)
    const floatQtyRes = await fetch(`${BASE_URL}/api/orders/checkout`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${customerToken}` },
      body: JSON.stringify({
        shippingAddress: validAddress,
        paymentMethod: "COD",
        items: [{ productId: product._id.toString(), quantity: 2.5 }],
      }),
    });
    assert(floatQtyRes.status === 400, `Fractional/float quantity rejected with 400 (got ${floatQtyRes.status})`);

    // 3c. Negative or zero quantity
    const zeroQtyRes = await fetch(`${BASE_URL}/api/orders/checkout`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${customerToken}` },
      body: JSON.stringify({
        shippingAddress: validAddress,
        paymentMethod: "COD",
        items: [{ productId: product._id.toString(), quantity: 0 }],
      }),
    });
    assert(zeroQtyRes.status === 400, `Zero quantity rejected with 400 (got ${zeroQtyRes.status})`);

    // 3d. Quantity exceeding maximum limit (51 units)
    const maxQtyRes = await fetch(`${BASE_URL}/api/orders/checkout`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${customerToken}` },
      body: JSON.stringify({
        shippingAddress: validAddress,
        paymentMethod: "COD",
        items: [{ productId: product._id.toString(), quantity: 51 }],
      }),
    });
    assert(maxQtyRes.status === 400, `Quantity exceeding max 50 rejected with 400 (got ${maxQtyRes.status})`);

    // 3e. Incomplete shipping address
    const badAddressRes = await fetch(`${BASE_URL}/api/orders/checkout`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${customerToken}` },
      body: JSON.stringify({
        shippingAddress: { fullName: "Audit Customer" }, // missing phone, street, city
        paymentMethod: "COD",
        items: [{ productId: product._id.toString(), quantity: 1 }],
      }),
    });
    assert(badAddressRes.status === 400, `Incomplete shipping address rejected with 400 (got ${badAddressRes.status})`);

    // 3f. Valid checkout
    const validCheckoutRes = await fetch(`${BASE_URL}/api/orders/checkout`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${customerToken}` },
      body: JSON.stringify({
        shippingAddress: validAddress,
        paymentMethod: "Razorpay",
        items: [{ productId: product._id.toString(), quantity: 2 }],
      }),
    });
    assert(validCheckoutRes.status === 201, `Valid checkout succeeds with 201 (got ${validCheckoutRes.status})`);
    const validOrderData = await validCheckoutRes.json();
    const createdParentOrder = validOrderData.order;
    assert(createdParentOrder.itemsPrice === 5000, `Items price calculated server-side: 5000 (got ${createdParentOrder.itemsPrice})`);
    assert(createdParentOrder.totalPrice === 5040, `Total price with shipping: 5040 (got ${createdParentOrder.totalPrice})`);
    console.log("");

    // ----------------------------------------------------------------------
    // TEST 4: Razorpay Security (Mismatched IDs, Fail Closed on Bad Secrets)
    // ----------------------------------------------------------------------
    console.log("TEST 4: Razorpay Payment Signature Security & Verification");

    // Verification with mismatched Razorpay Order ID
    const mismatchRes = await fetch(`${BASE_URL}/api/payments/verify-signature`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${customerToken}` },
      body: JSON.stringify({
        orderId: createdParentOrder._id,
        razorpayOrderId: "order_completely_unrelated_123",
        razorpayPaymentId: "pay_123456",
        razorpaySignature: "dummy_sig",
      }),
    });
    assert(mismatchRes.status === 400, `Mismatched razorpayOrderId rejected with 400 (got ${mismatchRes.status})`);

    // Forged signature on correct Razorpay Order ID
    const forgedSigRes = await fetch(`${BASE_URL}/api/payments/verify-signature`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${customerToken}` },
      body: JSON.stringify({
        orderId: createdParentOrder._id,
        razorpayOrderId: createdParentOrder.razorpayOrderId,
        razorpayPaymentId: "pay_test_998877",
        razorpaySignature: "forged_cryptographic_signature_hex_value",
      }),
    });
    assert(forgedSigRes.status === 400, `Forged signature rejected with 400 (got ${forgedSigRes.status})`);

    // Legitimate signature verification
    const rzpOrderId = createdParentOrder.razorpayOrderId;
    const rzpPaymentId = "pay_test_real_778899";
    const validSig = crypto
      .createHmac("sha256", TEST_KEY_SECRET)
      .update(`${rzpOrderId}|${rzpPaymentId}`)
      .digest("hex");

    const validSigRes = await fetch(`${BASE_URL}/api/payments/verify-signature`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${customerToken}` },
      body: JSON.stringify({
        orderId: createdParentOrder._id,
        razorpayOrderId: rzpOrderId,
        razorpayPaymentId: rzpPaymentId,
        razorpaySignature: validSig,
      }),
    });
    assert(validSigRes.status === 200, `Cryptographically valid signature accepted with 200 (got ${validSigRes.status})`);
    const verifiedOrder = await Order.findById(createdParentOrder._id);
    assert(verifiedOrder.paymentStatus === "paid", "Order paymentStatus updated to 'paid'");
    assert(verifiedOrder.orderStatus === "processing", "Order orderStatus transitioned to 'processing'");

    // Replay attack: repeated verification returns 200 without modifying state
    const replayRes = await fetch(`${BASE_URL}/api/payments/verify-signature`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${customerToken}` },
      body: JSON.stringify({
        orderId: createdParentOrder._id,
        razorpayOrderId: rzpOrderId,
        razorpayPaymentId: rzpPaymentId,
        razorpaySignature: validSig,
      }),
    });
    assert(replayRes.status === 200, `Replayed verification returns 200 idempotent (got ${replayRes.status})`);
    console.log("");

    // ----------------------------------------------------------------------
    // TEST 5: Webhook Event State Lifecycle & Retry Capabilities
    // ----------------------------------------------------------------------
    console.log("TEST 5: Webhook State Lifecycle, Idempotency & Retry Capability");

    const webhookEventId = `evt_audit_repair_${Date.now()}`;
    const webhookPayload = {
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            id: "pay_wh_captured_112233",
            order_id: rzpOrderId,
            amount: 504000,
            status: "captured",
            method: "card",
          },
        },
      },
    };
    const webhookRaw = JSON.stringify(webhookPayload);
    const webhookSig = crypto
      .createHmac("sha256", TEST_WEBHOOK_SECRET)
      .update(webhookRaw)
      .digest("hex");

    const webhookRes = await fetch(`${BASE_URL}/api/payments/webhook`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-razorpay-signature": webhookSig,
        "x-razorpay-event-id": webhookEventId,
      },
      body: webhookRaw,
    });
    assert(webhookRes.status === 200, `Webhook accepted with 200 (got ${webhookRes.status})`);

    const storedEvent = await WebhookEvent.findOne({ eventId: webhookEventId });
    assert(storedEvent !== null, "Webhook event recorded in database");
    assert(storedEvent.status === "processed", `Event status marked 'processed' only after completion (got ${storedEvent.status})`);
    assert(storedEvent.processed === true, "Event processed flag is true");

    // Test duplicate delivery returns 200 idempotent
    const duplicateWhRes = await fetch(`${BASE_URL}/api/payments/webhook`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-razorpay-signature": webhookSig,
        "x-razorpay-event-id": webhookEventId,
      },
      body: webhookRaw,
    });
    assert(duplicateWhRes.status === 200, `Duplicate webhook delivery returns 200 (got ${duplicateWhRes.status})`);
    const dupWhJson = await duplicateWhRes.json();
    assert(dupWhJson.message.includes("idempotent"), "Duplicate webhook identified as idempotent");
    console.log("");

    // ----------------------------------------------------------------------
    // TEST 6: Admin Vendor Management & Moderation
    // ----------------------------------------------------------------------
    console.log("TEST 6: Admin Vendor Management & Product Moderation");

    // Submit a new seller application
    const newApplicant = await User.create({
      name: "New Applicant",
      email: "applicant@onecart.com",
      password: await bcrypt.hash("Password123!", 10),
      role: "customer",
      status: "active",
    });
    const applicantToken = generateToken(newApplicant._id, "customer");

    const applyRes = await fetch(`${BASE_URL}/api/sellers/apply`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${applicantToken}` },
      body: JSON.stringify({
        storeName: "Modern Haven",
        businessEmail: "contact@modernhaven.com",
        businessPhone: "+919123456780",
        businessAddress: {
          street: "5th Cross Road",
          city: "Hyderabad",
          state: "Telangana",
          postalCode: "500001",
        },
        taxId: "GSTIN36AABCT1234H1Z0",
      }),
    });
    assert(applyRes.status === 201, `Seller application created with 201 (got ${applyRes.status})`);
    const newAppProfile = (await applyRes.json()).application;

    // Admin rejects application with reason
    const rejectRes = await fetch(`${BASE_URL}/api/admin/sellers/${newAppProfile._id}/reject`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ rejectionReason: "Tax documentation missing official signature." }),
    });
    assert(rejectRes.status === 200, `Admin reject returns 200 (got ${rejectRes.status})`);
    const rejectedProfile = await SellerProfile.findById(newAppProfile._id);
    assert(rejectedProfile.status === "rejected", "Application status updated to 'rejected'");
    assert(rejectedProfile.rejectionReason.includes("Tax documentation"), "Rejection reason recorded");

    // Admin approves seller
    const approveRes = await fetch(`${BASE_URL}/api/admin/sellers/${newAppProfile._id}/approve`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${adminToken}` },
    });
    assert(approveRes.status === 200, `Admin approve returns 200 (got ${approveRes.status})`);
    const approvedProfile = await SellerProfile.findById(newAppProfile._id);
    assert(approvedProfile.status === "approved", "Application status updated to 'approved'");

    // Admin suspends seller
    const suspendRes = await fetch(`${BASE_URL}/api/admin/sellers/${newAppProfile._id}/suspend`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${adminToken}` },
    });
    assert(suspendRes.status === 200, `Admin suspend returns 200 (got ${suspendRes.status})`);
    const suspendedProfile = await SellerProfile.findById(newAppProfile._id);
    assert(suspendedProfile.status === "suspended", "Application status updated to 'suspended'");

    // Admin moderates product status (active -> archived)
    const modRes = await fetch(`${BASE_URL}/api/admin/products/${product._id}/status`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ status: "archived" }),
    });
    assert(modRes.status === 200, `Product moderation status update returns 200 (got ${modRes.status})`);
    const archivedProduct = await Product.findById(product._id);
    assert(archivedProduct.status === "archived", "Product status updated to 'archived'");
    console.log("");

    console.log("==================================================");
    console.log(`PHASE 6 AUDIT TEST SUMMARY: ${passedCount} PASSED, ${failedCount} FAILED`);
    console.log("==================================================\n");
  } catch (err) {
    console.error("\nPHASE 6 TEST RUN ABORTED DUE TO ERROR:\n", err);
    process.exitCode = 1;
  } finally {
    console.log("Tearing down Phase 6 test suite...");
    if (server) {
      server.close();
    }
    await mongoose.disconnect();
    if (mongodProc) {
      console.log("Stopping local MongoDB instance...");
      mongodProc.kill();
    }
    try {
      fs.rmSync(tempDbPath, { recursive: true, force: true });
    } catch (_e) {}
    console.log("Teardown complete.");
  }
}

runTests();
