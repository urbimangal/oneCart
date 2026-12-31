import mongoose from "mongoose";
import { startTestMongod, stopTestMongod } from "./testHelper.js";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "ai_phase8_test_secret_min_32_characters_long";
process.env.ADMIN_EMAIL = "admin@ai-test.com";
process.env.ADMIN_PASSWORD = "AdminPassword123!";
delete process.env.GEMINI_API_KEY;
process.env.MONGODB_URL = "mongodb://127.0.0.1:27024/onecart_phase8_ai_test";

const { default: app } = await import("../index.js");
const { default: User } = await import("../model/userModel.js");
const { default: Product } = await import("../model/productModel.js");
const { default: SellerProfile } = await import("../model/sellerProfileModel.js");
const { default: Order } = await import("../model/orderModel.js");
const { default: SubOrder } = await import("../model/subOrderModel.js");
const { sanitizeExtractedCriteria } = await import("../services/geminiService.js");
const { generateToken } = await import("../config/token.js");

let passed = 0;
let failed = 0;
const assert = (cond, msg) => {
  if (cond) {
    passed++;
    console.log("  [PASS]", msg);
  } else {
    failed++;
    console.error("  [FAIL]", msg);
  }
};

await startTestMongod(27024);
await mongoose.connect(process.env.MONGODB_URL);
const server = app.listen(0);
const base = `http://127.0.0.1:${server.address().port}`;

