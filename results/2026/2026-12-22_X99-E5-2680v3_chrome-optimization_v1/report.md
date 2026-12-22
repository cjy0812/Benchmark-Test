# Chrome 158 实验性配置 A/B 测试报告

> 结果包：2026-12-22_X99-E5-2680v3_chrome-optimization_v1
> 原始交付缓存：C:\Users\ling4\Documents\Chrome-OC-Delivery-20261222
> 本报告是正式归档版本；原始报告副本保留为 source-delivery-report.md。

## 1. 环境

| 项目 | 环境 |
|---|---|
| Chrome | 158.0.8127.108 |
| OS | Windows 11 Pro build 26300 |
| CPU | Xeon E5-2680 v3 |
| RAM | 20 GB |
| GPU | AMD Radeon HD 6700 Series / HD 6770 1 GB |
| GPU 驱动 | 8.17.10.1433 |
| 测试隔离 | 独立临时 Chrome Profile |
| 主配置 | 未修改主 Profile、Local State、flags |

## 2. 统计口径

统计脚本位于 analysis/analyze.py，输出 analysis/summary.csv。

- 连续指标：Welch 独立样本 t 检验、双侧 95% CI。
- 差值：B 均值 − A 均值。
- 同时报告未校正 p 值和对 9 项主要比较执行 Holm 校正后的 p 值；结论优先参考校正结果。
- OR 不适用：本轮核心结果均为连续变量，不是二分类结局。
- 结果解释同时考虑效应大小、样本量、测量误差、跨负载一致性和混杂因素。

## 3. 结果摘要

| 测试 | B 相对 A | 95% CI（B−A） | p（未校正） | p（Holm） | 判断 |
|---|---:|---:|---:|---:|---|
| ParallelDownloading 下载耗时 | -65.24% | [-10990.0, -10942.8] ms | 2.74e-21 | 2.47e-20 | 受控 Range 场景强收益 |
| Simple Cache 热缓存耗时 | -37.31% | [-104.46, -76.34] ms | 5.57e-7 | 4.46e-6 | 固定工作负载收益 |
| SQL Cache 热缓存耗时 | -31.35% | [-88.68, -63.24] ms | 1.48e-5 | 8.90e-5 | 固定工作负载收益 |
| Simple vs SQL 缓存耗时 | -8.68% | [-25.09, -3.79] ms | 0.0163 | 0.0653 | Holm 后未达 0.05 |
| GPU Raster Speedometer | +1.09% | [-0.095, +0.415] 分 | 0.181 | 0.362 | 未证实提升 |
| GPU 功能组合 MotionMark | +122.53% | [+2779.47, +3882.99] 分 | 0.000116 | 0.000580 | Canvas Arcs 特定场景提升 |
| GPU Raster 动画/滚动 | -7.34% | [-4.842, -3.943] FPS | 6.44e-6 | 4.51e-5 | 该负载明显下降 |
| Zero-copy 动画/滚动 | +0.19% | [+0.013, +0.211] FPS | 0.0315 | 0.0945 | Holm 后不显著，实际意义不足 |
| Vulkan 动画/滚动 | -0.004% | [-0.103, +0.098] FPS | 0.961 | 0.961 | 无差异证据 |

> 注意：缓存行是 flush 等待复测的 5 次数据；Simple 初测异常单独保留并讨论。GPU MotionMark 测试 B 是多功能组合，不能解释为 GPU Raster 单项效果。

## 4. 分项解读

### 4.1 ParallelDownloading

- 32 MiB 文件，本地 HTTP/1.1 Range 服务，单连接限速约 1.95 MiB/s。
- A/B 交错，各 5 次。
- A 平均 16809.2 ms，中位数 16811 ms，SD 14.50 ms。
- B 平均 5842.8 ms，中位数 5842 ms，SD 17.53 ms。
- B 耗时下降 65.24%，约为 2.88 倍吞吐表现。
- A 每次 1 个请求；B 每次 3 个请求，其中 2 个 Range 请求。10 次文件均完整。

**判断：** 受控 Range 场景收益强且稳定。不能外推到不支持 Range、缺少强校验器、内容长度不明确或不同协议路径的站点。值得作为候选继续做真实站点验证，不写入主配置。

### 4.2 HTTP Cache Backend

flush 等待复测：

| 后端 | 数据（ms） | 均值 | 中位数 | SD |
|---|---|---:|---:|---:|
| Default | 259.2, 245.6, 236.0, 236.6, 234.2 | 242.32 | 236.6 | 10.42 |
| Simple | 147.5, 154.1, 153.6, 163.9, 140.5 | 151.92 | 153.6 | 8.68 |
| SQL | 171.6, 166.4, 169.0, 164.2, 160.6 | 166.36 | 166.4 | 4.25 |

- Simple 相对 Default 平均耗时下降 37.31%。
- SQL 相对 Default 平均耗时下降 31.35%。
- Simple 相对 SQL 平均耗时下降 8.68%。

初测 Simple 曾出现 7670.3 ms、仅 14/64 命中的异常；后续 flush 等待复测及专项复测均未复现。异常根因未证实，不能删除该记录或把它当作已解决。

