---
suite: "browser/chrome-vs-firefox"
status: "draft"   # draft | active | archived
created: "2026-09-19"
standard: "standards/browser-standard.md"
---

# Benchmark Plan: Chrome vs Firefox

## 1. 测试目标

对比 Google Chrome 和 Mozilla Firefox 在以下方面的性能：

- JavaScript 执行速度
- 页面加载速度
- 内存占用

## 2. 测试对象

| 对象            | 版本       | 安装方式 |
| --------------- | ---------- | -------- |
| Google Chrome   | 最新稳定版 | 待安装   |
| Mozilla Firefox | 最新稳定版 | 待安装   |

## 3. 测试指标

| 指标                         | 单位  | 优先级 |
| ---------------------------- | ----- | ------ |
| JS 执行 (Speedometer 3)      | score | 高     |
| JS/WebAssembly (JetStream 2) | score | 高     |
| 浏览器冷启动时间             | ms    | 中     |
| 多标签内存占用               | MB    | 中     |

## 4. 测试工具

- **Speedometer 3** — Web 应用响应性能
- **JetStream 2** — JS 和 WebAssembly 性能
- 系统资源监控工具

## 5. 测试脚本

脚本位于 [scripts/](./scripts/) 目录。

- `run-speedometer.js` — 自动化运行 Speedometer
- `run-jetstream.js` — 自动化运行 JetStream
- `memory-measure.js` — 内存测量

## 6. 时间预算

| 阶段     | 预计时间    | 说明             |
| -------- | ----------- | ---------------- |
| 环境准备 | 20 min      | 安装浏览器和工具 |
| Warmup   | 5 min       | 各预热 1 轮      |
| 正式测试 | 40 min      | 每项 5 轮        |
| 数据分析 | 15 min      | 汇总统计         |
| **总计** | **~80 min** |                  |

## 7. 测试条件

- 同一设备，同一操作系统
- 浏览器使用默认配置
- 禁用所有浏览器扩展
- 使用本地测试页面（避免网络影响）

## 8. 变更记录

| 版本 | 日期       | 变更说明 |
| ---- | ---------- | -------- |
| v1   | 2026-09-19 | 初始计划 |