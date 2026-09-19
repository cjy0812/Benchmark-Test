// ============================================================
// Category B: JavaScript Execution Performance
// 统一 Benchmark 脚本
// Node 和 Bun 使用完全相同的代码
// ============================================================

const crypto = require("crypto");

// ============================================================
// Utility
// ============================================================

function generateLargeJson(sizeMB) {
  const obj = {};
  for (let i = 0; i < sizeMB * 1000; i++) {
    obj[`key-${i}`] = {
      id: i,
      name: `item-${i}`,
      value: Math.random(),
      nested: { a: i, b: String(i), c: [i, i + 1, i + 2] },
    };
  }
  return JSON.stringify(obj);
}

function generateLargeArray(n) {
  const arr = [];
  for (let i = 0; i < n; i++) {
    arr.push({
      id: i,
      name: `item-${i}`,
      value: Math.random() * 1000,
      category: i % 10,
    });
  }
  return arr;
}

function generateLargeText(sizeKB) {
  const words =
    "Lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. ";
  let text = "";
  while (Buffer.byteLength(text, "utf-8") < sizeKB * 1024) {
    text += words;
  }
  return text;
}

function measure(label, fn, iterations, warmup) {
  // Warmup
  for (let i = 0; i < (warmup || 5); i++) {
    fn();
  }

  const times = [];
  for (let i = 0; i < iterations; i++) {
    const start = process.hrtime.bigint();
    fn();
    const end = process.hrtime.bigint();
    times.push(Number(end - start) / 1e6); // ms
  }

  const sorted = [...times].sort((a, b) => a - b);
  const avg = times.reduce((s, t) => s + t, 0) / times.length;
  const median = sorted[Math.floor(sorted.length / 2)];
  const min = sorted[0];
  const max = sorted[sorted.length - 1];
  const p95Idx = Math.floor(sorted.length * 0.95);
  const p95 = sorted[p95Idx];

  const variance = times.reduce((s, t) => s + (t - avg) ** 2, 0) / times.length;
  const stddev = Math.sqrt(variance);

  console.log(`\n=== ${label} ===`);
  console.log(`  Iterations: ${times.length}`);
  console.log(`  Min:    ${min.toFixed(3)} ms`);
  console.log(`  Max:    ${max.toFixed(3)} ms`);
  console.log(`  Avg:    ${avg.toFixed(3)} ms`);
  console.log(`  Median: ${median.toFixed(3)} ms`);
  console.log(`  P95:    ${p95.toFixed(3)} ms`);
  console.log(`  StdDev: ${stddev.toFixed(3)} ms`);

  // CSV line for easy aggregation
  console.log(
    `CSV:${label},${min.toFixed(3)},${max.toFixed(3)},${avg.toFixed(3)},${median.toFixed(3)},${p95.toFixed(3)},${stddev.toFixed(3)}`,
  );

  return { min, max, avg, median, p95, stddev };
}

// ============================================================
// B1: JSON Performance
// ============================================================

function benchmarkJSON() {
  console.log("\n============================================");
  console.log("B1: JSON Performance");
  console.log("============================================");

  const jsonStr = generateLargeJson(10);
  const jsonSizeMB = Buffer.byteLength(jsonStr, "utf-8") / (1024 * 1024);
  console.log(`  JSON data size: ${jsonSizeMB.toFixed(2)} MB`);

  measure("B1-JSON-parse", () => JSON.parse(jsonStr), 20);
  measure("B1-JSON-stringify", () => JSON.stringify(JSON.parse(jsonStr)), 20);
}

// ============================================================
// B2: Array Performance
// ============================================================

function benchmarkArray() {
  console.log("\n============================================");
  console.log("B2: Array Performance (1,000,000 elements)");
  console.log("============================================");

  const largeArray = generateLargeArray(1_000_000);

  measure("B2-Array-map", () => largeArray.map((x) => x.value * 2), 20);

  measure(
    "B2-Array-filter",
    () => largeArray.filter((x) => x.category > 5),
    20,
  );

  measure(
    "B2-Array-reduce",
    () => largeArray.reduce((s, x) => s + x.value, 0),
    20,
  );

  measure(
    "B2-Array-sort",
    () => {
      const copy = [...largeArray];
      copy.sort((a, b) => a.value - b.value);
    },
    5,
  ); // sort is heavy, fewer iterations
}

// ============================================================
// B3: String Performance
// ============================================================

function benchmarkString() {
  console.log("\n============================================");
  console.log("B3: String Performance");
  console.log("============================================");

  const text = generateLargeText(10); // ~10KB

  measure("B3-String-split", () => text.split(" "), 20);

  measure("B3-String-replace", () => text.replace(/Lorem/g, "REPLACED"), 20);

  measure(
    "B3-String-regex",
    () => {
      const matches = text.match(/[A-Z]\w+/g);
      return matches;
    },
    20,
  );
}

// ============================================================
// B4: Crypto Performance
// ============================================================

function benchmarkCrypto() {
  console.log("\n============================================");
  console.log("B4: Crypto SHA256");
  console.log("============================================");

  const sizes = [64, 1024, 1024 * 100]; // 64B, 1KB, 100KB

  for (const size of sizes) {
    const data = crypto.randomBytes(size);
    const label =
      size < 1024 ?
        `B4-SHA256-${size}B`
      : `B4-SHA256-${(size / 1024).toFixed(0)}KB`;

    measure(
      label,
      () => crypto.createHash("sha256").update(data).digest("hex"),
      20,
    );
  }
}

// ============================================================
// Main
// ============================================================

console.log("Runtime:", process.argv0 || process.title);
console.log("Version:", process.version);
console.log("============================================");

benchmarkJSON();
benchmarkArray();
benchmarkString();
benchmarkCrypto();
