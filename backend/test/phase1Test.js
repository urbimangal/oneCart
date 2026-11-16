import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { spawn } from "child_process";
import fs from "fs";
import os from "os";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../.env") });

process.env.NODE_ENV = "test";
const TEST_PORT = 6005;
const MONGO_PORT = 27018;
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;
const MONGODB_TEST_URL = `mongodb://127.0.0.1:${MONGO_PORT}/onecart_test`;
process.env.MONGODB_URL = MONGODB_TEST_URL;

// Dynamically import modules after environment is configured
const { default: app } = await import("../index.js");
const { default: mongoose } = await import("mongoose");
const { default: jwt } = await import("jsonwebtoken");
const { default: User } = await import("../model/userModel.js");
const { default: SellerProfile } = await import("../model/sellerProfileModel.js");

let mongodProc = null;
let server = null;
let passedCount = 0;
let failedCount = 0;
const tempDbPath = path.join(os.tmpdir(), `onecart_test_${Date.now()}`);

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
        console.log("Local MongoDB started and ready for connections.\n");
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
  console.log("   ONECART PHASE 1: RBAC & AUTH TEST SUITE");
  console.log("==================================================\n");

  await startLocalMongod();
  await mongoose.connect(MONGODB_TEST_URL);
  console.log(`Mongoose connected to ${MONGODB_TEST_URL}`);

  server = app.listen(TEST_PORT, "127.0.0.1", () => {
    console.log(`Test API server running at ${BASE_URL}\n`);
  });

  const timestamp = Date.now();
  const customerEmail = `customer_${timestamp}@test.com`;
  const sellerEmail = `seller_${timestamp}@test.com`;
  const seller2Email = `seller2_${timestamp}@test.com`;
  const password = "Password@1234";

  let customerToken = "";
  let sellerToken = "";
  let seller2Token = "";
  let adminToken = "";
  let seller1ApplicationId = "";
  let seller2ApplicationId = "";

  try {
    // ----------------------------------------------------------------------
    // TEST 1: Customer Registration & Login
    // ----------------------------------------------------------------------
    console.log("TEST 1: Customer Registration & Login");
    const regRes = await fetch(`${BASE_URL}/api/auth/registration`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Test Customer",
        email: customerEmail,
        password: password,
      }),
    });
    const regData = await regRes.json();
    assert(regRes.status === 201, `Customer registration returns 201 (got ${regRes.status})`);
    assert(regData.success === true, "Response has success: true");
    assert(regData.user.role === "customer", `Customer role is 'customer' (got ${regData.user.role})`);
    assert(regData.user.password === undefined, "Password hash is NOT exposed in response");
    assert(Boolean(regData.token), "JWT token returned in registration response");

    // Login
    const loginRes = await fetch(`${BASE_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: customerEmail, password: password }),
    });
    const loginData = await loginRes.json();
    assert(loginRes.status === 200, `Customer login returns 200 (got ${loginRes.status})`);
    assert(loginData.user.role === "customer", "Login user role is 'customer'");
    assert(loginData.user.password === undefined, "Password hash is NOT exposed on login");
    customerToken = loginData.token;
    console.log("");

    // ----------------------------------------------------------------------
    // TEST 2: Customer Cannot Access Seller or Admin Routes
    // ----------------------------------------------------------------------
    console.log("TEST 2: Customer Cannot Access Seller or Admin Routes");
    const custAdminRes = await fetch(`${BASE_URL}/api/admin/sellers`, {
      headers: { Authorization: `Bearer ${customerToken}` },
    });
    assert(custAdminRes.status === 403, `Customer accessing admin endpoint returns 403 (got ${custAdminRes.status})`);

    const custSellerRes = await fetch(`${BASE_URL}/api/sellers/dashboard`, {
      headers: { Authorization: `Bearer ${customerToken}` },
    });
    assert(custSellerRes.status === 403, `Customer accessing seller dashboard returns 403 (got ${custSellerRes.status})`);
    console.log("");

    // ----------------------------------------------------------------------
    // TEST 3: Seller Application & Pending Status Protection
    // ----------------------------------------------------------------------
    console.log("TEST 3: Seller Application & Pending Status Protection");
    // Register future seller user
    const regSellerRes = await fetch(`${BASE_URL}/api/auth/registration`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Test Seller 1",
        email: sellerEmail,
        password: password,
      }),
    });
    const regSellerData = await regSellerRes.json();
    sellerToken = regSellerData.token;

    // Apply for seller account
    const applyRes = await fetch(`${BASE_URL}/api/sellers/apply`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${sellerToken}`,
      },
      body: JSON.stringify({
        storeName: `Elite Store ${timestamp}`,
        storeDescription: "Premium electronics and accessories",
        businessEmail: sellerEmail,
        businessPhone: "+91 9876543210",
        businessAddress: {
          street: "123 Market Road",
          city: "Mumbai",
          state: "Maharashtra",
          postalCode: "400001",
        },
        taxId: "GSTIN27AAAAA0000A1Z5",
      }),
    });
    const applyData = await applyRes.json();
    assert(applyRes.status === 201, `Seller application returns 201 (got ${applyRes.status})`);
    assert(applyData.application.status === "pending", `Application status is 'pending' (got ${applyData.application.status})`);
    seller1ApplicationId = applyData.application._id;

    // Verify duplicate application while pending is rejected
    const dupApplyRes = await fetch(`${BASE_URL}/api/sellers/apply`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${sellerToken}`,
      },
      body: JSON.stringify({
        storeName: `Another Store ${timestamp}`,
        businessEmail: sellerEmail,
        businessPhone: "+91 9876543210",
        businessAddress: { street: "X", city: "Y", state: "Z", postalCode: "100" },
        taxId: "GST123",
      }),
    });
    assert(dupApplyRes.status === 400, `Duplicate pending application returns 400 (got ${dupApplyRes.status})`);

    // Verify pending seller CANNOT access seller dashboard
    const pendingDashRes = await fetch(`${BASE_URL}/api/sellers/dashboard`, {
      headers: { Authorization: `Bearer ${sellerToken}` },
    });
    assert(pendingDashRes.status === 403, `Pending seller accessing dashboard returns 403 (got ${pendingDashRes.status})`);
    console.log("");

    // ----------------------------------------------------------------------
    // TEST 4: Admin Login & Application Approval Flow
    // ----------------------------------------------------------------------
    console.log("TEST 4: Admin Login & Application Approval Flow");
    const adminLoginRes = await fetch(`${BASE_URL}/api/auth/adminLogin`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: process.env.ADMIN_EMAIL,
        password: process.env.ADMIN_PASSWORD,
      }),
    });
    const adminLoginData = await adminLoginRes.json();
    assert(adminLoginRes.status === 200, `Admin login returns 200 (got ${adminLoginRes.status})`);
    assert(adminLoginData.user.role === "admin", `Admin user has role 'admin' (got ${adminLoginData.user.role})`);
    adminToken = adminLoginData.token;

    // Admin views pending applications
    const pendingListRes = await fetch(`${BASE_URL}/api/admin/sellers?status=pending`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const pendingListData = await pendingListRes.json();
    assert(pendingListRes.status === 200, `Admin fetching pending applications returns 200 (got ${pendingListRes.status})`);
    const foundApp = pendingListData.applications.some((app) => app._id === seller1ApplicationId);
    assert(foundApp, "Newly submitted seller application is present in admin pending list");

    // Admin approves seller 1
    const approveRes = await fetch(`${BASE_URL}/api/admin/sellers/${seller1ApplicationId}/approve`, {
      method: "PUT",
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const approveData = await approveRes.json();
    assert(approveRes.status === 200, `Admin approving seller returns 200 (got ${approveRes.status})`);
    assert(approveData.application.status === "approved", "Seller status updated to 'approved'");

    // Re-login seller 1 to obtain fresh token with updated 'seller' role
    const sellerLoginRes = await fetch(`${BASE_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: sellerEmail, password: password }),
    });
    const sellerLoginData = await sellerLoginRes.json();
    assert(sellerLoginData.user.role === "seller", `Seller role is now 'seller' (got ${sellerLoginData.user.role})`);
    sellerToken = sellerLoginData.token;

    // Approved seller can now access seller dashboard!
    const approvedDashRes = await fetch(`${BASE_URL}/api/sellers/dashboard`, {
      headers: { Authorization: `Bearer ${sellerToken}` },
    });
    const approvedDashData = await approvedDashRes.json();
    assert(approvedDashRes.status === 200, `Approved seller accessing dashboard returns 200 (got ${approvedDashRes.status})`);
    assert(approvedDashData.success === true, "Dashboard returned success: true");
    console.log("");

    // ----------------------------------------------------------------------
    // TEST 5: Seller Cannot Access Admin APIs
    // ----------------------------------------------------------------------
    console.log("TEST 5: Seller Cannot Access Admin APIs");
    const sellerAdminRes = await fetch(`${BASE_URL}/api/admin/sellers`, {
      headers: { Authorization: `Bearer ${sellerToken}` },
    });
    assert(sellerAdminRes.status === 403, `Approved seller accessing admin routes returns 403 (got ${sellerAdminRes.status})`);

    const sellerApproveRes = await fetch(`${BASE_URL}/api/admin/sellers/${seller1ApplicationId}/approve`, {
      method: "PUT",
      headers: { Authorization: `Bearer ${sellerToken}` },
    });
    assert(sellerApproveRes.status === 403, `Seller trying to approve applications returns 403 (got ${sellerApproveRes.status})`);
    console.log("");

    // ----------------------------------------------------------------------
    // TEST 6: Admin Rejection Flow & Rejected Seller Blocked
    // ----------------------------------------------------------------------
    console.log("TEST 6: Admin Rejection Flow & Rejected Seller Blocked");
    // Register Seller 2
    const regSeller2Res = await fetch(`${BASE_URL}/api/auth/registration`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Test Seller 2",
        email: seller2Email,
        password: password,
      }),
    });
    const regSeller2Data = await regSeller2Res.json();
    seller2Token = regSeller2Data.token;

    // Apply for seller account
    const apply2Res = await fetch(`${BASE_URL}/api/sellers/apply`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${seller2Token}`,
      },
      body: JSON.stringify({
        storeName: `Questionable Store ${timestamp}`,
        businessEmail: seller2Email,
        businessPhone: "+91 9999999999",
        businessAddress: { street: "456 Side Street", city: "Delhi", state: "Delhi", postalCode: "110001" },
        taxId: "GSTIN07BBBBB1111B1Z2",
      }),
    });
    const apply2Data = await apply2Res.json();
    seller2ApplicationId = apply2Data.application._id;

    // Admin rejects Seller 2
    const rejectRes = await fetch(`${BASE_URL}/api/admin/sellers/${seller2ApplicationId}/reject`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ rejectionReason: "Invalid tax identification documents provided." }),
    });
    const rejectData = await rejectRes.json();
    assert(rejectRes.status === 200, `Admin rejecting seller returns 200 (got ${rejectRes.status})`);
    assert(rejectData.application.status === "rejected", "Application status updated to 'rejected'");

    // Rejected seller attempting to access seller dashboard returns 403
    const rejectedDashRes = await fetch(`${BASE_URL}/api/sellers/dashboard`, {
      headers: { Authorization: `Bearer ${seller2Token}` },
    });
    assert(rejectedDashRes.status === 403, `Rejected seller accessing dashboard returns 403 (got ${rejectedDashRes.status})`);
    console.log("");

    // ----------------------------------------------------------------------
    // TEST 7: Public Users Cannot Create Admin Accounts (Privilege Escalation Protection)
    // ----------------------------------------------------------------------
    console.log("TEST 7: Public Users Cannot Create Admin Accounts");
    const maliciousRegRes = await fetch(`${BASE_URL}/api/auth/registration`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Hacker Attempt",
        email: `hacker_${timestamp}@test.com`,
        password: password,
        role: "admin", // Malicious payload
      }),
    });
    const maliciousRegData = await maliciousRegRes.json();
    assert(maliciousRegRes.status === 201, "Malicious registration payload accepted as standard user");
    assert(maliciousRegData.user.role === "customer", `Role forced to 'customer' despite body payload (got ${maliciousRegData.user.role})`);

    // Verify in database directly
    const directUser = await User.findById(maliciousRegData.user._id);
    assert(directUser.role === "customer", `Database record confirms role is 'customer' (got ${directUser.role})`);

    // Attempt admin route with this token
    const hackerAdminRes = await fetch(`${BASE_URL}/api/admin/sellers`, {
      headers: { Authorization: `Bearer ${maliciousRegData.token}` },
    });
    assert(hackerAdminRes.status === 403, `Attacker token accessing admin routes returns 403 (got ${hackerAdminRes.status})`);
    console.log("");

    // ----------------------------------------------------------------------
    // TEST 8: Invalid and Expired JWTs Are Rejected
    // ----------------------------------------------------------------------
    console.log("TEST 8: Invalid and Expired JWTs Are Rejected");

    // Missing token
    const noTokenRes = await fetch(`${BASE_URL}/api/user/getCurrentUser`);
    assert(noTokenRes.status === 401, `Request with no token returns 401 (got ${noTokenRes.status})`);

    // Malformed token
    const malformedRes = await fetch(`${BASE_URL}/api/user/getCurrentUser`, {
      headers: { Authorization: "Bearer this.is.an.invalid.token" },
    });
    assert(malformedRes.status === 401, `Request with malformed token returns 401 (got ${malformedRes.status})`);

    // Token signed with wrong secret
    const fakeToken = jwt.sign({ userId: directUser._id, role: "customer" }, "completely_wrong_secret_key");
    const wrongSecretRes = await fetch(`${BASE_URL}/api/user/getCurrentUser`, {
      headers: { Authorization: `Bearer ${fakeToken}` },
    });
    assert(wrongSecretRes.status === 401, `Request with wrong secret signature returns 401 (got ${wrongSecretRes.status})`);

    // Expired token (expiresIn: "-1s")
    const expiredToken = jwt.sign({ userId: directUser._id, role: "customer" }, process.env.JWT_SECRET, {
      expiresIn: "-1s",
    });
    const expiredRes = await fetch(`${BASE_URL}/api/user/getCurrentUser`, {
      headers: { Authorization: `Bearer ${expiredToken}` },
    });
    const expiredData = await expiredRes.json();
    assert(expiredRes.status === 401, `Request with expired token returns 401 (got ${expiredRes.status})`);
    assert(expiredData.message.toLowerCase().includes("expired"), `Expired token gives explicit expired message (got '${expiredData.message}')`);
    console.log("");

    // ----------------------------------------------------------------------
    // TEST 9: Backward Compatibility Check (Existing Endpoints)
    // ----------------------------------------------------------------------
    console.log("TEST 9: Backward Compatibility Check");
    const currentUserRes = await fetch(`${BASE_URL}/api/user/getCurrentUser`, {
      headers: { Authorization: `Bearer ${customerToken}` },
    });
    const currentUserData = await currentUserRes.json();
    assert(currentUserRes.status === 200, `GET /api/user/getCurrentUser returns 200 (got ${currentUserRes.status})`);
    assert(currentUserData.email === customerEmail, "Profile email matches logged in customer");

    const getAdminRes = await fetch(`${BASE_URL}/api/user/getAdmin`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const getAdminData = await getAdminRes.json();
    assert(getAdminRes.status === 200, `GET /api/user/getAdmin returns 200 (got ${getAdminRes.status})`);
    assert(getAdminData.role === "admin", "Admin profile confirms role: admin");

    const listProdRes = await fetch(`${BASE_URL}/api/product/list`);
    assert(listProdRes.status === 200, `GET /api/product/list is publicly accessible (got ${listProdRes.status})`);

    console.log("");
    console.log("==================================================");
    console.log(`TEST SUMMARY: ${passedCount} PASSED, ${failedCount} FAILED`);
    console.log("==================================================");
  } catch (error) {
    console.error("\nTEST RUN ABORTED DUE TO ERROR:\n", error);
  } finally {
    console.log("\nTearing down test suite...");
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
