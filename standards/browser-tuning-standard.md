# Browser Configuration Tuning Benchmark Standard

> Applies to browser flags, cache backends, GPU/compositor paths, protocol features and other browser configuration experiments. Complements browser-standard.md; it does not replace browser-vs-browser testing.

## 1. Experimental design

- Use an isolated temporary browser profile. Never mutate the user's primary profile or Local State during exploration.
- Record exact browser build, OS build, hardware, driver, flags, feature status, profile state and test asset hashes.
- Use a baseline A arm and one clearly specified treatment B arm. Do not bundle multiple features unless the experiment explicitly evaluates a bundle.
- Prefer randomized or balanced interleaved order (e.g. ABBA/BAAB); record actual execution order.
- Define warm-up, repetitions, timeout, stop condition and failure handling before execution.
- A failed, timed-out or partial run must remain in raw data and be marked invalid with a reason. Never silently delete it.
- Add a smoke test, mutual exclusion lock, global timeout and per-run timeout to automated browser launchers. Do not start a second runner while one is active.

## 2. Workload coverage

Use more than one workload before promoting a general browser configuration:

- Web application responsiveness: Speedometer.
- Graphics/rendering: MotionMark plus a workload representative of actual use.
- Cache: cold/warm/restart persistence, hit ratio, network request count and disk IO.
- Download: Range support, response validators, integrity and real-server compatibility.
- Protocol: verify negotiated protocol (e.g. h2 vs h3) before measuring performance.
- Memory/process behavior: report process-tree metrics and collection method.

A single synthetic benchmark can establish only a workload-specific result.

## 3. Statistics

For continuous outcomes, report at least n, mean, median, sample SD, min/max, relative change and a 95% confidence interval for the between-arm effect. Welch's independent-samples interval/test is acceptable when independent sampling is defensible; use paired analysis for genuinely matched runs.

- State the sign convention (B − A) and whether higher or lower is better.
- Report effect size and practical significance, not p-value alone.
- State whether p-values are adjusted for multiple comparisons. Exploratory batches should label unadjusted p-values.
- Do not infer a causal effect from a bundled treatment that changes multiple feature states.
- Odds Ratio (OR) is for binary outcomes, not continuous time, score or FPS. Use OR only when the binary event and contingency counts are defined.
- Report the benchmark's own uncertainty separately from the confidence interval of the A/B group difference.
- Small samples, ceiling effects, autocorrelation, order effects and unstable workload conditions must be discussed.

## 4. Promotion gate

A candidate may be promoted only when all apply:

1. The intended feature is confirmed active in diagnostics.
2. A/B tests are valid, repeatable and adequately sampled.
3. Improvement is practically meaningful and supported by an effect CI.
4. No material regression across representative workloads.
5. No crash, GPU hang, corruption, cache-integrity or protocol reliability regression.
6. The result is reproduced on a real workload or independent test path.
7. Scripts, raw data, environment metadata and analysis are archived together.

If any gate is unmet, retain as an experimental candidate; do not write to the primary browser configuration.

## 5. Result package

Each result package should contain:

- README.md: entry point and verdict.
- report.md: methods, environment, all results, exceptions and limitations.
- device-info.yaml: snapshot of the registered device.
- raw/: immutable raw JSON/logs and original hash manifest.
- analysis/: reproducible analysis script, summary CSV and statistical-method notes.
- source-delivery-report.md: optional original handoff copy when importing an existing experiment.

Never invent missing harnesses. Record missing scripts as a reproducibility limitation.
