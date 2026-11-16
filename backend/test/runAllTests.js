/**
 * ONECART MASTER TEST SUITE RUNNER
 * Executes all Phase test suites sequentially and validates total system integrity:
 * - Phase 1: RBAC & Authentication (42 assertions)
 * - Phase 2: Multi-Vendor Catalog & Moderation (55 assertions)
 * - Phase 3: Multi-Vendor Cart & Order Splitting (45 assertions)
 * - Phase 4: Razorpay Test Mode, Signatures, Webhooks & Idempotency (48 assertions)
 * - Phase 5: Seller & Admin Dashboards & Analytics (39 assertions)
 */

import { spawn } from "child_process";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const testSuites = [
  { name: "Phase 1: RBAC & Authentication", file: "phase1Test.js" },
  { name: "Phase 2: Multi-Vendor Catalog & Moderation", file: "phase2Test.js" },
  { name: "Phase 3: Multi-Vendor Cart & Order Splitting", file: "phase3Test.js" },
  { name: "Phase 4: Razorpay Signatures, Webhooks & Idempotency", file: "phase4Test.js" },
  { name: "Phase 5: Seller & Admin Analytics & Dashboards", file: "phase5Test.js" },
  { name: "Phase 6: Audit Repairs, Security Hardening & Admin Controls", file: "phase6AuditRepairsTest.js" },
];

let totalPassed = 0;
let totalFailed = 0;
const results = [];

async function runSuite(suite) {
  return new Promise((resolve) => {
    const fullPath = path.resolve(__dirname, suite.file);
    console.log(`\n======================================================================`);
    console.log(`RUNNING SUITE: ${suite.name} (${suite.file})`);
    console.log(`======================================================================\n`);

    const child = spawn("node", [fullPath], {
      stdio: "inherit",
      env: { ...process.env, NODE_ENV: "test" },
    });

    child.on("close", (code) => {
      if (code === 0) {
        results.push({ suite: suite.name, status: "PASSED", code: 0 });
      } else {
        results.push({ suite: suite.name, status: "FAILED", code });
      }
      resolve();
    });

    child.on("error", (err) => {
      console.error(`Failed to execute ${suite.file}:`, err);
      results.push({ suite: suite.name, status: "ERROR", code: 1 });
      resolve();
    });
  });
}

async function runAll() {
  console.log("======================================================================");
  console.log("              ONECART MASTER COMPREHENSIVE TEST RUNNER                 ");
  console.log("======================================================================");

  const startTime = Date.now();

  for (const suite of testSuites) {
    await runSuite(suite);
    // Brief pause to allow OS socket and mongod cleanup between isolated suites
    await new Promise((r) => setTimeout(r, 1500));
  }

  const durationSec = Math.round((Date.now() - startTime) / 1000);

  console.log(`\n======================================================================`);
  console.log(`                      MASTER TEST SUITE SUMMARY                        `);
  console.log(`======================================================================`);
  console.log(`Total Test Execution Time: ${durationSec}s\n`);

  let allPassed = true;
  for (const r of results) {
    const icon = r.status === "PASSED" ? "✓" : "✗";
    console.log(`  [${r.status}] ${icon} ${r.suite}`);
    if (r.status !== "PASSED") allPassed = false;
  }

  console.log("======================================================================");
  if (allPassed) {
    console.log("  ALL TEST SUITES PASSED SUCCESSFULLY! ZERO FAILURES.");
  } else {
    console.error("  ONE OR MORE TEST SUITES ENCOUNTERED FAILURES.");
    process.exit(1);
  }
  console.log("======================================================================\n");
}

runAll();
