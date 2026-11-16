import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { spawn } from "child_process";
import fs from "fs";
import os from "os";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../.env") });

process.env.NODE_ENV = "test";
const TEST_PORT = 6007;
const MONGO_PORT = 27020;
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;
const MONGODB_TEST_URL = `mongodb://127.0.0.1:${MONGO_PORT}/onecart_phase3_test`;
process.env.MONGODB_URL = MONGODB_TEST_URL;

// Dynamically import modules after environment is configured
const { default: app } = await import("../index.js");
const { default: mongoose } = await import("mongoose");
const { default: User } = await import("../model/userModel.js");
const { default: SellerProfile } = await import("../model/sellerProfileModel.js");
const { default: Product } = await import("../model/productModel.js");
const { default: Order } = await import("../model/orderModel.js");
const { default: SubOrder } = await import("../model/subOrderModel.js");

let mongodProc = null;
let server = null;
let passedCount = 0;
let failedCount = 0;
const tempDbPath = path.join(os.tmpdir(), `onecart_phase3_test_${Date.now()}`);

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

async function startLocalMongod() {
  fs.mkdirSync(tempDbPath, { recursive: true });
  const mongodBinary = "C:\\Program Files\\MongoDB\\Server\\8.0\\bin\\mongod.exe";

  console.log(`Starting local isolated MongoDB instance on port ${MONGO_PORT}...`);
  return new Promise((resolve, reject) => {
    mongodProc = spawn(mongodBinary, [
      "--dbpath",
      tempDbPath,
      "--port",
      MONGO_PORT.toString(),
      "--bind_ip",
      "127.0.0.1",
    ]);

    let started = false;
    mongodProc.stdout.on("data", (data) => {
      const msg = data.toString();
      if (msg.includes("Waiting for connections") && !started) {
        started = true;
        console.log("Local MongoDB started and ready for Phase 3 tests.\n");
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
}

async function runTests() {
  console.log("==================================================");
  console.log("   ONECART PHASE 3: MULTI-VENDOR CART & ORDERS");
  console.log("==================================================\n");

  await startLocalMongod();
  await mongoose.connect(MONGODB_TEST_URL);
  console.log(`Mongoose connected to ${MONGODB_TEST_URL}`);

  server = app.listen(TEST_PORT, "127.0.0.1", () => {
    console.log(`Test API server running at ${BASE_URL}\n`);
  });

  const timestamp = Date.now();
  const password = "Password@1234";

  let adminToken = "";
  let seller1Token = "";
  let seller2Token = "";
  let customer1Token = "";
  let customer2Token = "";

  let product1Id = "";
  let product2Id = "";
  let product1InitialStock = 20;
  let product2InitialStock = 15;

  let parentOrderId = "";
  let subOrder1Id = "";
  let subOrder2Id = "";

  try {
    // ----------------------------------------------------------------------
    // SETUP: Admin, 2 Approved Sellers with Products, 2 Customers
    // ----------------------------------------------------------------------
    console.log("SETUP: Initializing Personas and Multi-Vendor Catalog");

    // Admin login
    const adminRes = await fetch(`${BASE_URL}/api/auth/adminLogin`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD }),
    });
    const adminData = await adminRes.json();
    adminToken = adminData.token;

    // Helper: Create Approved Seller
    async function createApprovedSeller(name, email, storeName) {
      const regRes = await fetch(`${BASE_URL}/api/auth/registration`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });
      const regData = await regRes.json();

      const applyRes = await fetch(`${BASE_URL}/api/sellers/apply`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${regData.token}` },
        body: JSON.stringify({
          storeName,
          businessEmail: email,
          businessPhone: "+91 9876543210",
          businessAddress: { street: "10 Market St", city: "Bengaluru", state: "KA", postalCode: "560001" },
          taxId: "GSTIN12345",
        }),
      });
      const applyData = await applyRes.json();

      await fetch(`${BASE_URL}/api/admin/sellers/${applyData.application._id}/approve`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${adminToken}` },
      });

      const loginRes = await fetch(`${BASE_URL}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const loginData = await loginRes.json();
      return loginData.token;
    }

    seller1Token = await createApprovedSeller("Vendor Sonic", `sonic_${timestamp}@test.com`, `Sonic Audio ${timestamp}`);
    seller2Token = await createApprovedSeller("Vendor Gear", `gear_${timestamp}@test.com`, `Gear Tech ${timestamp}`);

    // Create Customers
    const regCust1 = await fetch(`${BASE_URL}/api/auth/registration`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Alice Customer", email: `alice_${timestamp}@test.com`, password }),
    });
    customer1Token = (await regCust1.json()).token;

    const regCust2 = await fetch(`${BASE_URL}/api/auth/registration`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Bob Customer", email: `bob_${timestamp}@test.com`, password }),
    });
    customer2Token = (await regCust2.json()).token;

    // Seller 1 creates Product 1 (Audio - ₹3,000)
    const p1Res = await fetch(`${BASE_URL}/api/products`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${seller1Token}` },
      body: JSON.stringify({
        name: "Sonic Pro Wireless Earbuds",
        description: "Active noise canceling earbuds with charging case",
        price: 3000,
        category: "Audio",
        stock: product1InitialStock,
      }),
    });
    product1Id = (await p1Res.json()).product._id;

    // Seller 2 creates Product 2 (Tech - ₹2,000)
    const p2Res = await fetch(`${BASE_URL}/api/products`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${seller2Token}` },
      body: JSON.stringify({
        name: "Ergonomic Vertical Mouse",
        description: "Wireless optical mouse for carpal tunnel relief",
        price: 2000,
        category: "Accessories",
        stock: product2InitialStock,
      }),
    });
    product2Id = (await p2Res.json()).product._id;

    assert(Boolean(product1Id && product2Id), "Products created for multiple vendors");
    console.log("");

    // ----------------------------------------------------------------------
    // TEST 1: Multi-Vendor Cart Management
    // ----------------------------------------------------------------------
    console.log("TEST 1: Multi-Vendor Cart Management");

    // Alice adds Product 1 (from Seller 1) to cart
    const add1Res = await fetch(`${BASE_URL}/api/cart/items`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${customer1Token}` },
      body: JSON.stringify({ itemId: product1Id, size: "Default" }),
    });
    assert(add1Res.status === 200, `Add Product 1 to cart returns 200 (got ${add1Res.status})`);

    // Alice adds Product 2 (from Seller 2) to cart
    const add2Res = await fetch(`${BASE_URL}/api/cart/items`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${customer1Token}` },
      body: JSON.stringify({ itemId: product2Id, size: "Black" }),
    });
    assert(add2Res.status === 200, `Add Product 2 to cart returns 200 (got ${add2Res.status})`);

    // Alice increases Product 1 quantity to 2
    const updateQtyRes = await fetch(`${BASE_URL}/api/cart/items`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${customer1Token}` },
      body: JSON.stringify({ itemId: product1Id, size: "Default", quantity: 2 }),
    });
    assert(updateQtyRes.status === 200, `Update quantity to 2 returns 200 (got ${updateQtyRes.status})`);

    // Get Cart Details (Multi-Vendor Breakdown)
    const cartDetailsRes = await fetch(`${BASE_URL}/api/cart/details`, {
      headers: { Authorization: `Bearer ${customer1Token}` },
    });
    const cartDetailsData = await cartDetailsRes.json();
    assert(cartDetailsRes.status === 200, "Cart details retrieved successfully");
    assert(cartDetailsData.itemsCount === 3, `Total cart quantity is 3 (got ${cartDetailsData.itemsCount})`);
    assert(cartDetailsData.sellersGrouped.length === 2, `Cart grouped by 2 distinct vendors (got ${cartDetailsData.sellersGrouped.length})`);
    // Expected subtotal: (2 * 3000) + (1 * 2000) = 8000
    assert(cartDetailsData.subtotal === 8000, `Subtotal accurately calculated as 8000 (got ${cartDetailsData.subtotal})`);
    assert(cartDetailsData.totalAmount === 8040, `Total with flat ₹40 shipping is 8040 (got ${cartDetailsData.totalAmount})`);
    console.log("");

    // ----------------------------------------------------------------------
    // TEST 2: Multi-Vendor Order Splitting & Server-Side Price Enforcement
    // ----------------------------------------------------------------------
    console.log("TEST 2: Multi-Vendor Order Splitting & Server-Side Price Enforcement");

    const checkoutRes = await fetch(`${BASE_URL}/api/orders/checkout`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${customer1Token}` },
      body: JSON.stringify({
        shippingAddress: {
          fullName: "Alice Customer",
          phone: "+91 9123456780",
          street: "42 Residency Road",
          city: "Bengaluru",
          state: "Karnataka",
          postalCode: "560025",
          country: "India",
        },
        paymentMethod: "COD",
        // Client attempts to tamper with prices:
        items: [
          { productId: product1Id, size: "Default", quantity: 2, price: 1 }, // Tampered price
          { productId: product2Id, size: "Black", quantity: 1, price: 5 },  // Tampered price
        ],
      }),
    });

    const checkoutData = await checkoutRes.json();
    assert(checkoutRes.status === 201, `Checkout created successfully with 201 (got ${checkoutRes.status})`);
    parentOrderId = checkoutData.order._id;
    assert(Boolean(parentOrderId), "Parent order created");

    // Server-Side Price Verification: Tampered prices must be completely ignored
    assert(checkoutData.order.itemsPrice === 8000, `Server-side calculation ignored client price: itemsPrice is 8000 (got ${checkoutData.order.itemsPrice})`);
    assert(checkoutData.order.totalPrice === 8040, `Total price is 8040 (got ${checkoutData.order.totalPrice})`);

    // Verify Order Splitting: Exactly 2 sub-orders created
    assert(checkoutData.subOrders.length === 2, `Parent order split into 2 seller sub-orders (got ${checkoutData.subOrders.length})`);
    subOrder1Id = checkoutData.subOrders[0]._id;
    subOrder2Id = checkoutData.subOrders[1]._id;

    // Verify sub-order item snapshots and amounts
    const sub1 = checkoutData.subOrders.find((s) => s.items.some((i) => i.name.includes("Earbuds")));
    const sub2 = checkoutData.subOrders.find((s) => s.items.some((i) => i.name.includes("Mouse")));
    assert(Boolean(sub1), "Sub-order for Seller 1 (Sonic) exists");
    assert(Boolean(sub2), "Sub-order for Seller 2 (Gear) exists");
    assert(sub1.subtotal === 6000, `Seller 1 subtotal is 6000 (got ${sub1.subtotal})`);
    assert(sub2.subtotal === 2000, `Seller 2 subtotal is 2000 (got ${sub2.subtotal})`);

    // Verify Customer Cart was automatically cleared after checkout
    const emptyCartRes = await fetch(`${BASE_URL}/api/cart/details`, {
      headers: { Authorization: `Bearer ${customer1Token}` },
    });
    const emptyCartData = await emptyCartRes.json();
    assert(emptyCartData.itemsCount === 0, "Customer cart automatically cleared after successful checkout");
    console.log("");

    // ----------------------------------------------------------------------
    // TEST 3: Inventory Consistency (Atomic Decrements)
    // ----------------------------------------------------------------------
    console.log("TEST 3: Inventory Consistency (Atomic Decrements)");
    const p1AfterCheckout = await Product.findById(product1Id);
    const p2AfterCheckout = await Product.findById(product2Id);
    assert(p1AfterCheckout.stock === product1InitialStock - 2, `Product 1 stock decreased by 2: ${product1InitialStock - 2} remaining (got ${p1AfterCheckout.stock})`);
    assert(p2AfterCheckout.stock === product2InitialStock - 1, `Product 2 stock decreased by 1: ${product2InitialStock - 1} remaining (got ${p2AfterCheckout.stock})`);
    console.log("");

    // ----------------------------------------------------------------------
    // TEST 4: Historical Price & Product Snapshots
    // ----------------------------------------------------------------------
    console.log("TEST 4: Historical Price & Product Snapshots");
    // Seller 1 updates Product 1's price to ₹9,999 and renames it
    await fetch(`${BASE_URL}/api/products/${product1Id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${seller1Token}` },
      body: JSON.stringify({
        price: 9999,
        name: "Renamed Ultra Sonic Earbuds 2027 Edition",
      }),
    });

    // Check SubOrder snapshot: must STILL hold the original purchase price (₹3,000) and original name!
    const subOrderCheck = await SubOrder.findById(sub1._id);
    assert(subOrderCheck.items[0].price === 3000, `Historical item price preserved at 3000 despite product price increase (got ${subOrderCheck.items[0].price})`);
    assert(subOrderCheck.items[0].name === "Sonic Pro Wireless Earbuds", "Historical product name snapshot preserved");
    console.log("");

    // ----------------------------------------------------------------------
    // TEST 5: Insufficient Stock Rejection & Rollback
    // ----------------------------------------------------------------------
    console.log("TEST 5: Insufficient Stock Rejection & Rollback");
    // Product 2 currently has 14 stock. Bob attempts to order 50 units
    const overbuyRes = await fetch(`${BASE_URL}/api/orders/checkout`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${customer2Token}` },
      body: JSON.stringify({
        shippingAddress: {
          fullName: "Bob Customer",
          phone: "+91 9999999999",
          street: "1 Road",
          city: "City",
          state: "State",
          postalCode: "123456",
        },
        items: [{ productId: product2Id, quantity: 50 }],
      }),
    });
    assert(overbuyRes.status === 400, `Checkout with insufficient stock returns 400 (got ${overbuyRes.status})`);

    // Verify stock was NOT modified
    const p2CheckStock = await Product.findById(product2Id);
    assert(p2CheckStock.stock === product2InitialStock - 1, `Product 2 stock remained intact at ${product2InitialStock - 1} after rejected checkout`);
    console.log("");

    // ----------------------------------------------------------------------
    // TEST 6: Seller-Specific Order Access & Data Isolation (IDOR Prevention)
    // ----------------------------------------------------------------------
    console.log("TEST 6: Seller-Specific Order Access & Data Isolation");

    // Seller 1 fetches their orders
    const seller1OrdersRes = await fetch(`${BASE_URL}/api/sellers/orders`, {
      headers: { Authorization: `Bearer ${seller1Token}` },
    });
    const seller1OrdersData = await seller1OrdersRes.json();
    assert(seller1OrdersRes.status === 200, "Seller 1 fetched orders list");
    assert(seller1OrdersData.subOrders.some((s) => s._id === sub1._id.toString()), "Seller 1 sees their own sub-order");
    assert(!seller1OrdersData.subOrders.some((s) => s._id === sub2._id.toString()), "Seller 1 CANNOT see Seller 2's sub-order in list");

    // Seller 1 attempts to directly fetch Seller 2's sub-order by ID
    const hackSubOrderRes = await fetch(`${BASE_URL}/api/sellers/orders/${sub2._id}`, {
      headers: { Authorization: `Bearer ${seller1Token}` },
    });
    assert(hackSubOrderRes.status === 403, `Seller 1 accessing Seller 2's sub-order returns 403 Forbidden (got ${hackSubOrderRes.status})`);

    // Seller 1 attempts to update Seller 2's sub-order status
    const hackStatusRes = await fetch(`${BASE_URL}/api/sellers/orders/${sub2._id}/status`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${seller1Token}` },
      body: JSON.stringify({ status: "processing" }),
    });
    assert(hackStatusRes.status === 403, `Seller 1 updating Seller 2's sub-order status returns 403 Forbidden (got ${hackStatusRes.status})`);
    console.log("");

    // ----------------------------------------------------------------------
    // TEST 7: Order Status Transitions
    // ----------------------------------------------------------------------
    console.log("TEST 7: Order Status Transitions");

    // Seller 1 moves SubOrder 1 from 'pending' to 'processing'
    const procRes = await fetch(`${BASE_URL}/api/sellers/orders/${sub1._id}/status`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${seller1Token}` },
      body: JSON.stringify({ status: "processing", note: "Package is being prepared" }),
    });
    const procData = await procRes.json();
    assert(procRes.status === 200, `Status updated to 'processing' (got ${procRes.status})`);
    assert(procData.subOrder.fulfillmentStatus === "processing", "Fulfillment status is 'processing'");

    // Invalid transition: cannot jump directly from 'processing' to 'delivered'
    const invalidJumpRes = await fetch(`${BASE_URL}/api/sellers/orders/${sub1._id}/status`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${seller1Token}` },
      body: JSON.stringify({ status: "delivered" }),
    });
    assert(invalidJumpRes.status === 400, `Invalid jump from 'processing' to 'delivered' rejected with 400 (got ${invalidJumpRes.status})`);

    // Seller 1 moves SubOrder 1 to 'shipped' with courier & tracking details
    const shipRes = await fetch(`${BASE_URL}/api/sellers/orders/${sub1._id}/status`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${seller1Token}` },
      body: JSON.stringify({
        status: "shipped",
        courierName: "BlueDart Express",
        trackingNumber: "BD987654321IN",
        note: "Dispatched from warehouse",
      }),
    });
    const shipData = await shipRes.json();
    assert(shipRes.status === 200, `Status updated to 'shipped' (got ${shipRes.status})`);
    assert(shipData.subOrder.trackingNumber === "BD987654321IN", "Tracking number attached");
    assert(Boolean(shipData.subOrder.shippedAt), "shippedAt timestamp recorded");

    // Verify parent order status synchronized to 'partially_shipped'
    const parentSyncCheck = await Order.findById(parentOrderId);
    assert(parentSyncCheck.orderStatus === "partially_shipped", `Parent order auto-synchronized to 'partially_shipped' (got ${parentSyncCheck.orderStatus})`);
    console.log("");

    // ----------------------------------------------------------------------
    // TEST 8: Customer Cancellation Rules & Inventory Restoration
    // ----------------------------------------------------------------------
    console.log("TEST 8: Customer Cancellation Rules & Inventory Restoration");

    // Attempt to cancel parent order where 1 sub-order has already shipped -> MUST BE BLOCKED
    const blockCancelRes = await fetch(`${BASE_URL}/api/orders/${parentOrderId}/cancel`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${customer1Token}` },
    });
    assert(blockCancelRes.status === 400, `Cancelling order with shipped package is blocked with 400 (got ${blockCancelRes.status})`);

    // Create a new fresh order for Customer 2 to test successful cancellation
    const stockBeforeOrder = (await Product.findById(product2Id)).stock;
    const freshOrderRes = await fetch(`${BASE_URL}/api/orders/checkout`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${customer2Token}` },
      body: JSON.stringify({
        shippingAddress: {
          fullName: "Bob Customer",
          phone: "+91 9999999999",
          street: "1 Road",
          city: "City",
          state: "State",
          postalCode: "123456",
        },
        items: [{ productId: product2Id, quantity: 3 }],
      }),
    });
    const freshOrderData = await freshOrderRes.json();
    const cancellableOrderId = freshOrderData.order._id;

    const stockDuringOrder = (await Product.findById(product2Id)).stock;
    assert(stockDuringOrder === stockBeforeOrder - 3, "Stock decremented by 3 for fresh order");

    // Bob cancels this pending order
    const cancelRes = await fetch(`${BASE_URL}/api/orders/${cancellableOrderId}/cancel`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${customer2Token}` },
      body: JSON.stringify({ reason: "Changed my mind" }),
    });
    assert(cancelRes.status === 200, `Cancellation returns 200 (got ${cancelRes.status})`);

    // VERIFY INVENTORY RESTORATION: Product 2 stock must be restored by 3
    const stockAfterCancel = (await Product.findById(product2Id)).stock;
    assert(stockAfterCancel === stockBeforeOrder, `Stock fully restored to ${stockBeforeOrder} upon cancellation (got ${stockAfterCancel})`);
    console.log("");

    // ----------------------------------------------------------------------
    // TEST 9: Concurrency Test (Race Condition & Overselling Prevention)
    // ----------------------------------------------------------------------
    console.log("TEST 9: Concurrency Test (Race Condition & Overselling Prevention)");

    // Create a limited edition item with stock exactly = 1
    const scarceProdRes = await fetch(`${BASE_URL}/api/products`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${seller2Token}` },
      body: JSON.stringify({
        name: "Rare Collector Figurine",
        description: "Only 1 in existence",
        price: 5000,
        category: "Collectibles",
        stock: 1, // Only 1 available
      }),
    });
    const scarceProdId = (await scarceProdRes.json()).product._id;

    // Both Customer 1 and Customer 2 concurrently try to checkout this 1 item at the exact same millisecond
    const checkoutPayload = {
      shippingAddress: {
        fullName: "Racer",
        phone: "+91 9000000000",
        street: "Speedway",
        city: "City",
        state: "State",
        postalCode: "123456",
      },
      items: [{ productId: scarceProdId, quantity: 1 }],
    };

    const [resAlice, resBob] = await Promise.all([
      fetch(`${BASE_URL}/api/orders/checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${customer1Token}` },
        body: JSON.stringify(checkoutPayload),
      }),
      fetch(`${BASE_URL}/api/orders/checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${customer2Token}` },
        body: JSON.stringify(checkoutPayload),
      }),
    ]);

    const statuses = [resAlice.status, resBob.status];
    const successCount = statuses.filter((s) => s === 201).length;
    const failCount = statuses.filter((s) => s === 400).length;

    assert(successCount === 1, `Exactly ONE concurrent checkout succeeded (successCount: ${successCount})`);
    assert(failCount === 1, `Exactly ONE concurrent checkout was rejected due to inventory exhaustion (failCount: ${failCount})`);

    // Verify final stock is exactly 0 and never negative
    const scarceFinal = await Product.findById(scarceProdId);
    assert(scarceFinal.stock === 0, `Final stock is exactly 0 and never negative (got ${scarceFinal.stock})`);
    assert(scarceFinal.status === "out_of_stock", "Product status auto-toggled to 'out_of_stock'");
    console.log("");

    console.log("==================================================");
    console.log(`PHASE 3 TEST SUMMARY: ${passedCount} PASSED, ${failedCount} FAILED`);
    console.log("==================================================");
  } catch (error) {
    console.error("\nTEST RUN ABORTED DUE TO ERROR:\n", error);
  } finally {
    console.log("\nTearing down Phase 3 test suite...");
    try {
      await mongoose.connection.close();
    } catch (e) {}

    if (server) {
      server.close();
    }

    if (mongodProc) {
      console.log("Stopping local MongoDB instance...");
      mongodProc.kill();
    }

    try {
      fs.rmSync(tempDbPath, { recursive: true, force: true });
    } catch (e) {}

    console.log("Teardown complete.");
    process.exit(failedCount > 0 ? 1 : 0);
  }
}

runTests();
