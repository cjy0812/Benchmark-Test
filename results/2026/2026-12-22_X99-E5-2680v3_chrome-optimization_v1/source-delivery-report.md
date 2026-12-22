# Chrome 158 实验性配置 A/B 测试交付报告
日期：2026-12-22

## 1. 执行摘要

- 测试环境：Chrome 158.0.8127.108；Windows 11 Pro build 26300；Xeon E5-2680 v3；20 GB RAM；AMD Radeon HD 6700/6770；驱动 8.17.10.1433。
- 所有已归档实验均使用独立临时 Profile；未修改主 Profile、主 Local State 或主 flags。
- 当前没有任何新实验参数达到“跨负载稳定提升且无稳定性回退”的晋升门槛。
- 受控下载实验中 ParallelDownloading 有明显收益；缓存后端 Simple Cache 在本地热缓存负载中最快，但仍需更广场景验证。
- GPU Raster + ignore-gpu-blocklist 在 MotionMark Canvas Arcs 中大幅提升，但 Speedometer 无提升，另一个动画/滚动负载反而下降；且它同时启用了 Skia Graphite / Video Decode，无法把收益归因于 GPU Raster 单一因素。旧 AMD 驱动存在风险，不应写入主配置。
- QUIC 没有成功建立 HTTP/3；DXGI 没有有效性能数据；EnableDrDc 只验证了功能状态，没有性能验收。
- 交付缓存已写入 C:，避免 X: 已满导致日志写入失败或结果丢失。

## 2. 已完成且有有效数据的测试

### 2.1 ParallelDownloading
- 方法：32 MiB 文件；本地 HTTP/1.1 Range 服务；单连接约 1.95 MiB/s 限速；A/B 交错，各 5 次；核对下载完整性和服务端 Range 请求。
- A 默认中位数：16,811 ms。
- B `--enable-features=ParallelDownloading` 中位数：5,842 ms。
- B 约快 2.88 倍，下载时间减少约 65.2%；A 每次 1 个请求，B 每次 3 个请求，其中 2 个 Range 请求；10 次文件均完整。
- 判断：受控 Range 场景下收益明确。外网实际收益取决于服务器是否支持 Range、强校验器、Content-Length 和 HTTP/1.1 等条件；尚未证明所有下载站点都会提速。保留为候选，不自动写入主配置。

### 2.2 HTTP Cache Backend
- 方法：64 个资源，每个 512 KiB，总计 32 MiB；冷缓存下载后关闭 Chrome，再以相同 Profile 重启测热缓存；每个后端 5 次。
- 初测热缓存 JS 读取中位数：
  - Default：243.2 ms，5/5 完整命中。
  - Simple：144.2 ms，4/5 完整命中；其中 1 次发生缓存持久化异常。
  - SQL：166.2 ms，5/5 完整命中。
- 追加 2 秒 flush 等待复测：
  - Default：236.6 ms，5/5 完整命中。
  - Simple：153.6 ms，5/5 完整命中。
  - SQL：166.4 ms，5/5 完整命中。
- 追加 Simple 专项复测：5/5 全部命中 64/64，热访问服务端请求数均为 0。
- 判断：Simple 在该工作负载中热缓存读取比 Default 快约 35.1%；SQL 快约 29.7%。Simple 初测异常未在补测中复现，根因未证实。样本仅覆盖固定资源规模/访问模式，暂不切换主缓存后端。

### 2.3 Speedometer 3.1：GPU Raster
- 5 轮 A/B：A 默认 5 次，B `--enable-gpu-rasterization --ignore-gpu-blocklist` 5 次。
- A 中位数 14.7（范围 14.5–14.8）；B 中位数 14.7（范围 14.6–15.1）。
- 早期 3 轮 A/B 的中位数分别为 15.0 / 15.3，但页面误差区间重叠；追加 5 轮后中位数相同。
- 判断：没有可确认的整体 Web 应用响应性收益，不晋升主配置。

### 2.4 MotionMark 1.3.2：Canvas Arcs
- 有效的 6 次记录：A 默认 3 次，B `--enable-gpu-rasterization --ignore-gpu-blocklist` 3 次，独立 Profile、60 fps 目标、30 秒测试。
- A 分数：2756.92、2893.97、2505.40；中位数 2756.92。
- B 分数：6187.92、6220.50、5741.56；中位数 6187.92，较 A 中位数高约 124.5%。
- 但 B 同时显示 `rasterization=enabled_force`、`skia_graphite=enabled_on`、`video_decode=enabled`；A 对应功能未启用。该实验不能把提升归因于 GPU Raster 单项。
- 另有不绕过 GPU 黑名单的 GPU Raster 补测，数据波动较大且 A/B 不完整，不能形成独立结论。
- 判断：这是特定 Canvas Arcs 场景下的显著提升信号，不代表网页整体性能提升。结合 Speedometer 无收益、动画/滚动负载下降和旧驱动风险，不晋升主配置。

