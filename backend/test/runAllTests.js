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
  { name: "Phase 7: Notification System & Password Reset Flow", file: "phase7NotificationTest.js" },
  { name: "Phase 8: AI Shopping Assistant, Search, Compare & Recommendations", file: "phase8AiTest.js" },
];

let results = [];

async function runSuite(suite) {
  return new Promise((resolve) => {
    const fullPath = path.resolve(__dirname, suite.file);
    console.log(`\nRunning ${suite.name} (${suite.file})...`);

    const child = spawn(process.execPath || "node", [fullPath], {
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
  console.log("Running all backend tests...\n");

  const startTime = Date.now();

  for (const suite of testSuites) {
    await runSuite(suite);
    await new Promise((r) => setTimeout(r, 1500));
  }

  const durationSec = Math.round((Date.now() - startTime) / 1000);

  console.log(`\nTest Summary (${durationSec}s):`);

  let allPassed = true;
  for (const r of results) {
    console.log(`  [${r.status}] ${r.suite}`);
    if (r.status !== "PASSED") allPassed = false;
  }

  if (allPassed) {
    console.log("\nAll test suites passed.");
  } else {
    console.error("\nSome test suites failed.");
    process.exit(1);
  }
}

runAll();
