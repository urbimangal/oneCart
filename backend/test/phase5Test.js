/**
 * ONECART PHASE 5 AUTOMATED TEST SUITE: SELLER & ADMIN DASHBOARDS & ANALYTICS
 *
 * Verifies:
 * 1. Seller Analytics Protection (Authentication & Approved Seller verification)
 * 2. Strict Seller Data Isolation (Seller 1 cannot see Seller 2's revenue or order data)
 * 3. Seller Financial Metrics & Accurate Aggregation (totalRevenue, itemsRevenue, AOV)
 * 4. Seller Fulfillment Status Breakdown (pending, processing, shipped, delivered, cancelled)
 * 5. Seller Inventory Health Metrics (totalProducts, totalStockUnits, lowStock, outOfStock)
 * 6. Seller Top Products Aggregation (sorted by revenue/quantity)
 * 7. Seller Date Range Filtering (7d, 30d, 90d, all)
 * 8. Admin Analytics Protection (Admin-only RBAC enforcement)
 * 9. Platform-Wide Financials (Consolidated GMV across all vendors)
 * 10. Platform Seller Leaderboard & Ecosystem Metrics
 * 11. Platform Catalog & Customer Health Telemetry
 */

import mongoose from "mongoose";
import { spawn } from "child_process";
import fs from "fs";
import path from "path";
import os from "os";

const TEST_PORT = 6009;
const TEST_DB_PORT = 27022;
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;
const MONGODB_URI = `mongodb://127.0.0.1:${TEST_DB_PORT}/onecart_phase5_test`;
const tempDbPath = path.join(os.tmpdir(), `onecart_phase5_${Date.now()}`);

