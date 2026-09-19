---
suite: "runtime/node-vs-bun"
status: "draft"
created: "2026-09-19"
standard: "standards/runtime-standard.md"
standard_version: "v1"
plan_version: "v1"
---

# Benchmark Plan: Node.js vs Bun

> 本计划定义 Node.js 与 Bun Runtime 的完整对比测试方案。
> 包含 7 个类别 (A-G)，覆盖性能、内存、工程体验和兼容性。

---

## 1. 测试目标

建立一个长期可复现的 Node.js 与 Bun Runtime 性能数据库。
本测试不是为了证明某一个运行时更好，而是客观记录：

- 性能差异（启动、执行、I/O、构建）
- 资源占用差异（内存、CPU）
- 工程体验差异（包管理、构建速度）
- 兼容性差异（ESM、CJS、TypeScript、npm 包）

## 2. 测试对象

| 对象    | 版本       | 安装方式     |
| ------- | ---------- | ------------ |
| Node.js | v24.20.0   | Volta        |
| Bun     | **待安装** | 官方安装脚本 |

> 注：Bun 尚未安装。执行 Phase 0 时需先安装 Bun。

## 3. 测试设备

| 组件    | 规格                                        | 状态                 |
| ------- | ------------------------------------------- | -------------------- |
| CPU     | Intel Xeon E5-2680 v3 (12C/24T, 2.5-3.3GHz) | ✅ 已记录             |
| RAM     | 待补充 (DDR4, Quad Channel)                 | ⚠️ 需更新 device 文件 |
| GPU     | 待补充                                      | ⚠️ 需更新             |
| Storage | 待补充                                      | ⚠️ 需更新             |
| OS      | Windows (具体版本待补充)                    | ⚠️ 需更新             |

> 完整设备信息见 [devices/X99-E5-2680v3.yaml](../../../devices/X99-E5-2680v3.yaml)
> 执行前需补充完整设备信息。

## 4. 测试规范

### 4.1 通用参数

| 参数         | 值  |
| ------------ | --- |
| Warm-up 次数 | 5   |
| 正式测试次数 | 20  |
| 测试间间隔   | 1s  |

### 4.2 统计指标

每次测试报告：

- **Minimum** — 最佳单次
- **Maximum** — 最差单次
- **Average** — 算术平均
- **Median** — 中位数（主要参考）
- **P95** — 第 95 百分位
- **StdDev** — 标准差

### 4.3 代码一致性

Node 和 Bun 的测试代码必须 **完全相同**，除非：

- 需要使用平台特有 API（如 `Bun.serve` vs `http.createServer`）
- 此时需在报告中注明差异

### 4.4 数据保存

每个测试类别的结果保存结构：

```
results/<year>/<YYYY-MM-DD>_X99_node-bun_v<version>/
├── environment.json           ← 环境信息
├── raw/                       ← 原始数据
│   ├── A1-startup/
│   ├── A2-module-loading/
│   ├── B1-json/
│   ├── ...
│   └── G-compatibility/
├── processed/                 ← 汇总数据
│   └── summary.csv
├── logs/                      ← 执行日志
└── report.md                  ← 最终报告
```

---

## 5. 测试类别

---

### Category A: Startup Performance

**目的:** 测试 CLI 启动成本

| ID  | 测试           | 方法                       | 工具      | 预计时间 |
| --- | -------------- | -------------------------- | --------- | -------- |
| A1  | Empty startup  | 运行 hello.js 打印 "hello" | hyperfine | 3 min    |
| A2  | Module loading | 加载 fs/path/crypto/json   | hyperfine | 3 min    |

**A1 脚本:** `scripts/hello.js`
**A2 脚本:** `scripts/startup-module.js`

---

### Category B: JavaScript Execution Performance

**目的:** 测试 Runtime 执行效率

**统一脚本:** `scripts/benchmark.js`

| ID  | 测试                         | 数据规模       | 指标  |
| --- | ---------------------------- | -------------- | ----- |
| B1  | JSON parse/stringify         | 10MB           | ops/s |
| B2  | Array map/filter/reduce/sort | 1,000,000 元素 | ms    |
| B3  | String split/replace/regex   | 大文本         | ms    |
| B4  | Crypto SHA256                | 多种数据量     | ops/s |

**预计时间:** 10 min（每个子测试 ~2.5 min）

---

### Category C: Memory Usage (Enhanced)

**目的:** 深度分析内存占用特征，覆盖真实场景下的内存行为

**统一脚本:** `scripts/memory-profile.js`

> 新增 4 个 Phase，12 个子测试，比原 C1-C3 覆盖度提升 3 倍

