// ============================================================
// Environment Check Utility
// 用于快速检查 Node 和 Bun 环境信息
// ============================================================

const os = require("os");

console.log("============================================");
console.log("Runtime Environment Check");
console.log("============================================");
console.log("");

// Runtime info
console.log("--- Runtime ---");
console.log(`argv0:      ${process.argv0}`);
console.log(`execPath:   ${process.execPath}`);
console.log(`version:    ${process.version}`);
console.log(`arch:       ${process.arch}`);
console.log(`platform:   ${process.platform}`);

// Process info
console.log("");
console.log("--- Process ---");
console.log(`PID:        ${process.pid}`);
console.log(`PPID:       ${process.ppid}`);
console.log(`cwd:        ${process.cwd()}`);
console.log(`uptime:     ${process.uptime().toFixed(2)}s`);

// Memory
console.log("");
console.log("--- Memory ---");
const mem = process.memoryUsage();
for (const [key, val] of Object.entries(mem)) {
  console.log(`${key.padEnd(12)} ${(val / 1024 / 1024).toFixed(2)} MB`);
}

// System
console.log("");
console.log("--- System ---");
console.log(`hostname:   ${os.hostname()}`);
console.log(`type:       ${os.type()}`);
console.log(`release:    ${os.release()}`);
console.log(`CPUs:       ${os.cpus().length} cores`);
console.log(`totalMem:   ${(os.totalmem() / 1024 / 1024 / 1024).toFixed(2)} GB`);
console.log(`freeMem:    ${(os.freemem() / 1024 / 1024 / 1024).toFixed(2)} GB`);
console.log(`loadavg:    ${os.loadavg().map((x) => x.toFixed(2)).join(", ")}`);

// Feature detection
console.log("");
console.log("--- Features ---");
console.log(`ESM:        ${typeof import !== "undefined" ? "YES" : "NO (CJS)"}`);
console.log(`BigInt:     ${typeof BigInt === "function" ? "YES" : "NO"}`);
console.log(`fetch:      ${typeof fetch === "function" ? "YES" : "NO"}`);
console.log(`WebSocket:  ${typeof WebSocket === "function" ? "YES" : "NO"}`);

console.log("");
console.log("============================================");
console.log("Environment check complete.");
console.log("============================================");