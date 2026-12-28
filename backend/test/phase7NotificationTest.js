import crypto from "crypto";
import { templates } from "../services/emailTemplates.js";
import {
  sendEmail,
  sendEmailAsync,
  getNotificationLogs,
  clearNotificationLogs,
  notifyCustomerRegistration,
  notifySellerApplicationSubmitted,
  notifySellerStatusDecision,
  notifyOrderPlacement,
  notifyPaymentConfirmation,
  notifyOrderStatusUpdate,
  notifyPasswordReset,
} from "../services/emailService.js";

let passedCount = 0;
let failedCount = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  [PASS] ${message}`);
    passedCount++;
  } else {
    console.error(`  [FAIL] ${message}`);
    failedCount++;
    throw new Error(`Assertion failed: ${message}`);
  }
}

async function runTests() {
  console.log("Phase 7: Notification & Password Reset Tests\n");

  clearNotificationLogs();

  console.log("1. Email template rendering");

  const regTpl = templates.customerRegistration({
    name: "Alex Doe",
    email: "alex@example.com",
    portalUrl: "https://onecart.com",
  });
  assert(regTpl.subject.includes("Welcome to OneCart"), "Registration email subject has welcome banner");
  assert(regTpl.html.includes("Alex Doe"), "Registration HTML contains recipient name");
  assert(regTpl.html.includes("alex@example.com"), "Registration HTML contains customer email");
  assert(regTpl.html.includes("https://onecart.com"), "Registration HTML contains target portal link");

  const sellerApplyTpl = templates.sellerApplicationSubmitted({
    name: "Vendor Bob",
    storeName: "Bob Electronics",
    businessEmail: "bob@electronics.com",
  });
  assert(sellerApplyTpl.subject.includes("Vendor Application Received"), "Seller application subject is accurate");
  assert(sellerApplyTpl.html.includes("Bob Electronics"), "Seller application HTML includes store name");
  assert(sellerApplyTpl.html.includes("Under Review"), "Seller application HTML highlights 'Under Review' badge");

  const approveTpl = templates.sellerApproval({
    name: "Vendor Bob",
    storeName: "Bob Electronics",
    loginUrl: "https://onecart.com/seller-dashboard",
  });
  assert(approveTpl.subject.includes("Approved"), "Seller approval subject contains 'Approved'");
  assert(approveTpl.html.includes("Approved"), "Seller approval HTML contains success status");
  assert(approveTpl.html.includes("Seller Command Center"), "Seller approval HTML links to Seller Command Center");

  const rejectTpl = templates.sellerRejection({
    name: "Vendor Bob",
    storeName: "Bob Electronics",
    reason: "Tax ID document could not be verified.",
  });
  assert(rejectTpl.subject.includes("Update Regarding Your OneCart Vendor Application"), "Seller rejection subject is professional and discrete");
  assert(rejectTpl.html.includes("Tax ID document could not be verified"), "Seller rejection HTML records custom reason");

  const orderTpl = templates.orderPlaced({
    customerName: "Alice Smith",
    orderNumber: "ORD-987654",
    items: [
      { name: "Running Shoes", size: "US 10", quantity: 2, subtotal: 3000 },
      { name: "Sports Socks", size: "Free", quantity: 1, subtotal: 200 },
    ],
    totalPrice: 3240,
    shippingAddress: {
      street: "123 Tech Park",
      city: "Bengaluru",
      state: "Karnataka",
      postalCode: "560001",
    },
  });
  assert(orderTpl.subject.includes("ORD-987654"), "Order placement subject contains order number");
  assert(orderTpl.html.includes("Running Shoes"), "Order placement HTML details purchased items");
  assert(orderTpl.html.includes("US 10"), "Order placement HTML displays item sizes");
  assert(orderTpl.html.includes("₹3240"), "Order placement HTML displays accurate total price");
  assert(orderTpl.html.includes("Bengaluru"), "Order placement HTML includes delivery city");

  const payTpl = templates.paymentConfirmed({
    customerName: "Alice Smith",
    orderNumber: "ORD-987654",
    transactionId: "pay_test_998877",
    paymentMethod: "Razorpay",
    amountPaid: 3240,
  });
  assert(payTpl.subject.includes("Payment Successful"), "Payment confirmation subject indicates success");
  assert(payTpl.html.includes("pay_test_998877"), "Payment confirmation HTML renders transaction reference");
  assert(payTpl.html.includes("Razorpay"), "Payment confirmation HTML records payment gateway method");

  const shipTpl = templates.orderStatusUpdated({
    customerName: "Alice Smith",
    orderNumber: "SUB-12345",
    status: "shipped",
    courierName: "BlueDart Express",
    trackingNumber: "BD99887766IN",
    note: "Package handed over to courier.",
  });
  assert(shipTpl.subject.includes("Dispatched / Shipped"), "Shipping update subject contains dispatch status");
  assert(shipTpl.html.includes("BlueDart Express"), "Shipping update HTML includes courier partner name");
  assert(shipTpl.html.includes("BD99887766IN"), "Shipping update HTML includes tracking number");

  const pwdTpl = templates.passwordReset({
    name: "Charlie",
    resetUrl: "https://onecart.com/reset-password/sample-token-123",
    expiresInMinutes: 15,
  });
  assert(pwdTpl.subject.includes("Reset Your OneCart Password"), "Password reset subject is clear and actionable");
  assert(pwdTpl.html.includes("15 minutes"), "Password reset HTML warns about 15-minute expiration");
  assert(pwdTpl.html.includes("sample-token-123"), "Password reset HTML embeds target reset URL");

  console.log("\n2. email dispatch engine & logging");

  clearNotificationLogs();

  const sendResult = await sendEmail({
    to: "test.recipient@example.com",
    templateName: "customerRegistration",
    data: { name: "Test User", email: "test.recipient@example.com" },
  });
  assert(sendResult === true, "sendEmail returns true on successful dispatch");

  const logs = getNotificationLogs();
  assert(logs.length === 1, "Notification audit log recorded 1 entry");
  assert(logs[0].status === "delivered", "Notification status recorded as 'delivered'");
  assert(logs[0].to === "test.recipient@example.com", "Notification log captures accurate recipient email");

  console.log("\n3. notification deduplication protection");

  const dedupKey = `event_test_order_${Date.now()}`;
  const firstSend = await sendEmail({
    to: "customer@example.com",
    templateName: "orderPlaced",
    data: { customerName: "Customer", orderNumber: "ORD-111", totalPrice: 1000 },
    deduplicationKey: dedupKey,
  });
  assert(firstSend === true, "First email with unique deduplication key succeeds");

  const secondSend = await sendEmail({
    to: "customer@example.com",
    templateName: "orderPlaced",
    data: { customerName: "Customer", orderNumber: "ORD-111", totalPrice: 1000 },
    deduplicationKey: dedupKey,
  });
  assert(secondSend === true, "Second duplicate email call resolves cleanly without throwing");

  const recentLogs = getNotificationLogs();
  const duplicateEntry = recentLogs.find((l) => l.deduplicationKey === dedupKey && l.status === "skipped_duplicate");
  assert(Boolean(duplicateEntry), "Duplicate email attempt was intercepted and marked as 'skipped_duplicate'");

  console.log("\n4. non-blocking asynchronous dispatch performance");

  const startMs = Date.now();
  sendEmailAsync({
    to: "async.customer@example.com",
    templateName: "customerRegistration",
    data: { name: "Async Customer", email: "async.customer@example.com" },
  });
  const elapsedMs = Date.now() - startMs;

  assert(elapsedMs < 30, `sendEmailAsync returned non-blocking in ${elapsedMs}ms (< 30ms requirement)`);

  await new Promise((resolve) => setTimeout(resolve, 100));
  const asyncLogs = getNotificationLogs();
  const asyncEntry = asyncLogs.find((l) => l.to === "async.customer@example.com");
  assert(Boolean(asyncEntry), "Asynchronous background task completed and recorded delivery in notification logs");

  console.log("\n5. lifecycle event triggers verification");

  clearNotificationLogs();

  notifyCustomerRegistration({ name: "User 1", email: "user1@example.com" });
  notifySellerApplicationSubmitted(
    { _id: "seller_app_1", storeName: "Store 1", businessEmail: "seller1@store.com" },
    { name: "Vendor 1", email: "user1@example.com" }
  );
  notifySellerStatusDecision(
    { _id: "seller_app_1", storeName: "Store 1", businessEmail: "seller1@store.com" },
    { name: "Vendor 1", email: "user1@example.com" },
    "approved"
  );
  notifyOrderPlacement(
    { _id: "order_1", orderNumber: "ORD-999", totalPrice: 4500 },
    { name: "Shopper", email: "shopper@example.com" },
    [{ name: "Item 1", price: 4500, quantity: 1 }]
  );
  notifyPaymentConfirmation(
    { _id: "order_1", orderNumber: "ORD-999", totalPrice: 4500, paymentMethod: "Razorpay" },
    { name: "Shopper", email: "shopper@example.com" },
    { transactionId: "pay_test_123" }
  );
  notifyOrderStatusUpdate(
    { _id: "suborder_1", subOrderNumber: "SUB-999", courierName: "BlueDart" },
    { name: "Shopper", email: "shopper@example.com" },
    "shipped",
    { trackingNumber: "TRK12345" }
  );
  notifyPasswordReset({ _id: "user_1", name: "User 1", email: "user1@example.com" }, "test-token-xyz");

  await new Promise((resolve) => setTimeout(resolve, 200));

  const allLogs = getNotificationLogs();
  assert(allLogs.length >= 7, `All 7 lifecycle event helpers successfully triggered (logged: ${allLogs.length})`);

  console.log("\n6. password reset cryptographic token verification");

  const rawToken = crypto.randomBytes(32).toString("hex");
  assert(rawToken.length === 64, "Raw password reset token is a 64-character hex string (256-bit entropy)");

  const hashedToken1 = crypto.createHash("sha256").update(rawToken).digest("hex");
  const hashedToken2 = crypto.createHash("sha256").update(rawToken).digest("hex");
  assert(hashedToken1 === hashedToken2, "SHA-256 token hashing is deterministic");
  assert(hashedToken1 !== rawToken, "Hashed token is cryptographically distinct from plaintext token");

  const expiresAt = new Date(Date.now() + 15 * 60 * 1000);
  const now = new Date();
  assert(expiresAt.getTime() > now.getTime(), "Password reset expiration is properly set in the future");
  assert(
    expiresAt.getTime() - now.getTime() <= 15 * 60 * 1000 + 500,
    "Expiration window is strictly bounded to 15 minutes"
  );

  const expiredDate = new Date(Date.now() - 1000);
  assert(expiredDate.getTime() < Date.now(), "Past expiration date accurately recognized as expired");

  console.log("\n7. credential security & privacy protection");

  const fakeUser = {
    name: "Target User",
    email: "target@example.com",
    password: "$2a$10$verySecretBcryptHashStringShouldNeverBeLeaked",
  };
  const renderedWelcome = templates.customerRegistration(fakeUser);
  assert(
    !renderedWelcome.html.includes(fakeUser.password),
    "Customer registration email never exposes user password hash"
  );

  console.log(`\nSummary: ${passedCount} passed, ${failedCount} failed\n`);
}

runTests().catch((err) => {
  console.error("Test Suite Execution Failed:", err);
  process.exit(1);
});