try {
  console.log("Phase 8: AI Shopping Assistant, Search, Compare & Recommendations Tests\n");

  console.log("1. Criteria Sanitization Unit Checks");
  const c1 = sanitizeExtractedCriteria({
    keywords: ["  shirt ", "a", "casual"],
    category: "Men",
    subCategory: "TopWear",
    minPrice: 2000,
    maxPrice: 1000,
    sizes: ["m", " xl "],
    inStock: 1,
    bestSeller: true,
    minRating: 9,
    sort: "drop_table",
    intentSummary: "Men shirts",
  });
  assert(c1.keywords.length === 2 && c1.keywords[0] === "shirt", "Trims keywords and drops <2-char entries");
  assert(c1.minPrice === null && c1.maxPrice === 1000, "Drops inverted minPrice > maxPrice");
  assert(c1.sizes.includes("M") && c1.sizes.includes("XL"), "Normalizes sizes to uppercase");
  assert(c1.minRating === 5, "Clamps minRating to max 5");
  assert(c1.sort === "relevance", "Rejects unknown sort values back to 'relevance'");

  console.log("\n2. Unconfigured Gemini API Graceful Handling");
  const statusRes = await fetch(`${base}/api/ai/status`);
  const statusData = await statusRes.json();
  assert(statusRes.status === 200 && statusData.configured === false, "GET /api/ai/status reports configured=false safely");

  const uncfgAssist = await fetch(`${base}/api/ai/assistant`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query: "casual shirts under 2000" }),
  });
  const uncfgData = await uncfgAssist.json();
  assert(uncfgAssist.status === 503 && uncfgData.code === "AI_NOT_CONFIGURED", "POST /api/ai/assistant returns 503 AI_NOT_CONFIGURED when key missing");

  const uncfgSearch = await fetch(`${base}/api/ai/search`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query: "winter jackets for women" }),
  });
  const uncfgSearchData = await uncfgSearch.json();
  assert(uncfgSearch.status === 503 && uncfgSearchData.code === "AI_NOT_CONFIGURED", "POST /api/ai/search returns 503 AI_NOT_CONFIGURED when key missing");

  console.log("\n3. Request Input Validation");
  const badAssist = await fetch(`${base}/api/ai/assistant`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query: "a" }),
  });
  assert(badAssist.status === 400, "Rejects too-short assistant query with 400");

  const tooLongAssist = await fetch(`${base}/api/ai/assistant`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query: "x".repeat(305) }),
  });
  assert(tooLongAssist.status === 400, "Rejects overlong assistant query with 400");

  const badCompare = await fetch(`${base}/api/ai/compare`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ productIds: ["not-an-id"] }),
  });
  assert(badCompare.status === 400, "Rejects invalid/fewer-than-2 compare IDs with 400");

  console.log("\n4. Empty Database Recommendations");
  const emptyRec = await fetch(`${base}/api/ai/recommendations`);
  const emptyRecData = await emptyRec.json();
  assert(emptyRec.status === 200 && emptyRecData.products.length === 0 && emptyRecData.mode === "catalog", "Empty DB returns honest catalog mode with 0 products");

  console.log("\n5. Seeded Real Catalog: Compare & Recommendations");
  const seller = await User.create({ name: "Alpha Seller", email: "seller@ai-test.com", password: "hashed_password_123", role: "seller" });
  await SellerProfile.create({
    user: seller._id,
    storeName: "Alpha Apparel",
    status: "approved",
    businessEmail: "seller@ai-test.com",
    businessPhone: "9876543210",
    taxId: "TESTPAN1234A",
    businessAddress: {
      street: "100 Market St",
      city: "Mumbai",
      state: "MH",
      postalCode: "400001",
    },
  });
  const customer = await User.create({ name: "Buyer One", email: "buyer@ai-test.com", password: "hashed_password_123", role: "customer" });

  const pMen1 = await Product.create({ seller: seller._id, name: "Classic Cotton Shirt", description: "Breathable casual shirt", price: 1499, category: "Men", subCategory: "TopWear", sizes: ["M", "L"], stock: 12, status: "active", bestSeller: true });
  const pMen2 = await Product.create({ seller: seller._id, name: "Slim Oxford Shirt", description: "Smart office shirt", price: 1899, category: "Men", subCategory: "TopWear", sizes: ["S", "M"], stock: 8, status: "active" });
  const pWomen = await Product.create({ seller: seller._id, name: "Women Winter Coat", description: "Warm wool blend coat", price: 2999, category: "Women", subCategory: "WinterWear", sizes: ["M"], stock: 5, status: "active", bestSeller: true });
  const pArchived = await Product.create({ seller: seller._id, name: "Hidden Archived Item", description: "Must never appear", price: 499, category: "Men", subCategory: "TopWear", stock: 5, status: "archived" });

  const cmpRes = await fetch(`${base}/api/ai/compare`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ productIds: [String(pMen1._id), String(pMen2._id)] }),
  });
  const cmpData = await cmpRes.json();
  assert(cmpRes.status === 200 && cmpData.products.length === 2, "Compare returns 2 real MongoDB products");
  assert(cmpData.products.some((p) => p.storeName === "Alpha Apparel"), "Compare populates real SellerProfile storeName");
  assert(cmpData.aiAvailable === false && cmpData.aiInsights === null, "Compare gracefully sets aiAvailable=false when Gemini key unset");

  const cmpArchived = await fetch(`${base}/api/ai/compare`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ productIds: [String(pMen1._id), String(pArchived._id)] }),
  });
  assert(cmpArchived.status === 404, "Compare excludes archived products (returns 404 when fewer than 2 public)");

  // Guest with no history => honest catalog mode
  const guestRec = await fetch(`${base}/api/ai/recommendations`);
  const guestRecData = await guestRec.json();
  assert(guestRecData.mode === "catalog" && guestRecData.products.length === 3, "Guest with no history gets honest 'catalog' mode (excludes archived)");

  // Guest with recently viewed Men product => personalized Men recommendations excluding viewed item
  const viewedRec = await fetch(`${base}/api/ai/recommendations?recentIds=${pMen1._id}`);
  const viewedRecData = await viewedRec.json();
  assert(viewedRecData.mode === "personalized", "Guest with recently viewed ID gets 'personalized' mode");
  assert(viewedRecData.products.every((p) => p.category === "Men" && p._id !== String(pMen1._id)), "Browsing-based recommendations match category and exclude already viewed item");

  // Logged-in customer with past Women order => personalized from order history
  const order = await Order.create({
    customer: customer._id,
    orderNumber: "ORD-AI-TEST-1",
    shippingAddress: { fullName: "Buyer", phone: "9876543210", street: "123 St", city: "Mumbai", state: "MH", postalCode: "400001" },
    paymentMethod: "COD",
    itemsPrice: 2999,
    shippingPrice: 40,
    totalPrice: 3039,
  });
  await SubOrder.create({
    parentOrder: order._id,
    customer: customer._id,
    seller: seller._id,
    subOrderNumber: "SUB-AI-TEST-1",
    items: [{ product: pWomen._id, name: pWomen.name, price: pWomen.price, size: "M", quantity: 1, subtotal: pWomen.price }],
    subtotal: pWomen.price,
    totalAmount: pWomen.price,
    fulfillmentStatus: "delivered",
  });
  const pWomen2 = await Product.create({ seller: seller._id, name: "Women Knit Sweater", description: "Soft winter knit", price: 1699, category: "Women", subCategory: "WinterWear", sizes: ["M"], stock: 6, status: "active" });
  const custToken = generateToken(customer._id, "customer");
  const authRec = await fetch(`${base}/api/ai/recommendations`, {
    headers: { Cookie: `token=${custToken}` },
  });
  const authRecData = await authRec.json();
  assert(authRecData.mode === "personalized" && authRecData.reason.includes("past orders"), "Logged-in customer gets order-history-backed recommendations");
  assert(authRecData.products.some((p) => p._id === String(pWomen2._id)), "Order-based recommendations include matching category product");

  console.log(`\nPHASE 8 TEST SUMMARY: ${passed} PASSED, ${failed} FAILED`);
} catch (err) {
  failed++;
  console.error("PHASE 8 TEST ERROR:", err);
} finally {
  server.close();
  await mongoose.disconnect();
  await stopTestMongod();
  process.exit(failed > 0 ? 1 : 0);
}