**判断：** Simple 在固定热缓存 workload 下最快，但样本规模、资源尺寸、访问模式有限；缓存持久化异常仍是可靠性风险。暂不切换主缓存后端。

### 4.3 Speedometer 3.1：GPU Raster + blocklist bypass

- A：14.5、14.7、14.7、14.8、14.5；均值 14.64。
- B：14.6、15.1、14.7、14.9、14.7；均值 14.80。
- 组间差 +0.16 分，95% CI 跨 0，p=0.181。

**判断：** 没有证据确认整体 Web 应用响应性改善。

### 4.4 MotionMark 1.3.2：Canvas Arcs

- A：2756.92、2893.97、2505.40；均值 2718.76。
- B：6187.92、6220.50、5741.56；均值 6049.99。
- 均值提升 122.53%，组间 95% CI 不跨 0。

但 B 的 feature status 同时变化：
- rasterization：unavailable_off → enabled_force
- skia_graphite：unavailable_off → enabled_on
- video_decode：unavailable_off → enabled

**判断：** 特定 Canvas Arcs 场景有强提升信号，但无法归因于 GPU Raster 单项，也不能推广到普通网页负载。

### 4.5 自建 Canvas 动画 + 长页面滚动

每配置 5 次，约 12 秒采样：
- Default 平均 59.807 FPS。
- GPU Raster 平均 55.414 FPS，下降 7.34%。
- Zero-copy 平均 59.919 FPS，仅增加 0.19%。
- Vulkan 平均 59.805 FPS，几乎无变化。

GPU Raster 结果与 MotionMark 不一致，进一步说明负载依赖性。Zero-copy 虽然未校正 p=0.0315，但效应仅 0.19%，且接近 60 Hz 上限，不能作为实用收益。

### 4.6 Zero-copy / Vulkan Speedometer 探索

Zero-copy 和 Vulkan 每组只有 2 次，样本不足；分数差异处于页面报告误差范围附近。不能作稳定性或性能晋升结论。

## 5. 未完成性能验收

| 项目 | 已确认 | 未完成事项 |
|---|---|---|
| QUIC | 成功请求协议为 h2；强制尝试出现 ERR_QUIC_PROTOCOL_ERROR | 未取得成功 h3 样本，不能做 HTTP/3 A/B |
| DXGI Waitable Swap Chain | 尝试 MaxQueuedFrames 1/2/3 | 未确认真实生效；没有可靠帧时间 A/B |
| EnableDrDc | feature probe 确认 direct_rendering_display_compositor=enabled_on | 没有性能数据；runner 等待逻辑曾卡住 |
| SkiaGraphite | 单独启用仍 unavailable_off | 组合配置才启用，未单独验证 |
| DelegatedCompositing / DefaultPassthroughCommandDecoder / Scroll Prediction | 探测没有观察到目标状态变化 | 没有有效性能 A/B |
| 多标签页内存 | 12 页探索测试 | Private Bytes 采集精度不足，不作结论 |

## 6. 自动化反复启动问题

已定位到本轮测试 runner chrome-motionmark-drdc-ab.cjs。等待逻辑未获得目标结果，runner 持续处于等待流程并反复启动隔离 Chrome。已停止 runner、PowerShell、Bun 和测试 Profile Chrome；清除已确认过期 lock 与不完整临时 Profile。主 Chrome 进程未误杀。

筛查未发现对应计划任务，但这不证明系统中不存在任何其他自动触发源。

## 7. 主配置决策

- 不将 ParallelDownloading、Simple Cache、GPU Raster、Zero-copy、Vulkan、QUIC、DXGI 写入主配置。
- 优先后续验证 ParallelDownloading 的真实站点兼容性，以及 Simple Cache 的持久化可靠性。
- GPU Raster + ignore-gpu-blocklist 不晋升：结果跨负载冲突，且当前 AMD 驱动较旧。

## 8. 复现与证据边界

- raw/ 保留原始 JSON、现存 JS 测试脚本、补充记录和原始 SHA-256 清单。
- analysis/analyze.py 可重算本报告主要 Welch 统计量。
- 原始交付缓存中未包含所有测试 harness（尤其部分下载/缓存 runner），因此不能宣称整个实验可从仓库完整一键重跑。
- CSV 同时保留未校正 p 值，并对 9 项主要比较执行 Holm 校正；小样本结果仍属于探索性证据。
- 原始交付报告完整副本保留在 source-delivery-report.md。

## 9. 验收清单

- [x] 原始交付缓存文件已复制到正式结果目录；20/20 原始 SHA-256 校验通过。
- [x] 原始 SHA-256 清单原样保留。
- [x] 统计脚本已运行并生成 CSV；9 项比较均计算 Welch 95% CI 和 Holm 校正 p 值。
- [x] Ruff format --check 和 Ruff check 通过。
- [x] 报告明确区分功能探测、性能结果和未完成实验。
- [x] 主 Chrome Profile / Local State 未修改。
- [x] Git diff --check 通过。
- [x] 已提交并 push；本地 main 与 origin/main 同步（提交 93e7e98）。
