// ============================================================
// Category G: Compatibility Test
// 测试不同运行时特性的兼容性
// ============================================================

const tests = [];
let passed = 0;
let failed = 0;
let warnings = 0;

function test(name, fn) {
  tests.push({ name, fn });
}

function runTests() {
  console.log("============================================");
  console.log("G: Compatibility Test");
  console.log("Runtime:", process.argv0 || process.title);
  console.log("Version:", process.version);
  console.log("============================================");

  for (const { name, fn } of tests) {
    try {
      const result = fn();
      if (result === true || result === undefined) {
        console.log(`  ✅ PASS: ${name}`);
        passed++;
      } else if (result === "WARNING") {
        console.log(`  ⚠️  WARNING: ${name}`);
        warnings++;
      } else {
        console.log(`  ❌ FAIL: ${name} - ${result}`);
        failed++;
      }
    } catch (err) {
      console.log(`  ❌ FAIL: ${name} - ${err.message}`);
      failed++;
    }
  }

  console.log("\n============================================");
  console.log("Summary:");
  console.log(`  PASS:    ${passed}`);
  console.log(`  FAIL:    ${failed}`);
  console.log(`  WARNING: ${warnings}`);
  console.log("============================================");

  console.log(
    "\nCSV:Compatibility," +
      (failed === 0 ? "PASS" : "FAIL") +
      ",PASS=" +
      passed +
      ",FAIL=" +
      failed +
      ",WARN=" +
      warnings,
  );
}

// ============================================================
// G1: ESM Support
// ============================================================

test("ESM import", () => {
  // 如果脚本使用 require，说明运行在 CJS 模式，可能不支持 ESM
  // 我们检查 typeof require
  if (typeof require !== "undefined") {
    return "WARNING: Running in CJS mode, ESM import not directly testable";
  }
  return true;
});

// ============================================================
// G2: CommonJS Support
// ============================================================

test("CommonJS require", () => {
  if (typeof require === "undefined") {
    return "WARNING: require() not available";
  }
  const fs = require("fs");
  if (typeof fs.readFileSync === "function") {
    return true;
  }
  return "fs module loaded but readFileSync not a function";
});

// ============================================================
// G3: TypeScript Support
// ============================================================

test("TypeScript (check via extension)", () => {
  // 检查当前文件名
  const path = require("path");
  const ext = path.extname(__filename);
  if (ext === ".ts") {
    return true;
  }
  return `WARNING: Running as ${ext} file, TypeScript not verified directly`;
});

// ============================================================
// G4: Top-level await (ESM only)
// ============================================================

test("Core modules available", () => {
  const modules = ["fs", "path", "crypto", "os", "http"];
  const missing = [];
  for (const mod of modules) {
    try {
      require(mod);
    } catch {
      missing.push(mod);
    }
  }
  if (missing.length === 0) return true;
  return `Missing modules: ${missing.join(", ")}`;
});

// ============================================================
// G5: Buffer support
// ============================================================

test("Buffer API", () => {
  const buf = Buffer.from("hello");
  if (buf.toString("hex") === "68656c6c6f") return true;
  return "Buffer API mismatch";
});

// ============================================================
// G6: Global objects
// ============================================================

test("Global objects", () => {
  const globals = ["console", "process", "setTimeout", "setInterval"];
  const missing = [];
  for (const g of globals) {
    if (typeof globalThis[g] === "undefined") {
      missing.push(g);
    }
  }
  if (missing.length === 0) return true;
  return `Missing globals: ${missing.join(", ")}`;
});

// ============================================================
// G7: npm package simulation
// ============================================================

test("npm package resolution", () => {
  // 尝试加载一个常见 npm 包（如果已安装）
  const packages = ["lodash", "express", "axios", "chalk"];
  const results = [];
  for (const pkg of packages) {
    try {
      require(pkg);
      results.push(`${pkg}:installed`);
    } catch {
      results.push(`${pkg}:not-installed`);
    }
  }
  console.log(`    Package check: ${results.join(", ")}`);
  return "WARNING: No external packages verified (optional test)";
});

// ============================================================
// Run
// ============================================================

runTests();