### 2.5 自建 Canvas 动画 + 长页面滚动负载
每配置 5 次，12 秒采样：
- Default：中位数 59.790 FPS。
- GPU Raster + ignore blocklist：中位数 55.376 FPS，约下降 7.4%。
- Zero-copy：中位数 59.874 FPS，与默认基本相同。
- Vulkan 参数：中位数 59.790 FPS，与默认相同。
- 限制：自建负载不是标准基准，且帧率接近 60 Hz 上限；作为辅助诊断，不单独用于晋升。GPU Raster 结果与 MotionMark 不一致，说明负载类型会显著影响结论。

### 2.6 Zero-copy / Vulkan：Speedometer 探索
- Zero-copy：2 次 14.8、14.6；默认对照 2 次 14.7、14.7；没有可确认差异。
- Vulkan feature 参数：2 次 15.1、14.9；默认对照 2 次 14.7、14.7；样本量少，页面误差范围重叠。
- 没有证据证明 Vulkan 参数使实际 GPU 渲染后端切换。
- 判断：均不晋升主配置。

## 3. 已探测但未完成性能验收

| 项目 | 已确认事实 | 未完成/限制 | 决策 |
|---|---|---|---|
| QUIC | Cloudflare 响应带有 h3 Alt-Svc | 所有成功样本的实际协议仍为 h2；强制 QUIC 尝试出现 ERR_QUIC_PROTOCOL_ERROR；没有 HTTP/3 A/B | 不启用 |
| DXGI Waitable Swap Chain | 已分别尝试 MaxQueuedFrames 1/2/3 | GPU 诊断没有给出足以确认实际生效的证据；没有可靠帧时间 A/B | 不启用 |
| EnableDrDc | `direct_rendering_display_compositor` 从 `disabled_off_ok` 变为 `enabled_on` | 没有有效性能基准；自动化 MotionMark runner 等待逻辑卡住 | 仅确认功能开关，不作性能结论 |
| SkiaGraphite | 单独启用 Graphite / Precompilation 后仍为 `unavailable_off` | 独立启用没有生效；在 GPU 黑名单绕过组合中 Graphite 才显示 enabled | 不单独启用 |
| DelegatedCompositing / DefaultPassthroughCommandDecoder / Scroll Prediction | 探测时没有看到目标 GPU 状态变化 | 没有匹配的交互/滚动性能 A/B | 未证实收益 |
| 多标签页内存/进程实验 | 12 页、多个配置已做探索采样 | 进程树 Private Bytes 采集精度不足；组间差异小且不稳定 | 不作结论 |

## 4. 浏览器反复启动问题

- 已定位到测试 runner：`chrome-motionmark-drdc-ab.cjs`，由 Bun 启动；它按 A/B/B/A/A/B 顺序连续启动独立 Chrome Profile。
- 该 runner 是本轮测试自动化产生的，不是主 Chrome 自身的后台行为。它因结果等待逻辑没有拿到目标结果而持续停留，造成反复启动观感。
- 已停止该 runner 的 PowerShell、Bun 和测试专用 Chrome 进程。
- 复核时没有发现活动 MotionMark / Speedometer / Puppeteer 测试进程、测试 Profile Chrome 进程或相关监听端口；筛选到的计划任务中没有对应测试启动项。
- 已清除 3 个过期 runner lock 和不完整的 DRDC 临时 Profile；所有结果 JSON 均保留。
- 结论边界：已确认本次反复启动来自测试 runner；计划任务筛查没有发现对应项，但这不等于证明系统绝无其他自动触发源。

## 5. 主配置与风险决策

- 主 Profile / Local State 未修改；Memory Saver 维持 aggressiveness=2 / state=2。
- 不将 ParallelDownloading、Simple Cache、GPU Raster、Zero-copy、Vulkan、QUIC 或 DXGI 参数写入主配置。
- GPU Raster + ignore-gpu-blocklist 只在隔离 Profile 中测试。HD 6700/6770 使用旧 AMD 8.17.10.1433 驱动；绕过 GPU 黑名单会改变多项 GPU 功能状态，存在稳定性风险。
- X: 当前可用空间为 0；本次交付缓存写入 C:，没有删除 X: 上其他数据。

## 6. 交付文件与证据

交付目录：
`C:\Users\ling4\Documents\Chrome-OC-Delivery-20261222`

- `raw\`：20 份原始 JSON、原始测试脚本和补测记录，约 787 KB。
- `SHA256.txt`：原始缓存文件的 SHA-256 校验值。
- 本报告：`交付报告_20261222.md`。

## 7. 验收清单

- [x] 找到并停止本次反复启动的测试 runner。
- [x] 复核没有残留测试 Chrome Profile 进程和相关调试监听端口。
- [x] 清理已确认过期的 runner lock 和不完整临时 Profile。
- [x] 汇总有效 A/B 数据，并把无效/不完整测试明确标记为未验收。
- [x] 将 20 份原始证据缓存到 C:，生成 SHA-256 清单。
- [x] 确认主 Chrome Profile / Local State 未修改。
- [ ] QUIC：取得实际 h3 协议证据后再进行 A/B。
- [ ] DXGI：取得实际功能生效证据并完成帧时间 A/B。
- [ ] EnableDrDc：修复 runner 等待条件后，先做单轮 smoke test，再进行有超时保护的平衡 A/B。
- [ ] GPU Raster + GPU blocklist bypass：若继续研究，需跨负载复测并监控 GPU hang/crash；当前不晋升主配置。