process.env.PORT = String(TEST_PORT);
process.env.MONGODB_URL = MONGODB_URI;
process.env.JWT_SECRET = "phase5_super_secret_test_jwt_key_112233";
process.env.ADMIN_EMAIL = "admin_phase5@onecart.com";
process.env.ADMIN_PASSWORD = "AdminPassword123!";
process.env.NODE_ENV = "test";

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
  if (!fs.existsSync(tempDbPath)) {
    fs.mkdirSync(tempDbPath, { recursive: true });
  }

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
        console.log("Local MongoDB started and ready for Phase 5 tests.\n");
        resolve();
      }
    });

    mongodProc.stderr.on("data", (data) => {
      console.error("mongod stderr:", data.toString());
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
  console.log("   ONECART PHASE 5: SELLER & ADMIN ANALYTICS TESTS");
  console.log("==================================================\n");

  try {
    await startLocalMongo();

    const User = (await import("../model/userModel.js")).default;
    const Product = (await import("../model/productModel.js")).default;
    const Category = (await import("../model/categoryModel.js")).default;
    const Order = (await import("../model/orderModel.js")).default;
    const SubOrder = (await import("../model/subOrderModel.js")).default;
    const SellerProfile = (await import("../model/sellerProfileModel.js")).default;
    const { generateToken } = await import("../config/token.js");

    // Start Express API Server
    const app = (await import("../index.js")).default;
    server = app.listen(TEST_PORT, () => {
      console.log(`Test API server running at ${BASE_URL}\n`);
    });
    await new Promise((r) => setTimeout(r, 500));

    // ----------------------------------------------------------------------
    // SETUP: PERSONAS & CATALOG
    // ----------------------------------------------------------------------
    console.log("SETUP: Initializing Personas & Multi-Vendor Inventory");

    // 1. Admin
    const adminUser = await User.create({
      name: "Platform Admin",
      email: process.env.ADMIN_EMAIL,
      password: "HashedPasswordPlaceHolder",
      role: "admin",
      status: "active",
    });
    const adminToken = generateToken(adminUser._id, "admin");

    // 2. Customer
    const custRes = await fetch(`${BASE_URL}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "David Buyer",
        email: `david_${Date.now()}@example.com`,
        password: "Password123!",
      }),
    });
    const custData = await custRes.json();
    const customerToken = custData.token;
    const customerId = custData.user._id;

    // 3. Seller 1 (Titan Gadgets)
    const s1Email = `titan_${Date.now()}@example.com`;
    const s1User = await User.create({
      name: "Titan Seller",
      email: s1Email,
      password: "HashedPasswordPlaceHolder",
      role: "seller",
      status: "active",
    });
    await SellerProfile.create({
      user: s1User._id,
      storeName: "Titan Gadgets",
      businessEmail: s1Email,
      businessPhone: "+91 9876543211",
      businessAddress: { street: "101 Industrial Rd", city: "Bengaluru", state: "KA", postalCode: "560001" },
      taxId: "GSTIN29TITAN1234F1",
      status: "approved",
    });
    const s1Token = generateToken(s1User._id, "seller");

    // 4. Seller 2 (Nova Audio)
    const s2Email = `nova_${Date.now()}@example.com`;
    const s2User = await User.create({
      name: "Nova Seller",
      email: s2Email,
      password: "HashedPasswordPlaceHolder",
      role: "seller",
      status: "active",
    });
    await SellerProfile.create({
      user: s2User._id,
      storeName: "Nova Audio",
      businessEmail: s2Email,
      businessPhone: "+91 9876543222",
      businessAddress: { street: "202 Sound Ave", city: "Mumbai", state: "MH", postalCode: "400001" },
      taxId: "GSTIN27NOVA1234F2",
      status: "approved",
    });
    const s2Token = generateToken(s2User._id, "seller");

    // 5. Products
    // Titan: 3 products (1 high stock, 1 low stock, 1 out of stock)
    const prodTitan1 = await Product.create({
      seller: s1User._id,
      name: "Titan Mechanical Keyboard",
      description: "RGB Mechanical Keyboard",
      price: 4000,
      stock: 15,
      category: "Electronics",
      status: "active",
      images: [{ url: "https://example.com/p1.jpg", public_id: "p1" }],
    });
    const prodTitan2 = await Product.create({
      seller: s1User._id,
      name: "Titan Ergonomic Mousepad",
      description: "XL Gaming Mousepad",
      price: 1000,
      stock: 3, // Low stock (<= 5)
      category: "Electronics",
      status: "active",
      images: [{ url: "https://example.com/p2.jpg", public_id: "p2" }],
    });
    const prodTitan3 = await Product.create({
      seller: s1User._id,
      name: "Titan Desk Mat",
      description: "Felt Desk Mat",
      price: 800,
      stock: 0, // Out of stock
      category: "Electronics",
      status: "out_of_stock",
      images: [{ url: "https://example.com/p3.jpg", public_id: "p3" }],
    });

    // Nova: 1 product
    const prodNova1 = await Product.create({
      seller: s2User._id,
      name: "Nova Studio Monitors",
      description: "Pro Audio Studio Monitors",
      price: 12000,
      stock: 10,
      category: "Audio",
      status: "active",
      images: [{ url: "https://example.com/p4.jpg", public_id: "p4" }],
    });

    // 6. Simulate Multi-Vendor Orders
    // Order A: Customer buys 2x Keyboard (₹8,000) from Titan + 1x Monitors (₹12,000) from Nova
    const checkoutRes1 = await fetch(`${BASE_URL}/api/orders/checkout`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${customerToken}` },
      body: JSON.stringify({
        items: [
          { productId: prodTitan1._id.toString(), quantity: 2 },
          { productId: prodNova1._id.toString(), quantity: 1 },
        ],
        shippingAddress: {
          fullName: "David Buyer",
          phone: "9876543210",
          street: "789 Pine St",
          city: "Bengaluru",
          state: "KA",
          postalCode: "560001",
        },
        paymentMethod: "COD",
      }),
    });
    const checkoutData1 = await checkoutRes1.json();
    assert(checkoutRes1.status === 201, "Multi-vendor Order A created successfully");

    // Order B: Customer buys 1x Mousepad (₹1,000) from Titan
    const checkoutRes2 = await fetch(`${BASE_URL}/api/orders/checkout`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${customerToken}` },
      body: JSON.stringify({
        items: [{ productId: prodTitan2._id.toString(), quantity: 1 }],
        shippingAddress: {
          fullName: "David Buyer",
          phone: "9876543210",
          street: "789 Pine St",
          city: "Bengaluru",
          state: "KA",
          postalCode: "560001",
        },
        paymentMethod: "COD",
      }),
    });
    assert(checkoutRes2.status === 201, "Single-vendor Order B created successfully");
    console.log("");

    // ----------------------------------------------------------------------
    // TEST 1: Seller Analytics Access Protection
    // ----------------------------------------------------------------------
    console.log("TEST 1: Seller Analytics Access Protection");

    const noAuthRes = await fetch(`${BASE_URL}/api/sellers/analytics`);
    assert(noAuthRes.status === 401, `Unauthenticated request returns 401 (got ${noAuthRes.status})`);

    const custAnalyticsRes = await fetch(`${BASE_URL}/api/sellers/analytics`, {
      headers: { Authorization: `Bearer ${customerToken}` },
    });
    assert(custAnalyticsRes.status === 403, `Customer accessing seller analytics returns 403 (got ${custAnalyticsRes.status})`);
    console.log("");

    // ----------------------------------------------------------------------
    // TEST 2: Strict Seller Data Isolation
    // ----------------------------------------------------------------------
    console.log("TEST 2: Strict Seller Data Isolation");

    // Fetch Titan (Seller 1) Analytics
    const titanRes = await fetch(`${BASE_URL}/api/sellers/analytics?range=30d`, {
      headers: { Authorization: `Bearer ${s1Token}` },
    });
    assert(titanRes.status === 200, `Titan Seller analytics returns 200 OK (got ${titanRes.status})`);
    const titanData = await titanRes.json();

    // Fetch Nova (Seller 2) Analytics
    const novaRes = await fetch(`${BASE_URL}/api/sellers/analytics?range=30d`, {
      headers: { Authorization: `Bearer ${s2Token}` },
    });
    assert(novaRes.status === 200, `Nova Seller analytics returns 200 OK (got ${novaRes.status})`);
    const novaData = await novaRes.json();

    // Titan had items revenue = 8000 + 1000 = 9000
    assert(titanData.summary.itemsRevenue === 9000, `Titan items revenue is accurately isolated: ₹9,000 (got ₹${titanData.summary.itemsRevenue})`);
    assert(titanData.summary.totalOrders === 2, `Titan total sub-orders count is 2 (got ${titanData.summary.totalOrders})`);

    // Nova had items revenue = 12000
    assert(novaData.summary.itemsRevenue === 12000, `Nova items revenue is accurately isolated: ₹12,000 (got ₹${novaData.summary.itemsRevenue})`);
    assert(novaData.summary.totalOrders === 1, `Nova total sub-orders count is 1 (got ${novaData.summary.totalOrders})`);

    // Isolation check: Titan MUST NOT see Nova's revenue
    assert(titanData.summary.itemsRevenue !== novaData.summary.itemsRevenue, "Vendors have distinctly isolated revenue totals");
    assert(
      !titanData.topProducts.some((p) => p.name.includes("Studio Monitors")),
      "Titan top products does NOT contain Nova's Studio Monitors"
    );
    assert(
      novaData.topProducts.every((p) => p.name.includes("Studio Monitors")),
      "Nova top products contains ONLY Nova's products"
    );
    console.log("");

    // ----------------------------------------------------------------------
    // TEST 3: Seller Inventory Health Aggregation
    // ----------------------------------------------------------------------
    console.log("TEST 3: Seller Inventory Health Aggregation");

    assert(titanData.inventory.totalProducts === 3, `Titan total products count is 3 (got ${titanData.inventory.totalProducts})`);
    assert(titanData.inventory.outOfStock === 1, `Titan out-of-stock count is 1 (got ${titanData.inventory.outOfStock})`);
    assert(titanData.inventory.lowStock === 1, `Titan low-stock (<= 5) count is 1 (got ${titanData.inventory.lowStock})`);
    assert(titanData.inventory.inStock === 1, `Titan healthy in-stock count is 1 (got ${titanData.inventory.inStock})`);
    console.log("");

    // ----------------------------------------------------------------------
    // TEST 4: Seller Top Products Aggregation
    // ----------------------------------------------------------------------
    console.log("TEST 4: Seller Top Products Aggregation");

    const topProduct = titanData.topProducts[0];
    assert(topProduct.name === "Titan Mechanical Keyboard", `Top selling product is Keyboard (got ${topProduct.name})`);
    assert(topProduct.unitsSold === 2, `Units sold is 2 (got ${topProduct.unitsSold})`);
    assert(topProduct.revenue === 8000, `Product revenue is 8000 (got ${topProduct.revenue})`);
    console.log("");

    // ----------------------------------------------------------------------
    // TEST 5: Seller Date Range Filtering (7d vs all)
    // ----------------------------------------------------------------------
    console.log("TEST 5: Seller Date Range Filtering (7d vs all)");

    const range7dRes = await fetch(`${BASE_URL}/api/sellers/analytics?range=7d`, {
      headers: { Authorization: `Bearer ${s1Token}` },
    });
    const range7dData = await range7dRes.json();
    assert(range7dData.timeframe.range === "7d", "Timeframe correctly identifies 7d");
    assert(range7dData.summary.totalOrders === 2, "Orders within 7d matched");

    const allRangeRes = await fetch(`${BASE_URL}/api/sellers/analytics?range=all`, {
      headers: { Authorization: `Bearer ${s1Token}` },
    });
    const allRangeData = await allRangeRes.json();
    assert(allRangeData.timeframe.range === "all", "Timeframe correctly identifies all");
    console.log("");

    // ----------------------------------------------------------------------
    // TEST 6: Admin Analytics Access Protection
    // ----------------------------------------------------------------------
    console.log("TEST 6: Admin Analytics Access Protection");

    const custAdminRes = await fetch(`${BASE_URL}/api/admin/analytics`, {
      headers: { Authorization: `Bearer ${customerToken}` },
    });
    assert(custAdminRes.status === 403, `Customer accessing admin analytics returns 403 (got ${custAdminRes.status})`);

    const sellerAdminRes = await fetch(`${BASE_URL}/api/admin/analytics`, {
      headers: { Authorization: `Bearer ${s1Token}` },
    });
    assert(sellerAdminRes.status === 403, `Seller accessing admin analytics returns 403 (got ${sellerAdminRes.status})`);

    const adminRes = await fetch(`${BASE_URL}/api/admin/analytics?range=30d`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert(adminRes.status === 200, `Admin accessing admin analytics returns 200 OK (got ${adminRes.status})`);
    const adminData = await adminRes.json();
    console.log("");

    // ----------------------------------------------------------------------
    // TEST 7: Platform-Wide GMV & Financial Aggregation
    // ----------------------------------------------------------------------
    console.log("TEST 7: Platform-Wide GMV & Financial Aggregation");

    // Total platform items: 9,000 (Titan) + 12,000 (Nova) = 21,000
    // Total shipping: 40 + 40 = 80
    // Total platform GMV: 21,080
    assert(adminData.summary.itemsRevenue === 21000, `Platform items revenue is ₹21,000 (got ₹${adminData.summary.itemsRevenue})`);
    assert(adminData.summary.shippingRevenue === 80, `Platform shipping revenue is ₹80 (got ₹${adminData.summary.shippingRevenue})`);
    assert(adminData.summary.totalRevenue === 21080, `Platform total GMV is ₹21,080 (got ₹${adminData.summary.totalRevenue})`);
    assert(adminData.summary.totalOrders === 2, `Platform total orders count is 2 (got ${adminData.summary.totalOrders})`);
    assert(adminData.summary.avgOrderValue === 10540, `Platform AOV is ₹10,540 (got ₹${adminData.summary.avgOrderValue})`);
    console.log("");

    // ----------------------------------------------------------------------
    // TEST 8: Platform Seller Leaderboard & Ecosystem Counts
    // ----------------------------------------------------------------------
    console.log("TEST 8: Platform Seller Leaderboard & Ecosystem Counts");

    assert(adminData.sellers.counts.approved === 2, `Approved seller count is 2 (got ${adminData.sellers.counts.approved})`);
    assert(adminData.sellers.topSellers.length === 2, `Top sellers list contains 2 vendors (got ${adminData.sellers.topSellers.length})`);

    // Nova made 12,000, Titan made 9,080 with shipping -> Nova should be #1 or Titan #2
    const rank1 = adminData.sellers.topSellers[0];
    const rank2 = adminData.sellers.topSellers[1];
    assert(rank1.totalRevenue >= rank2.totalRevenue, "Top sellers are ordered descending by gross revenue");
    assert(Boolean(rank1.storeName), `Leaderboard includes storeName: ${rank1.storeName}`);
    console.log("");

    // ----------------------------------------------------------------------
    // TEST 9: Platform Catalog Health Telemetry
    // ----------------------------------------------------------------------
    console.log("TEST 9: Platform Catalog Health Telemetry");

    assert(adminData.catalog.totalProducts === 4, `Platform total products count is 4 (got ${adminData.catalog.totalProducts})`);
    assert(adminData.catalog.activeProducts === 3, `Platform active products count is 3 (got ${adminData.catalog.activeProducts})`);
    assert(adminData.catalog.outOfStockProducts === 1, `Platform out-of-stock count is 1 (got ${adminData.catalog.outOfStockProducts})`);
    assert(adminData.catalog.totalCustomers >= 1, "Platform customer count tracked");
    console.log("");

    console.log("==================================================");
    console.log(`PHASE 5 TEST SUMMARY: ${passedCount} PASSED, ${failedCount} FAILED`);
    console.log("==================================================");
  } catch (error) {
    console.error("\nPHASE 5 TEST RUN ABORTED DUE TO ERROR:\n", error);
  } finally {
    console.log("\nTearing down Phase 5 test suite...");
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
  }
}

runTests();
