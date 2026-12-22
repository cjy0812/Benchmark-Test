# Benchmark-Test

> 长期性能测试数据仓库 — 跨设备、跨年份、跨软件/硬件方案的基准测试档案库。

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

---

## 项目目的

本仓库用于系统性地记录和保存不同设备、不同年份、不同软件/硬件方案的长期性能测试数据。

这不是一次性跑分文件夹，而是一个类似 **SPEC 风格** 的可长期维护的 benchmark 档案库。

## Benchmark 原则

所有测试必须遵守以下核心原则：

| 原则             | 说明                           |
| ---------------- | ------------------------------ |
| **可重复**       | 相同环境下必须能复现结果       |
| **可验证**       | 原始数据公开，结论可追溯       |
| **数据不可篡改** | 已归档原始数据禁止修改         |
| **环境固定**     | 记录完整环境信息，减少外部干扰 |

详细标准见 [standards/BENCHMARK_STANDARD.md](standards/BENCHMARK_STANDARD.md)。

## 当前测试项目

| 领域    | 测试项目             | 状态     | 计划                                                                                                                        |
| ------- | -------------------- | -------- | --------------------------------------------------------------------------------------------------------------------------- |
| Browser | Chrome vs Firefox    | 📋 待执行 | [查看计划](suites/browser/chrome-vs-firefox/benchmark-plan.md)                                                              |
| Browser | Chrome 实验性配置 A/B | ✅ 已归档 | [测试计划](suites/browser/chrome-experimental-flags/benchmark-plan.md) · [2026-12-22 结果](results/2026/2026-12-22_X99-E5-2680v3_chrome-optimization_v1/README.md) |
| Runtime | Node.js vs Bun       | 📋 待执行 | [查看计划](suites/runtime/node-vs-bun/benchmark-plan.md)                                                                    |

**图例：** ✅ 已完成 · 🔄 进行中 · 📋 待执行 · ❌ 已取消

## 目录结构

```
Benchmark-Test/
│
├── AGENTS.md                  # Agent 执行规范（AI 运行测试的规则）-+
├── README.md                  # 项目首页（本文件）                  |
├── LICENSE                    # MIT 许可证                          |
├── .gitattributes             # Git 属性配置                        |
│                                                               统一规范层
├── standards/                 # 基准测试标准定义 ───────────────────┘
│   ├── BENCHMARK_STANDARD.md   # 总纲（原则、流程、统计规则）
│   ├── runtime-standard.md     # 运行时对比标准
│   ├── browser-standard.md     # 浏览器间对比标准
│   └── browser-tuning-standard.md # 浏览器配置 A/B 标准
│
├── devices/                   # 设备信息档案
│   ├── device-template.yaml   #   设备信息模板
│   └── X99-E5-2680v3.yaml    #   实际设备记录
│
├── suites/                    # 测试套件（定义"怎么考"）
│   ├── runtime/
│   │   └── node-vs-bun/       #   Node.js vs Bun 测试套件
│   │       ├── benchmark-plan.md
│   │       └── scripts/       #   测试脚本
│   │
│   └── browser/
│       ├── chrome-vs-firefox/          # Chrome vs Firefox 测试套件
│       │   ├── benchmark-plan.md
│       │   └── scripts/
│       └── chrome-experimental-flags/  # Chrome 实验性配置 A/B
│           └── benchmark-plan.md
│
├── results/                   # 测试结果（按年份归档）
│   └── 2026/                  #   2026 年测试结果
│       └── <YYYY-MM-DD>_<device>_<test>_v<version>/  # 单个测试包
│
├── templates/                 # 文档模板
│   ├── result-template.md     #   测试结果报告模板
│   └── report-template.md     #   分析报告模板
│
├── schemas/                   # JSON Schema 验证
│   ├── device.schema.json     #   设备信息校验
│   └── result.schema.json     #   测试结果校验
│
└── tools/                     # 辅助工具脚本（预留）
```

## 如何新增 Benchmark

### 新增一个测试项目

```bash
# 1. 创建测试套件目录
suites/<domain>/<your-test-name>/
├── benchmark-plan.md    # 使用模板编写测试计划
└── scripts/             # 存放测试脚本

# 2. 确保设备信息已在 devices/ 登记

# 3. 确认使用的标准（或在 standards/ 新增子标准）

# 4. 执行测试（参考 AGENTS.md 规范）

# 5. 结果归档到 results/<year>/
```

### 新增一个设备

复制 [devices/device-template.yaml](devices/device-template.yaml) 为 `<device-alias>.yaml`，填写实际硬件和软件信息。

### 新增一个测试领域

在 [standards/](standards/) 下创建对应的子标准文件，并在 [BENCHMARK_STANDARD.md](standards/BENCHMARK_STANDARD.md) 的"各领域子标准"章节添加引用。

## 命名规范

| 项目     | 命名规则                                  | 示例                         |
| -------- | ----------------------------------------- | ---------------------------- |
| 设备文件 | `<alias>.yaml`                            | `X99-E5-2680v3.yaml`         |
| 测试套件 | `<a>-vs-<b>`                              | `node-vs-bun`                |
| 结果目录 | `<YYYY-MM-DD>_<device>_<test>_v<version>` | `2026-09-19_X99_node-bun_v1` |
| 标准文件 | `<domain>-standard.md`                    | `runtime-standard.md`        |

## License

[MIT](LICENSE) © 2026 Ling0402