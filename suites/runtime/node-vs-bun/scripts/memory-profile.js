// ============================================================
// memory-profile.js — Detailed Memory Profiling
// 覆盖 4 个 Phase，12 个子测试
// 适用: Node.js / Bun
// ============================================================

const phase = process.argv[2] || "all";
const isBun = typeof Bun !== "undefined";

// Platform utilities
const formatMB = (b) => (b / 1024 / 1024).toFixed(2);
const gc = isBun ? () => Bun.CC?.sync() || null : globalThis.gc || (() => null);

// ============================================================
// Helpers
// ============================================================

function snapshot(label) {
  const usage = process.memoryUsage();
  const result = {
    label,
    timestamp: Date.now(),
    rss_mb: formatMB(usage.rss),
    heapTotal_mb: formatMB(usage.heapTotal),
    heapUsed_mb: formatMB(usage.heapUsed),
    external_mb: formatMB(usage.external),
    arrayBuffers_mb: usage.arrayBuffers ? formatMB(usage.arrayBuffers) : "N/A",
  };

  // V8 heap statistics (Node.js only)
  if (typeof process.memoryUsage.rss === "function" && !isBun) {
    try {
      const v8 = require("v8");
      const spaceStats = {};
      v8.getHeapSpaceStatistics().forEach((s) => {
        spaceStats[s.space_name] = {
          size_mb: formatMB(s.space_size),
          used_mb: formatMB(s.space_used_size),
          available_mb: formatMB(s.space_available_size),
          utilization_pct:
            s.space_size > 0 ?
              ((s.space_used_size / s.space_size) * 100).toFixed(1)
            : "0.0",
        };
      });
      result.heapSpaces = spaceStats;

      const heapStats = v8.getHeapStatistics();
      result.v8 = {
        total_heap_size_mb: formatMB(heapStats.total_heap_size),
        total_heap_size_executable_mb: formatMB(
          heapStats.total_heap_size_executable,
        ),
        total_physical_size_mb: formatMB(heapStats.total_physical_size),
        total_available_size_mb: formatMB(heapStats.total_available_size),
        used_heap_size_mb: formatMB(heapStats.used_heap_size),
        heap_size_limit_mb: formatMB(heapStats.heap_size_limit),
        malloced_memory_mb: formatMB(heapStats.malloced_memory),
        peak_malloced_memory_mb: formatMB(heapStats.peak_malloced_memory),
        does_zap_garbage: heapStats.does_zap_garbage,
      };
    } catch (_) {
      // ignore
    }
  }

  return result;
}

