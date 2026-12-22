# Chrome 158 性能补测记录（2026-12-22）

## 环境
- Chrome 158.0.8127.108
- Windows 11 Pro build 26300
- CPU Xeon E5-2680 v3；RAM 20 GB
- GPU AMD Radeon HD 6700/6770 系列，旧版 AMD 驱动
- 所有测试均使用独立临时 Profile；未修改主 Profile / Local State。

## 公开基准依据
- Speedometer 3.1：测 Web 应用响应性，覆盖 Todo、富文本、图表、新闻站点交互。官方说明建议使用干净独立 Profile、关闭后台程序、保持页面聚焦并重复运行。
- MotionMark 1.3.2：测 CSS/SVG/Canvas 图形动画负载，通过逐步增加场景复杂度估计维持目标帧率的能力。
- 本轮 MotionMark 自动化未能得到有效成绩（触发按钮后结果区始终为空），因此不纳入性能结论；不伪造分数。

## Speedometer 3.1 A/B：GPU Raster + ignore-gpu-blocklist
A/B 交错顺序，独立 Profile，每组 3 次：
| 顺序 | 配置 | 分数 | 页面给出的误差 |
|---:|---|---:|---:|
| 1 | A 默认 | 14.9 | ±0.67 |
| 2 | B GPU Raster + 忽略 GPU 黑名单 | 15.3 | ±0.87 |
| 3 | B | 15.5 | ±1.10 |
| 4 | A | 15.3 | ±0.99 |
| 5 | A | 15.0 | ±0.86 |
| 6 | B | 15.2 | ±0.97 |

- A 中位数：15.0；B 中位数：15.3；中位数差约 +2.0%。
- 每次报告的误差区间明显重叠，样本量只有 3 组，不能认定存在可重复的真实收益。
- 结论：**未证实 GPU Raster 带来有意义的整体 Web 响应性提升；不得晋升主配置。**

## Speedometer 3.1 补充探索：Zero-copy / Vulkan
这批只完成了每个实验 2 次，且顺序并非完整平衡的三轮 A/B，作为探索数据而非验收数据：
| 配置 | 分数 | 页面误差 |
|---|---:|---:|
| Zero-copy | 14.8 | ±0.99 |
| 默认 | 14.7 | ±0.76 |
| Zero-copy | 14.6 | ±0.95 |
| Vulkan feature 参数 | 15.1 | ±1.00 |
| 默认 | 14.7 | ±0.92 |
| Vulkan feature 参数 | 14.9 | ±0.87 |

- 两组分数差均小于页面自身误差范围；没有可确认的性能收益。
- Vulkan 的启动参数不等于已证明底层渲染后端切换；需要 GPU diagnostics 确认。
- 结论：**Zero-copy、Vulkan 均未证实收益；不晋升主配置。**

## 自建负载辅助实验（非标准基准）
默认 / GPU Raster / Zero-copy / Vulkan 各 5 次，使用独立 Profile，Canvas 动画 + 长页面滚动：
- 默认 FPS：约 59.71–59.87。
- GPU Raster + ignore blocklist：约 54.96–55.90。
- Zero-copy：约 59.87–60.02。
- Vulkan 参数：约 59.71–59.87。

限制：该负载的帧率接近 60 Hz 上限，且配置按组连续运行，非交错 A/B；只能视为辅助诊断信号，不能作为验收证据。GPU Raster 组的结果偏低，值得警惕，但必须用标准图形基准复核。

## 当前决策
- 主 Profile 不修改。
- Memory Saver 仍为 aggressiveness=2 / state=2。
- enabled_labs_experiments 未发现启用项。
- 本轮未找到可证明提高 CPU/GPU 硬件时钟频率的 Chrome flag。Chrome flags 可以改变渲染路径/调度/实验功能，但不等于硬件超频。
- 当前没有任何新 flag 达到“性能提升、稳定性无回退、可晋升”的验收门槛。

## 尚未完成的验收项
1. MotionMark 1.3.2：自动化点击后结果区未产出有效数据，需要改为可见、前台、真实窗口流程再测。
2. 对 Zero-copy / Vulkan 做平衡顺序、至少 3 次的标准基准复测，并确认 GPU backend / feature status。
3. 从 Chrome 158 Windows 适用 flags 中继续筛选并测试缓存、QUIC、并行下载、进程/调度/滚动相关候选；每项须先确认功能确实生效，再做匹配工作负载 A/B。
4. 完成后再次检查主 Profile、主 Chrome 进程、临时 Profile 与端口。

**本记录是补测阶段记录，不是最终验收报告。**
