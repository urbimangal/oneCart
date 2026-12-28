import http from "http";
import mongoose from "mongoose";
import fs from "fs";
import path from "path";
import os from "os";
import crypto from "crypto";
import dotenv from "dotenv";
import { startTestMongod, stopTestMongod } from "./testHelper.js";

const TEST_PORT = 6008;
const TEST_DB_PORT = 27021;
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;
const MONGODB_URI = `mongodb://127.0.0.1:${TEST_DB_PORT}/onecart_phase4_test`;

const TEST_KEY_SECRET = "dummy_razorpay_secret_key_12345";
const TEST_WEBHOOK_SECRET = "dummy_webhook_secret_key_12345";

process.env.PORT = String(TEST_PORT);
process.env.MONGODB_URL = MONGODB_URI;
process.env.JWT_SECRET = "phase4_super_secret_test_jwt_key_987654";
process.env.NODE_ENV = "test";
process.env.ALLOW_PAYMENT_SIMULATION = "true";
process.env.RAZORPAY_KEY_ID = "rzp_test_sandbox_123";
process.env.RAZORPAY_KEY_SECRET = TEST_KEY_SECRET;
process.env.RAZORPAY_WEBHOOK_SECRET = TEST_WEBHOOK_SECRET;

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

async function runTests() {
  console.log("Onecart Phase 4: Razorpay Payment Test Suite\n");

  try {
    await startTestMongod(TEST_DB_PORT);
    await mongoose.connect(MONGODB_URI);

    const User = (await import("../model/userModel.js")).default;
    const Product = (await import("../model/productModel.js")).default;
    const Category = (await import("../model/categoryModel.js")).default;
    const Order = (await import("../model/orderModel.js")).default;
    const SubOrder = (await import("../model/subOrderModel.js")).default;
    const SellerProfile = (await import("../model/sellerProfileModel.js")).default;
    const PaymentTransaction = (await import("../model/paymentTransactionModel.js")).default;
    const WebhookEvent = (await import("../model/webhookEventModel.js")).default;

    const app = (await import("../index.js")).default;
    server = app.listen(TEST_PORT, () => {
      console.log(`Test API server running at ${BASE_URL}\n`);
    });
    await new Promise((r) => setTimeout(r, 500));

    console.log("SETUP: Initializing Personas & Multi-Vendor Inventory");

    const custRes = await fetch(`${BASE_URL}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Charlie Customer",
        email: `charlie_${Date.now()}@example.com`,
        password: "Password123!",
      }),
    });
    const custData = await custRes.json();
    const customerToken = custData.token;
    const customerId = custData.user._id;

    const cust2Res = await fetch(`${BASE_URL}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Eve Attacker",
        email: `eve_${Date.now()}@example.com`,
        password: "Password123!",
      }),
    });
    const cust2Data = await cust2Res.json();
    const customer2Token = cust2Data.token;

    const sellerEmail = `seller_${Date.now()}@example.com`;
    const sellerUser = await User.create({
      name: "Apex Electronics",
      email: sellerEmail,
      password: "Password123!",
      role: "seller",
      status: "active",
    });
    await SellerProfile.create({
      user: sellerUser._id,
      storeName: "Apex Official Store",
      businessEmail: sellerEmail,
      businessPhone: "+91 9876543210",
      businessAddress: {
        street: "123 Tech Avenue",
        city: "Bengaluru",
        state: "Karnataka",
        postalCode: "560001",
      },
      taxId: "GSTIN29ABCDE1234F1Z5",
      approvalStatus: "approved",
    });

    const prod1 = await Product.create({
      seller: sellerUser._id,
      name: "Apex Wireless ANC Headphones",
      description: "Active Noise Cancelling Bluetooth Headphones",
      price: 5000,
      stock: 20,
      category: "Electronics",
      status: "active",
      images: [{ url: "https://example.com/p1.jpg", public_id: "p1" }],
    });

    const prod2 = await Product.create({
      seller: sellerUser._id,
      name: "Apex Gaming Mouse",
      description: "Precision RGB gaming mouse",
      price: 2500,
      stock: 20,
      category: "Electronics",
      status: "active",
      images: [{ url: "https://example.com/p2.jpg", public_id: "p2" }],
    });

    assert(Boolean(customerToken && sellerUser && prod1 && prod2), "Test personas and catalog initialized");
    console.log("");

    console.log("TEST 1: Secure Payment Order Creation on Backend");

    const checkoutRes = await fetch(`${BASE_URL}/api/orders/checkout`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${customerToken}` },
      body: JSON.stringify({
        items: [{ productId: prod1._id.toString(), quantity: 1 }],
        shippingAddress: {
          fullName: "Charlie Customer",
          phone: "9876543210",
          street: "456 Tech Park",
          city: "Bengaluru",
          state: "Karnataka",
          postalCode: "560100",
        },
        paymentMethod: "Razorpay",
      }),
    });

    const checkoutData = await checkoutRes.json();
    assert(checkoutRes.status === 201, `Checkout created with 201 (got ${checkoutRes.status})`);
    const parentOrder = checkoutData.order;
    const parentOrderId = parentOrder._id;
    assert(parentOrder.paymentMethod === "Razorpay", "Order registered with Razorpay paymentMethod");
    assert(parentOrder.paymentStatus === "pending", "Initial paymentStatus is 'pending'");
    assert(parentOrder.orderStatus === "pending", "Initial orderStatus is 'pending' waiting for payment");
    assert(Boolean(parentOrder.razorpayOrderId), `Razorpay Order ID generated on checkout: ${parentOrder.razorpayOrderId}`);

    const createPayRes = await fetch(`${BASE_URL}/api/payments/create-order`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${customerToken}` },
      body: JSON.stringify({
        orderId: parentOrderId,
        tamperedAmount: 10,
      }),
    });

    const createPayData = await createPayRes.json();
    assert(createPayRes.status === 200, `create-order returned 200 (got ${createPayRes.status})`);
    assert(createPayData.amountInINR === 5040, `Amount in INR strictly pulled from DB: 5040 (got ${createPayData.amountInINR})`);
    assert(createPayData.amount === 504000, `Amount in paise accurately computed: 504000 paise (got ${createPayData.amount})`);
    assert(Boolean(createPayData.razorpayOrderId), `Razorpay order created with ID: ${createPayData.razorpayOrderId}`);

    const txCreated = await PaymentTransaction.findOne({ razorpayOrderId: createPayData.razorpayOrderId });
    assert(Boolean(txCreated), "PaymentTransaction audit log created in database");
    assert(txCreated.status === "created", "PaymentTransaction status is 'created'");
    console.log("");

    console.log("TEST 2: Authorization Checks & IDOR Protection on Payments");

    const eveCreateRes = await fetch(`${BASE_URL}/api/payments/create-order`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${customer2Token}` },
      body: JSON.stringify({ orderId: parentOrderId }),
    });
    assert(eveCreateRes.status === 403, `Attacker initiating payment for another user's order blocked with 403 (got ${eveCreateRes.status})`);

    const eveVerifyRes = await fetch(`${BASE_URL}/api/payments/verify-signature`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${customer2Token}` },
      body: JSON.stringify({
        orderId: parentOrderId,
        razorpayOrderId: createPayData.razorpayOrderId,
        razorpayPaymentId: "pay_fake123",
        razorpaySignature: "fake_sig",
      }),
    });
    assert(eveVerifyRes.status === 403, `Attacker verifying signature on another user's order blocked with 403 (got ${eveVerifyRes.status})`);
    console.log("");

    console.log("TEST 3: Cryptographic Signature Verification & Tampering Rejection");

    const rzpOrderId = createPayData.razorpayOrderId;
    const fakePaymentId = `pay_${Date.now()}`;
    const forgedSignature = crypto
      .createHmac("sha256", "wrong_attacker_secret")
      .update(`${rzpOrderId}|${fakePaymentId}`)
      .digest("hex");

    const badSigRes = await fetch(`${BASE_URL}/api/payments/verify-signature`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${customerToken}` },
      body: JSON.stringify({
        orderId: parentOrderId,
        razorpayOrderId: rzpOrderId,
        razorpayPaymentId: fakePaymentId,
        razorpaySignature: forgedSignature,
      }),
    });
    const badSigData = await badSigRes.json();
    assert(badSigRes.status === 400, `Forged signature rejected with 400 (got ${badSigRes.status})`);
    assert(badSigData.message.includes("Invalid payment signature"), "Descriptive error message returned");

    const orderAfterBadSig = await Order.findById(parentOrderId);
    assert(orderAfterBadSig.paymentStatus === "failed", "PaymentStatus marked as 'failed' after bad signature");
    assert(orderAfterBadSig.orderStatus === "pending", "OrderStatus remained 'pending'");

    const realPaymentId = `pay_${Date.now()}_valid`;
    const validSignature = crypto
      .createHmac("sha256", TEST_KEY_SECRET)
      .update(`${rzpOrderId}|${realPaymentId}`)
      .digest("hex");

    const goodSigRes = await fetch(`${BASE_URL}/api/payments/verify-signature`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${customerToken}` },
      body: JSON.stringify({
        orderId: parentOrderId,
        razorpayOrderId: rzpOrderId,
        razorpayPaymentId: realPaymentId,
        razorpaySignature: validSignature,
      }),
    });
    const goodSigData = await goodSigRes.json();
    assert(goodSigRes.status === 200, `Valid signature verified with 200 OK (got ${goodSigRes.status})`);

    const verifiedOrder = await Order.findById(parentOrderId).populate("subOrders");
    assert(verifiedOrder.paymentStatus === "paid", "Order paymentStatus updated to 'paid'");
    assert(verifiedOrder.orderStatus === "processing", "Order orderStatus transitioned from 'pending' to 'processing'");
    assert(verifiedOrder.razorpayPaymentId === realPaymentId, "razorpayPaymentId stored on order");
    assert(Boolean(verifiedOrder.paymentDetails.paidAt), "paidAt timestamp recorded");

    assert(
      verifiedOrder.subOrders.every((s) => s.fulfillmentStatus === "processing"),
      "All vendor sub-orders synchronized to fulfillmentStatus: 'processing'"
    );

    const txCaptured = await PaymentTransaction.findOne({ razorpayOrderId: rzpOrderId });
    assert(txCaptured.status === "captured", "PaymentTransaction status updated to 'captured'");
    console.log("");

    console.log("TEST 4: Idempotent Signature Verification (Replays)");

    const replayRes = await fetch(`${BASE_URL}/api/payments/verify-signature`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${customerToken}` },
      body: JSON.stringify({
        orderId: parentOrderId,
        razorpayOrderId: rzpOrderId,
        razorpayPaymentId: realPaymentId,
        razorpaySignature: validSignature,
      }),
    });
    assert(replayRes.status === 200, `Replayed verification returns 200 (got ${replayRes.status})`);
    const replayData = await replayRes.json();
    assert(replayData.message.includes("already marked as paid"), "Idempotent response message returned");
    console.log("");

    console.log("TEST 5: Cross-Order Signature Reuse Prevention");

    const order2Res = await fetch(`${BASE_URL}/api/orders/checkout`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${customerToken}` },
      body: JSON.stringify({
        items: [{ productId: prod2._id.toString(), quantity: 1 }],
        shippingAddress: {
          fullName: "Charlie Customer",
          phone: "9876543210",
          street: "456 Tech Park",
          city: "Bengaluru",
          state: "Karnataka",
          postalCode: "560100",
        },
        paymentMethod: "Razorpay",
      }),
    });
    const order2Data = await order2Res.json();
    const order2Id = order2Data.order._id;

    const hijackRes = await fetch(`${BASE_URL}/api/payments/verify-signature`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${customerToken}` },
      body: JSON.stringify({
        orderId: order2Id,
        razorpayOrderId: rzpOrderId,
        razorpayPaymentId: realPaymentId,
        razorpaySignature: validSignature,
      }),
    });
    assert(hijackRes.status === 400, `Cross-order signature reuse rejected with 400 (got ${hijackRes.status})`);
    console.log("");

    console.log("TEST 6: Razorpay Webhook Signature Verification");

    const order2RzpId = order2Data.order.razorpayOrderId;
    const webhookPaymentId = `pay_wh_${Date.now()}`;
    const webhookPayload = {
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            id: webhookPaymentId,
            order_id: order2RzpId,
            amount: 254000,
            currency: "INR",
            status: "captured",
            method: "upi",
            bank: "HDFC",
            vpa: "customer@upi",
          },
        },
      },
    };

    const webhookBodyRaw = JSON.stringify(webhookPayload);

    const badWhRes = await fetch(`${BASE_URL}/api/payments/webhook`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-razorpay-signature": "bogus_hex_signature_12345",
      },
      body: webhookBodyRaw,
    });
    assert(badWhRes.status === 400, `Forged webhook signature rejected with 400 (got ${badWhRes.status})`);

    const validWebhookSig = crypto
      .createHmac("sha256", TEST_WEBHOOK_SECRET)
      .update(webhookBodyRaw)
      .digest("hex");

    const eventId1 = `evt_${Date.now()}`;
    const goodWhRes = await fetch(`${BASE_URL}/api/payments/webhook`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-razorpay-signature": validWebhookSig,
        "x-razorpay-event-id": eventId1,
      },
      body: webhookBodyRaw,
    });

    assert(goodWhRes.status === 200, `Valid webhook accepted with 200 OK (got ${goodWhRes.status})`);

    const order2Updated = await Order.findById(order2Id).populate("subOrders");
    assert(order2Updated.paymentStatus === "paid", "Order 2 paymentStatus updated to 'paid' via webhook");
    assert(order2Updated.orderStatus === "processing", "Order 2 orderStatus updated to 'processing'");
    assert(order2Updated.razorpayPaymentId === webhookPaymentId, "Payment ID recorded from webhook");
    assert(
      order2Updated.subOrders.every((s) => s.fulfillmentStatus === "processing"),
      "Order 2 sub-orders moved to 'processing' via webhook"
    );
    console.log("");

    console.log("TEST 7: Webhook Idempotency (Duplicate Delivery Protection)");

    const duplicateWhRes = await fetch(`${BASE_URL}/api/payments/webhook`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-razorpay-signature": validWebhookSig,
        "x-razorpay-event-id": eventId1,
      },
      body: webhookBodyRaw,
    });

    assert(duplicateWhRes.status === 200, `Duplicate webhook acknowledged with 200 OK (got ${duplicateWhRes.status})`);
    const dupWhData = await duplicateWhRes.json();
    assert(dupWhData.message.includes("idempotent"), "Duplicate webhook identified as idempotent");

    const eventCount = await WebhookEvent.countDocuments({ eventId: eventId1 });
    assert(eventCount === 1, `Exact single WebhookEvent record maintained (got ${eventCount})`);
    console.log("");

    console.log("TEST 8: Payment Failure Webhook Handling");

    const order3Res = await fetch(`${BASE_URL}/api/orders/checkout`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${customerToken}` },
      body: JSON.stringify({
        items: [{ productId: prod1._id.toString(), quantity: 1 }],
        shippingAddress: {
          fullName: "Charlie Customer",
          phone: "9876543210",
          street: "456 Tech Park",
          city: "Bengaluru",
          state: "Karnataka",
          postalCode: "560100",
        },
        paymentMethod: "Razorpay",
      }),
    });
    const order3Data = await order3Res.json();
    const order3Id = order3Data.order._id;
    const order3RzpId = order3Data.order.razorpayOrderId;

    const failPayload = {
      event: "payment.failed",
      payload: {
        payment: {
          entity: {
            id: `pay_fail_${Date.now()}`,
            order_id: order3RzpId,
            error_code: "BAD_REQUEST_ERROR",
            error_description: "Card has expired or insufficient funds in account",
            error_reason: "payment_failed",
          },
        },
      },
    };
    const failBodyRaw = JSON.stringify(failPayload);
    const failWebhookSig = crypto
      .createHmac("sha256", TEST_WEBHOOK_SECRET)
      .update(failBodyRaw)
      .digest("hex");

    const failWhRes = await fetch(`${BASE_URL}/api/payments/webhook`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-razorpay-signature": failWebhookSig,
        "x-razorpay-event-id": `evt_fail_${Date.now()}`,
      },
      body: failBodyRaw,
    });
    assert(failWhRes.status === 200, `Payment failure webhook handled with 200 OK (got ${failWhRes.status})`);

    const order3Updated = await Order.findById(order3Id);
    assert(order3Updated.paymentStatus === "failed", "Order 3 paymentStatus set to 'failed'");
    assert(order3Updated.paymentFailureReason.includes("Card has expired"), "Failure description logged on order");

    const txFailed = await PaymentTransaction.findOne({ razorpayOrderId: order3RzpId });
    assert(txFailed.status === "failed", "PaymentTransaction status recorded as 'failed'");
    console.log("");

    console.log("TEST 9: Payment Audit Trail Endpoint (/api/payments/status/:orderId)");

    const statusRes = await fetch(`${BASE_URL}/api/payments/status/${parentOrderId}`, {
      headers: { Authorization: `Bearer ${customerToken}` },
    });
    assert(statusRes.status === 200, `Get payment status returns 200 OK (got ${statusRes.status})`);
    const statusData = await statusRes.json();
    assert(statusData.order.paymentStatus === "paid", "Status endpoint reports paymentStatus: 'paid'");
    assert(statusData.transactions.length >= 1, "Transactions history attached to payment status");
    console.log("");

    console.log("TEST 10: COD Checkout & Backward Compatibility");

    const codRes = await fetch(`${BASE_URL}/api/orders/checkout`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${customerToken}` },
      body: JSON.stringify({
        items: [{ productId: prod2._id.toString(), quantity: 1 }],
        shippingAddress: {
          fullName: "Charlie Customer",
          phone: "9876543210",
          street: "456 Tech Park",
          city: "Bengaluru",
          state: "Karnataka",
          postalCode: "560100",
        },
        paymentMethod: "COD",
      }),
    });
    assert(codRes.status === 201, `COD checkout succeeds with 201 (got ${codRes.status})`);
    const codData = await codRes.json();
    assert(codData.order.paymentMethod === "COD", "Payment method is COD");
    assert(codData.order.paymentStatus === "pending", "COD paymentStatus is pending");
    assert(codData.order.orderStatus === "processing", "COD orderStatus starts at processing");
    console.log("");

    console.log(`PHASE 4 TEST SUMMARY: ${passedCount} PASSED, ${failedCount} FAILED`);
  } catch (error) {
    console.error("\nPHASE 4 TEST RUN ABORTED DUE TO ERROR:\n", error);
  } finally {
    console.log("\nTearing down Phase 4 test suite...");
    try {
      await mongoose.connection.close();
    } catch (e) {}

    if (server) {
      server.close();
    }

    await stopTestMongod();
    console.log("Teardown complete.");
    process.exit(failedCount > 0 ? 1 : 0);
  }
}

runTests();