function busyWait(ms) {
  const start = Date.now();
  while (Date.now() - start < ms) {
    Math.sqrt(Math.random() * 999999);
  }
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

// ============================================================
// Phase 1: Baseline & Heap Analysis
// ============================================================

async function phase1_baseline() {
  const results = [];

  // 1.1 Bare minimum baseline
  results.push(snapshot("P1.1-baseline"));

  // 1.2 After loading core modules (simulate real app startup)
  await sleep(500);
  const mods = ["fs", "path", "crypto", "os", "stream", "util", "url"];
  const loaded = {};
  for (const m of mods) {
    loaded[m] = require(m);
  }
  results.push(snapshot("P1.2-after-core-modules"));

  // 1.3 After requiring heavy module (like express/lodash-like)
  if (!isBun) {
    try {
      // Simulate heavy object allocation like express does
      const heavy = [];
      for (let i = 0; i < 50000; i++) {
        heavy.push({
          fn: function () {},
          path: `/api/v1/users/${i}`,
          middleware: [1, 2, 3, 4, 5],
          opts: { mergeParams: true, strict: false, end: false },
        });
      }
      results.push(snapshot("P1.3-after-heavy-objects"));
      heavy.length = 0; // allow GC
    } catch (_) {}
  }

  // 1.4 ArrayBuffer allocation
  const abSizes = [1, 10, 100]; // MB
  for (const sizeMB of abSizes) {
    const buf = Buffer.alloc(sizeMB * 1024 * 1024, 0x41);
    buf[0] = 0x42; // Touch page
    results.push(snapshot(`P1.4-arraybuffer-${sizeMB}mb`));
    gc(); // allow GC before freeing... actually we keep buf alive
  }

  return results;
}

// ============================================================
// Phase 2: Module Loading Cascade
// ============================================================

async function phase2_module_cascade() {
  const results = [];

  // 2.1 Progressive module load
  const modules = [];
  const heavyPkgs = ["zlib", "assert", "events", "buffer", "string_decoder"];
  for (const pkg of heavyPkgs) {
    try {
      modules.push(require(pkg));
    } catch (_) {
      try {
        modules.push(require(`node:${pkg}`));
      } catch (__) {}
    }
    results.push(snapshot(`P2.1-after-${pkg}`));
    await sleep(200);
  }

  // 2.2 Force GC after module load
  gc();
  await sleep(500);
  gc();
  results.push(snapshot("P2.2-after-gc"));

  // 2.3 Module instance creation (like creating multiple express apps)
  const instances = [];
  for (let i = 0; i < 100; i++) {
    const EventEmitter = require("events").EventEmitter;
    const app = new EventEmitter();
    app.routes = [];
    app.middleware = [];
    app.settings = { env: "development", "trust proxy": false };
    instances.push(app);
  }
  results.push(snapshot("P2.3-100-instances"));

  // 2.4 Clear instances and GC
  instances.length = 0;
  gc();
  await sleep(500);
  gc();
  results.push(snapshot("P2.4-after-cleanup"));

  return results;
}

// ============================================================
// Phase 3: Realistic Workload
// ============================================================

async function phase3_workload() {
  const results = [];

  // 3.1 JSON pipeline: generate → manip → stringify → re-parse
  for (const size of [1000, 10000, 100000]) {
    const data = [];
    for (let i = 0; i < size; i++) {
      data.push({
        id: i,
        name: `user_${i}`,
        email: `user${i}@example.com`,
        active: i % 3 !== 0,
        score: Math.random() * 100,
        tags: ["alpha", "beta", "gamma"].filter(() => Math.random() > 0.5),
        metadata: {
          created: new Date().toISOString(),
          updated: new Date().toISOString(),
          version: Math.floor(Math.random() * 10),
        },
      });
    }

    // Stringify
    const json = JSON.stringify(data);
    // Re-parse
    const parsed = JSON.parse(json);
    // Transform
    const active = parsed.filter((u) => u.active).map((u) => u.name);

    results.push(snapshot(`P3.1-json-${size}`));

    // Prevent optimization removal
    if (active.length < 0) console.log(active);
  }

  gc();
  await sleep(500);

  // 3.2 Large Array operations (data processing pipeline)
  const largeArr = [];
  for (let i = 0; i < 500000; i++) {
    largeArr.push({
      index: i,
      value: Math.random(),
      group: i % 100,
      flag: i % 2 === 0,
    });
  }
  results.push(snapshot("P3.2-array-500k"));

  // Process the array (simulate real data pipeline)
  const grouped = {};
  for (const item of largeArr) {
    if (!grouped[item.group]) grouped[item.group] = [];
    grouped[item.group].push(item.value);
  }
  const stats = Object.entries(grouped).map(([group, values]) => {
    const sum = values.reduce((a, b) => a + b, 0);
    return { group: +group, count: values.length, avg: sum / values.length };
  });
  results.push(snapshot("P3.3-grouped-result"));

  stats.length = 0;
  largeArr.length = 0;
  gc();
  await sleep(500);
  gc();
  results.push(snapshot("P3.4-after-pipeline-gc"));

  return results;
}

// ============================================================
// Phase 4: Memory Pressure & GC Stress
// ============================================================

async function phase4_pressure() {
  const results = [];

  // 4.1 High-frequency allocation (simulate React rendering cycles)
  const snapshots = [];
  for (let cycle = 0; cycle < 5; cycle++) {
    // Allocate
    const objects = [];
    for (let i = 0; i < 20000; i++) {
      objects.push({
        type: "vnode",
        tag: cycle % 2 === 0 ? "div" : "span",
        props: {
          className: `cycle-${cycle}`,
          key: i,
          style: { display: "flex", color: "red" },
        },
        children: [
          { type: "text", value: `Hello World ${i}` },
          { type: "span", props: { className: "inner" } },
        ],
        _memo: cycle,
        _flags: 12345,
      });
    }
    // Read
    const names = objects.map((o) => o.tag);
    // Release
    objects.length = 0;
    gc();
    snapshots.push(snapshot(`P4.1-render-cycle-${cycle + 1}`));
    await sleep(200);
  }
  results.push(...snapshots);

  // 4.2 Large buffer churn
  for (const sizeMB of [5, 10, 20]) {
    const buffers = [];
    for (let i = 0; i < 5; i++) {
      buffers.push(Buffer.alloc(sizeMB * 1024 * 1024, i));
    }
    results.push(snapshot(`P4.2-buffer-${sizeMB}mb-x5`));
    buffers.length = 0;
    gc();
    await sleep(200);
  }

  // 4.3 Closure leak detection (50 iterations)
  const closures = [];
  for (let i = 0; i < 50; i++) {
    const leaked = { data: new Array(10000).fill(`item-${i}`), id: i };
    if (i < 5) {
      // Hold reference (simulate leak)
      closures.push(function () {
        return leaked;
      });
    }
  }
  gc();
  await sleep(500);
  gc();
  results.push(snapshot("P4.3-closures-50"));
  closures.length = 0;

  // 4.4 Short idle stability (5s with periodic snapshots)
  for (let t = 0; t < 5; t++) {
    await sleep(1000);

    // Small GC-able allocations during idle
    if (t % 3 === 0) {
      const tmp = new Array(5000).fill(Math.random());
      tmp.length = 0;
    }

    if (t % 2 === 0) {
      gc();
      results.push(snapshot(`P4.4-idle-${t + 1}s`));
    }
  }

  return results;
}

// ============================================================
// Main Runner
// ============================================================

async function main() {
  const allResults = {};
  const meta = {
    runtime: isBun ? "bun" : "node",
    version: process.version,
    pid: process.pid,
    platform: process.platform,
    arch: process.arch,
    nodeVersion: process.versions?.node || "N/A",
    v8Version: process.versions?.v8 || "N/A",
    timestamp: new Date().toISOString(),
    hasGC: typeof gc === "function",
  };

  const phases = {
    baseline: { fn: phase1_baseline, desc: "Baseline & Heap Analysis" },
    module: { fn: phase2_module_cascade, desc: "Module Loading Cascade" },
    workload: { fn: phase3_workload, desc: "Realistic Workload" },
    pressure: { fn: phase4_pressure, desc: "Memory Pressure & GC" },
  };

  // Handle phase selection
  let selectedPhases = [];
  if (phase === "all") {
    selectedPhases = Object.entries(phases);
  } else {
    const requested = phase.split(",");
    for (const p of requested) {
      if (phases[p]) selectedPhases.push([p, phases[p]]);
    }
  }

  for (const [name, info] of selectedPhases) {
    const start = Date.now();
    allResults[name] = await info.fn();
    const elapsed = (Date.now() - start) / 1000;
    meta.phase_timing = meta.phase_timing || {};
    meta.phase_timing[name] = `${elapsed.toFixed(1)}s`;
  }

  // Final output
  const output = {
    meta,
    results: allResults,
  };

  // Calculate derived metrics
  output.derived = calculateDerived(allResults);

  console.log(JSON.stringify(output, null, 2));
}

function calculateDerived(allResults) {
  const derived = {};

  // Memory stability = stddev of RSS across all snapshots
  for (const [phaseName, snapshots] of Object.entries(allResults)) {
    if (!Array.isArray(snapshots) || snapshots.length < 2) continue;

    const rssValues = snapshots
      .map((s) => parseFloat(s.rss_mb))
      .filter((v) => !isNaN(v));

    if (rssValues.length < 2) continue;

    const mean = rssValues.reduce((a, b) => a + b, 0) / rssValues.length;
    const variance =
      rssValues.reduce((sum, v) => sum + (v - mean) ** 2, 0) / rssValues.length;
    const stddev = Math.sqrt(variance);
    const cv = (stddev / mean) * 100; // Coefficient of variation (%)

    // Peak memory
    const min = Math.min(...rssValues);
    const max = Math.max(...rssValues);

    // Memory growth (last - first)
    const first = rssValues[0];
    const last = rssValues[rssValues.length - 1];
    const growth = last - first;

    derived[phaseName] = {
      snapshot_count: rssValues.length,
      mean_rss_mb: mean.toFixed(2),
      stddev_rss_mb: stddev.toFixed(2),
      cv_pct: cv.toFixed(2),
      min_rss_mb: min.toFixed(2),
      max_rss_mb: max.toFixed(2),
      peak_delta_mb: (max - min).toFixed(2),
      growth_mb: growth.toFixed(2),
    };
  }

  return derived;
}

main().catch((e) => {
  console.error("FATAL:", e.message);
  process.exit(1);
});
