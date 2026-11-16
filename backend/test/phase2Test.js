import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { spawn } from "child_process";
import fs from "fs";
import os from "os";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../.env") });

process.env.NODE_ENV = "test";
const TEST_PORT = 6006;
const MONGO_PORT = 27019;
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;
const MONGODB_TEST_URL = `mongodb://127.0.0.1:${MONGO_PORT}/onecart_phase2_test`;
process.env.MONGODB_URL = MONGODB_TEST_URL;

// Dynamically import modules after environment is configured
const { default: app } = await import("../index.js");
const { default: mongoose } = await import("mongoose");
const { default: User } = await import("../model/userModel.js");
const { default: SellerProfile } = await import("../model/sellerProfileModel.js");
const { default: Product } = await import("../model/productModel.js");
const { default: Category } = await import("../model/categoryModel.js");

let mongodProc = null;
let server = null;
let passedCount = 0;
let failedCount = 0;
const tempDbPath = path.join(os.tmpdir(), `onecart_phase2_test_${Date.now()}`);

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
        console.log("Local MongoDB started and ready for Phase 2 tests.\n");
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
  console.log("   ONECART PHASE 2: MULTI-VENDOR PRODUCT TESTS");
  console.log("==================================================\n");

  await startLocalMongod();
  await mongoose.connect(MONGODB_TEST_URL);
  console.log(`Mongoose connected to ${MONGODB_TEST_URL}`);

  server = app.listen(TEST_PORT, "127.0.0.1", () => {
    console.log(`Test API server running at ${BASE_URL}\n`);
  });

  const timestamp = Date.now();
  const password = "Password@1234";

  // Personas
  let adminToken = "";
  let seller1Token = "";
  let seller2Token = "";
  let pendingSellerToken = "";
  let customerToken = "";

  let categoryId = "";
  let product1Id = "";
  let product2Id = "";

  try {
    // ----------------------------------------------------------------------
    // SETUP: Register Admin, 2 Approved Sellers, 1 Pending Seller, 1 Customer
    // ----------------------------------------------------------------------
    console.log("SETUP: Initializing Personas");

    // Admin login
    const adminRes = await fetch(`${BASE_URL}/api/auth/adminLogin`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD }),
    });
    const adminData = await adminRes.json();
    adminToken = adminData.token;
    assert(Boolean(adminToken), "Admin authenticated");

    // Helper: Register & Approve Seller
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
          businessAddress: { street: "123 Main St", city: "Bengaluru", state: "KA", postalCode: "560001" },
          taxId: "GST12345",
        }),
      });
      const applyData = await applyRes.json();

      // Admin approves
      await fetch(`${BASE_URL}/api/admin/sellers/${applyData.application._id}/approve`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${adminToken}` },
      });

      // Login to get fresh token with role: 'seller'
      const loginRes = await fetch(`${BASE_URL}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const loginData = await loginRes.json();
      return loginData.token;
    }

    seller1Token = await createApprovedSeller("Seller Alpha", `seller_alpha_${timestamp}@test.com`, `Alpha Store ${timestamp}`);
    assert(Boolean(seller1Token), "Seller 1 (Alpha) created and approved");

    seller2Token = await createApprovedSeller("Seller Beta", `seller_beta_${timestamp}@test.com`, `Beta Store ${timestamp}`);
    assert(Boolean(seller2Token), "Seller 2 (Beta) created and approved");

    // Pending Seller (not approved)
    const regPendingRes = await fetch(`${BASE_URL}/api/auth/registration`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Pending User", email: `pending_${timestamp}@test.com`, password }),
    });
    const regPendingData = await regPendingRes.json();
    await fetch(`${BASE_URL}/api/sellers/apply`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${regPendingData.token}` },
      body: JSON.stringify({
        storeName: `Pending Store ${timestamp}`,
        businessEmail: `pending_${timestamp}@test.com`,
        businessPhone: "+91 9876543210",
        businessAddress: { street: "Road 1", city: "Delhi", state: "DL", postalCode: "110001" },
        taxId: "TAX999",
      }),
    });
    pendingSellerToken = regPendingData.token;
    assert(Boolean(pendingSellerToken), "Pending Seller created (unapproved)");

    // Regular Customer
    const regCustRes = await fetch(`${BASE_URL}/api/auth/registration`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Regular Customer", email: `customer_${timestamp}@test.com`, password }),
    });
    const regCustData = await regCustRes.json();
    customerToken = regCustData.token;
    assert(Boolean(customerToken), "Regular Customer created");
    console.log("");

    // ----------------------------------------------------------------------
    // TEST 1: Category Management (Admin CRUD & Public Retrieval)
    // ----------------------------------------------------------------------
    console.log("TEST 1: Category Management (Admin CRUD & Public Retrieval)");
    const createCatRes = await fetch(`${BASE_URL}/api/categories`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        name: "Electronics",
        description: "Gadgets and devices",
      }),
    });
    const createCatData = await createCatRes.json();
    assert(createCatRes.status === 201, `Admin can create category (got ${createCatRes.status})`);
    assert(createCatData.category.slug === "electronics", `Category slug automatically generated: 'electronics'`);
    categoryId = createCatData.category._id;

    // Public gets active categories
    const getCatRes = await fetch(`${BASE_URL}/api/categories`);
    const getCatData = await getCatRes.json();
    assert(getCatRes.status === 200, `Public categories endpoint returns 200 (got ${getCatRes.status})`);
    assert(getCatData.categories.some((c) => c.name === "Electronics"), "New category is in public list");

    // Customer cannot create category
    const custCatRes = await fetch(`${BASE_URL}/api/categories`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${customerToken}` },
      body: JSON.stringify({ name: "Forbidden Category" }),
    });
    assert(custCatRes.status === 403, `Customer creating category returns 403 (got ${custCatRes.status})`);
    console.log("");

    // ----------------------------------------------------------------------
    // TEST 2: Product Creation by Authorized Seller & Authorization Boundaries
    // ----------------------------------------------------------------------
    console.log("TEST 2: Product Creation & Authorization Boundaries");

    // Unauthenticated user cannot create product
    const noAuthProdRes = await fetch(`${BASE_URL}/api/products`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Ghost Product", price: 100, category: "Electronics" }),
    });
    assert(noAuthProdRes.status === 401, `Unauthenticated product creation returns 401 (got ${noAuthProdRes.status})`);

    // Regular Customer cannot create product
    const custProdRes = await fetch(`${BASE_URL}/api/products`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${customerToken}` },
      body: JSON.stringify({ name: "Customer Product", price: 100, category: "Electronics" }),
    });
    assert(custProdRes.status === 403, `Customer product creation returns 403 (got ${custProdRes.status})`);

    // Pending Seller cannot create product
    const pendingProdRes = await fetch(`${BASE_URL}/api/products`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${pendingSellerToken}` },
      body: JSON.stringify({ name: "Pending Product", price: 100, category: "Electronics" }),
    });
    assert(pendingProdRes.status === 403, `Pending seller product creation returns 403 (got ${pendingProdRes.status})`);

    // Seller 1 creates Product 1
    const p1Res = await fetch(`${BASE_URL}/api/products`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${seller1Token}` },
      body: JSON.stringify({
        name: "Wireless Noise-Canceling Headphones",
        description: "High-fidelity sound with 30-hour battery life",
        price: 4999,
        category: "Electronics",
        subCategory: "Audio",
        sizes: ["Standard", "Pro"],
        stock: 25,
        bestSeller: true,
      }),
    });
    const p1Data = await p1Res.json();
    assert(p1Res.status === 201, `Seller 1 product creation returns 201 (got ${p1Res.status})`);
    assert(p1Data.product.stock === 25, "Product inventory initialized to 25");
    assert(p1Data.product.status === "active", "Product status is 'active'");
    assert(Boolean(p1Data.product.image1), "image1 fallback generated for backward compatibility");
    product1Id = p1Data.product._id;

    // Seller 2 creates Product 2
    const p2Res = await fetch(`${BASE_URL}/api/products`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${seller2Token}` },
      body: JSON.stringify({
        name: "Mechanical Gaming Keyboard RGB",
        description: "Tactile mechanical switches with customizable RGB lighting",
        price: 2999,
        category: "Electronics",
        subCategory: "Gaming",
        stock: 10,
        bestSeller: false,
      }),
    });
    const p2Data = await p2Res.json();
    assert(p2Res.status === 201, `Seller 2 product creation returns 201 (got ${p2Res.status})`);
    product2Id = p2Data.product._id;
    console.log("");

    // ----------------------------------------------------------------------
    // TEST 3: Seller Product Isolation (My Products Endpoint)
    // ----------------------------------------------------------------------
    console.log("TEST 3: Seller Product Isolation");
    const myProdRes = await fetch(`${BASE_URL}/api/products/seller/my-products`, {
      headers: { Authorization: `Bearer ${seller1Token}` },
    });
    const myProdData = await myProdRes.json();
    assert(myProdRes.status === 200, `Seller 1 fetching my-products returns 200 (got ${myProdRes.status})`);
    const seller1HasP1 = myProdData.products.some((p) => p._id === product1Id);
    const seller1HasP2 = myProdData.products.some((p) => p._id === product2Id);
    assert(seller1HasP1 === true, "Seller 1 sees Product 1");
    assert(seller1HasP2 === false, "Seller 1 CANNOT see Seller 2's Product 2 in my-products list");
    console.log("");

    // ----------------------------------------------------------------------
    // TEST 4: Server-Side Ownership Checks (IDOR Prevention on Update & Delete)
    // ----------------------------------------------------------------------
    console.log("TEST 4: Server-Side Ownership Checks (IDOR Prevention)");

    // Seller 1 updates Product 1 (Authorized)
    const updateOwnRes = await fetch(`${BASE_URL}/api/products/${product1Id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${seller1Token}` },
      body: JSON.stringify({
        price: 4599,
        description: "Updated description with bonus carry case included",
      }),
    });
    const updateOwnData = await updateOwnRes.json();
    assert(updateOwnRes.status === 200, `Seller 1 updating their own product returns 200 (got ${updateOwnRes.status})`);
    assert(updateOwnData.product.price === 4599, "Price updated to 4599");

    // MALICIOUS: Seller 1 attempts to modify Seller 2's Product 2 (Must be 403 Forbidden)
    const hackUpdateRes = await fetch(`${BASE_URL}/api/products/${product2Id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${seller1Token}` },
      body: JSON.stringify({
        price: 1, // Attempted defacement
      }),
    });
    assert(hackUpdateRes.status === 403, `Seller 1 modifying Seller 2's product is blocked with 403 Forbidden (got ${hackUpdateRes.status})`);

    // Verify Product 2 price was NOT modified in the database
    const p2Check = await Product.findById(product2Id);
    assert(p2Check.price === 2999, "Database verifies Product 2 price remained unchanged at 2999");

    // MALICIOUS: Seller 1 attempts to delete Seller 2's Product 2 (Must be 403 Forbidden)
    const hackDeleteRes = await fetch(`${BASE_URL}/api/products/${product2Id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${seller1Token}` },
    });
    assert(hackDeleteRes.status === 403, `Seller 1 deleting Seller 2's product is blocked with 403 Forbidden (got ${hackDeleteRes.status})`);
    console.log("");

    // ----------------------------------------------------------------------
    // TEST 5: Inventory Tracking & Quick Stock Adjustment
    // ----------------------------------------------------------------------
    console.log("TEST 5: Inventory Tracking & Quick Stock Adjustment");

    // Update stock to 5
    const stockRes = await fetch(`${BASE_URL}/api/products/${product1Id}/stock`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${seller1Token}` },
      body: JSON.stringify({ stock: 5 }),
    });
    const stockData = await stockRes.json();
    assert(stockRes.status === 200, `Stock adjustment returns 200 (got ${stockRes.status})`);
    assert(stockData.stock === 5, "Stock updated to 5");

    // Update stock to 0 (auto-toggles status to 'out_of_stock')
    const stockZeroRes = await fetch(`${BASE_URL}/api/products/${product1Id}/stock`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${seller1Token}` },
      body: JSON.stringify({ stock: 0 }),
    });
    const stockZeroData = await stockZeroRes.json();
    assert(stockZeroData.stock === 0, "Stock updated to 0");
    assert(stockZeroData.status === "out_of_stock", "Product status auto-switched to 'out_of_stock' when stock is 0");

    // Reset stock to 15
    await fetch(`${BASE_URL}/api/products/${product1Id}/stock`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${seller1Token}` },
      body: JSON.stringify({ stock: 15 }),
    });
    console.log("");

    // ----------------------------------------------------------------------
    // TEST 6: Public Catalog Search, Filtering, Sorting and Pagination
    // ----------------------------------------------------------------------
    console.log("TEST 6: Search, Filtering, Sorting and Pagination");

    // Search by keyword "Headphones"
    const searchRes = await fetch(`${BASE_URL}/api/products?search=Headphones`);
    const searchData = await searchRes.json();
    assert(searchRes.status === 200, `Search endpoint returns 200 (got ${searchRes.status})`);
    assert(searchData.products.length >= 1, "Keyword search matched products");
    assert(searchData.products.some((p) => p.name.includes("Headphones")), "Matched product contains 'Headphones'");

    // Filter by Category
    const catFilterRes = await fetch(`${BASE_URL}/api/products?category=Electronics`);
    const catFilterData = await catFilterRes.json();
    assert(catFilterData.products.every((p) => p.category === "Electronics"), "Category filter only returned 'Electronics'");

    // Filter by Price Range: minPrice=2000 & maxPrice=3500 (should match Product 2 at 2999)
    const priceFilterRes = await fetch(`${BASE_URL}/api/products?minPrice=2000&maxPrice=3500`);
    const priceFilterData = await priceFilterRes.json();
    assert(priceFilterData.products.some((p) => p._id === product2Id), "Price filter matched Product 2");
    assert(!priceFilterData.products.some((p) => p._id === product1Id), "Price filter excluded Product 1 (4599 > 3500)");

    // Sort by Price Low to High
    const sortAscRes = await fetch(`${BASE_URL}/api/products?sort=low-high`);
    const sortAscData = await sortAscRes.json();
    const pricesAsc = sortAscData.products.map((p) => p.price);
    const isSortedAsc = pricesAsc.every((val, i, arr) => !i || arr[i - 1] <= val);
    assert(isSortedAsc, "Sort 'low-high' correctly returned products in ascending price order");

    // Pagination
    const pageRes = await fetch(`${BASE_URL}/api/products?page=1&limit=1`);
    const pageData = await pageRes.json();
    assert(pageData.limit === 1, "Pagination limit respected (1 product per page)");
    assert(pageData.products.length === 1, "Returns exactly 1 product");
    assert(pageData.totalPages >= 2, "Calculates correct totalPages");
    console.log("");

    // ----------------------------------------------------------------------
    // TEST 7: Single Product View with Seller Information
    // ----------------------------------------------------------------------
    console.log("TEST 7: Single Product View with Seller Information");
    const detailRes = await fetch(`${BASE_URL}/api/products/${product1Id}`);
    const detailData = await detailRes.json();
    assert(detailRes.status === 200, `Single product view returns 200 (got ${detailRes.status})`);
    assert(detailData.product.name === "Wireless Noise-Canceling Headphones", "Product name matches");
    assert(Boolean(detailData.sellerStore), "Seller public store profile populated");
    assert(detailData.sellerStore.storeName.includes("Alpha Store"), `Store name '${detailData.sellerStore.storeName}' attached`);
    console.log("");

    // ----------------------------------------------------------------------
    // TEST 8: Admin Product Moderation & Deletion
    // ----------------------------------------------------------------------
    console.log("TEST 8: Admin Product Moderation & Deletion");

    // Admin lists all products platform-wide
    const adminProdRes = await fetch(`${BASE_URL}/api/admin/products`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const adminProdData = await adminProdRes.json();
    assert(adminProdRes.status === 200, `Admin product list returns 200 (got ${adminProdRes.status})`);
    assert(adminProdData.products.length >= 2, "Admin sees products across all sellers");

    // Admin moderates Product 2 status to 'archived'
    const modRes = await fetch(`${BASE_URL}/api/admin/products/${product2Id}/status`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ status: "archived" }),
    });
    const modData = await modRes.json();
    assert(modRes.status === 200, `Admin moderating product status returns 200 (got ${modRes.status})`);
    assert(modData.product.status === "archived", "Product 2 status updated to 'archived'");

    // Verify archived product is excluded from public catalog
    const publicAfterArchiveRes = await fetch(`${BASE_URL}/api/products`);
    const publicAfterArchiveData = await publicAfterArchiveRes.json();
    assert(!publicAfterArchiveData.products.some((p) => p._id === product2Id), "Archived product is hidden from public storefront");

    // Admin force deletes Product 2
    const adminDeleteRes = await fetch(`${BASE_URL}/api/admin/products/${product2Id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert(adminDeleteRes.status === 200, `Admin deleting product returns 200 (got ${adminDeleteRes.status})`);
    const p2DeletedCheck = await Product.findById(product2Id);
    assert(p2DeletedCheck === null, "Product 2 completely removed from database");

    // Seller 1 deletes their own Product 1
    const sellerDeleteRes = await fetch(`${BASE_URL}/api/products/${product1Id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${seller1Token}` },
    });
    assert(sellerDeleteRes.status === 200, `Seller 1 deleting their own product returns 200 (got ${sellerDeleteRes.status})`);
    const p1DeletedCheck = await Product.findById(product1Id);
    assert(p1DeletedCheck === null, "Product 1 completely removed from database");
    console.log("");

    // ----------------------------------------------------------------------
    // TEST 9: Storefront Backward Compatibility (/api/product/list)
    // ----------------------------------------------------------------------
    console.log("TEST 9: Storefront Backward Compatibility (/api/product/list)");
    const legacyListRes = await fetch(`${BASE_URL}/api/product/list`);
    const legacyListData = await legacyListRes.json();
    assert(legacyListRes.status === 200, `Legacy /api/product/list returns 200 (got ${legacyListRes.status})`);
    assert(Array.isArray(legacyListData), "Legacy /api/product/list returns raw Array for existing ShopContext & Lists pages");
    console.log("");

    console.log("==================================================");
    console.log(`PHASE 2 TEST SUMMARY: ${passedCount} PASSED, ${failedCount} FAILED`);
    console.log("==================================================");
  } catch (error) {
    console.error("\nTEST RUN ABORTED DUE TO ERROR:\n", error);
  } finally {
    console.log("\nTearing down Phase 2 test suite...");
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