| Phase                   | ID   | 测试             | 方法                                                     | 产出                                      |
| :---------------------- | :--- | :--------------- | :------------------------------------------------------- | :---------------------------------------- |
| **P1: Baseline & Heap** | C1   | V8 Heap 空间分解 | `process.memoryUsage()` + `v8.getHeapSpaceStatistics()`  | 10 个 heap space 的 size/used/utilization |
|                         | C2   | 核心模块加载影响 | `require(fs/path/crypto/os/stream/util/url)` 前后对比    | 模块加载内存增量                          |
|                         | C3   | ArrayBuffer 分配 | 1MB → 10MB → 100MB Buffer.alloc                          | RSS + External 增长                       |
| **P2: Module Cascade**  | C4   | 模块加载级联     | `zlib/assert/events/buffer` 逐个加载                     | 每个模块的内存增量                        |
|                         | C5   | GC 后重置        | 加载后强制 GC，对比 baseline                             | GC 回收效率                               |
|                         | C6   | 对象实例批量创建 | 100 个 EventEmitter 实例                                 | 实例化开销                                |
| **P3: Workload**        | C7   | JSON 管道处理    | 1K → 10K → 100K 对象 generate/stringify/parse/filter/map | 数据处理内存峰值                          |
|                         | C8   | 大数据集运算     | 500K 数组分组统计                                        | 聚合操作内存                              |
|                         | C9   | Pipeline GC 回收 | 释放 + 强制 GC                                           | 工作负载后内存恢复                        |
| **P4: Pressure & GC**   | C10  | 渲染循环模拟     | 5 次 20K VNode 分配/释放循环                             | 高频率分配模式                            |
|                         | C11  | Buffer 颠簸      | 5MB/10MB/20MB ×5 分配/释放                               | 大 Buffer 分配成本                        |
|                         | C12  | 闭包泄漏检测     | 50 次迭代，5 个持引用                                    | 闭包持有开销                              |
|                         | C13  | 空闲稳定性       | 5s 持续监测                                              | 空闲后内存稳定值                          |

**新增指标:**
- **V8 Heap Space**: new/old/code/large_object 各空间利用率
- **ArrayBuffers**: 分离追踪 external + arrayBuffers
- **GC 回收效率**: 分配后强制 GC 的回落比率
- **内存稳定性**: 多快照 RSS 的变异系数 (CV%)
- **峰值增量**: 测试过程中的 max - min RSS

**预计时间:** ~5 min (每个 runtime 各 ~2.5 min)

**新增文件:**
- `scripts/memory-profile.js` — 统一内存分析脚本，支持 `phase` 参数选择

---

### Category D: HTTP Server Performance

**目的:** 模拟后端服务吞吐能力

| 参数       | 值                                 |
| ---------- | ---------------------------------- |
| 路由       | GET / → `{"status":"ok"}`          |
| Node.js    | 原生 `http` 模块                   |
| Bun        | `Bun.serve`                        |
| 测试工具   | autocannon                         |
| Concurrent | 100                                |
| Duration   | 30s                                |
| 指标       | req/s, p50/p95/p99 latency, errors |

**预计时间:** 5 min

---

### Category E: Package Management

**目的:** 测试包管理体验

| ID  | 测试         | Node                 | Bun                  |
| --- | ------------ | -------------------- | -------------------- |
| E1  | Cold install | npm install          | bun install          |
| E2  | Warm install | npm install (cached) | bun install (cached) |

**项目:** 固定 TypeScript 项目（含常见依赖）
**记录:** 安装时间 + node_modules 大小

**预计时间:** 10 min

---

### Category F: Build Performance

**目的:** 测试构建性能

| 参数 | 值                        |
| ---- | ------------------------- |
| 项目 | Vue 3 + TypeScript + Vite |
| Node | npm run build             |
| Bun  | bun run build             |
| 指标 | build time + peak RAM     |

**预计时间:** 10 min

---

### Category G: Compatibility Test

> ⚠️ **非性能测试。** 记录功能兼容性。

| 项目        | 说明                                      | 预期结果              |
| ----------- | ----------------------------------------- | --------------------- |
| npm package | 安装并运行常见 npm 包                     | PASS / FAIL / WARNING |
| TypeScript  | 直接运行 .ts 文件（Bun）/ ts-node（Node） | PASS / FAIL           |
| ESM         | `import` / `export` 语法                  | PASS / FAIL           |
| CommonJS    | `require()` / `module.exports`            | PASS / FAIL           |

**预计时间:** 10 min

---

## 6. 时间预算总表

| 类别     | 内容                      | 预计时间    | 备注         |
| -------- | ------------------------- | ----------- | ------------ |
| Phase 0  | 环境登记、安装 Bun 和工具 | 20 min      | 一次性       |
| A        | Startup                   | 6 min       |              |
| B        | JS Execution              | 10 min      | 最重负载     |
| C        | Memory                    | 8 min       | 需监控       |
| D        | HTTP Server               | 5 min       |              |
| E        | Package Mgmt              | 10 min      | 含 Cold+Warm |
| F        | Build                     | 10 min      |              |
| G        | Compatibility             | 10 min      |              |
| Analysis | 数据处理+报告             | 15 min      |              |
| **总计** |                           | **~94 min** | 略超 90 min  |

### 超时策略

- 单个测试超过 10 min → 停止该测试，记录原因
- 总时间超过 90 min → 停止剩余测试，记录已完成的部分

---

## 7. 前置检查清单

执行前逐项确认：

- [ ] Bun 已安装并可用
- [ ] hyperfine 已安装（`cargo install hyperfine` 或下载二进制）
- [ ] autocannon 已安装（`npm install -g autocannon`）
- [ ] device 文件已更新完整硬件信息
- [ ] 测试脚本就绪（scripts/ 目录）
- [ ] 无关键进程运行（关闭浏览器、IDE 等大型应用）
- [ ] 系统空闲内存 > 2GB（8GB 设备需注意）
- [ ] 结果目录已创建（`results/2026/`）
- [ ] 电源已接通（笔记本需接电）

---

## 8. 变更记录

| 版本 | 日期       | 变更说明                     |
| ---- | ---------- | ---------------------------- |
| v1   | 2026-09-19 | 初始计划，含 A-G 共 7 个类别 |