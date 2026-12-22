# Chrome 158 实验性配置性能测试

- 日期：2026-12-22
- 设备：X99 / Xeon E5-2680 v3
- Chrome：158.0.8127.108
- OS：Windows 11 Pro build 26300
- 状态：已归档；主配置未变更

## 内容

- [完整测试与统计报告](report.md)
- [统计方法、限制和复现说明](analysis/README.md)
- [统计汇总 CSV](analysis/summary.csv)
- [统计计算脚本](analysis/analyze.py)
- [原始证据](raw/)
- [设备信息快照](device-info.yaml)
- [原始交付报告副本](source-delivery-report.md)

## 重要结论

1. ParallelDownloading 在本地限速 HTTP/1.1 Range 测试中显著缩短下载时间；不能直接外推到所有外网服务器。
2. Simple Cache 在固定热缓存工作负载中优于 Default；初测出现过一次缓存命中异常，原因未证实。
3. GPU Raster 组合的收益高度依赖负载；Speedometer 无显著收益，Canvas Arcs 大幅提升，另一个动画/滚动负载下降。
4. QUIC、DXGI、EnableDrDc 等项目没有完成性能验收。
5. 没有任何新 flag 晋升到主 Chrome 配置。

本结果包只包含本轮实际缓存的原始证据。缺失的测试 harness 不会伪装成已归档；参见报告中的复现限制。
