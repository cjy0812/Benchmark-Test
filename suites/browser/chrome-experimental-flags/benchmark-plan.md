# Chrome Experimental Flags Benchmark Plan

## Purpose

Evaluate experimental Chrome flags and backend choices on the registered X99 system without changing the primary Chrome profile.

## Governing standard

- General: standards/BENCHMARK_STANDARD.md
- Browser workload: standards/browser-standard.md
- Configuration A/B: standards/browser-tuning-standard.md
- Execution rules: AGENTS.md

## Safety and isolation

- Use a unique temporary user-data-dir for every independent arm/session.
- Do not modify the primary Chrome profile, Local State or user flags.
- Enforce a single active runner with an exclusive lock.
- Every runner must have a smoke-test mode, per-run timeout, global deadline and durable result checkpoint.
- Preserve invalid/partial runs and record the reason.
- Before cleanup, verify exact process command lines and profile paths; never terminate the user's primary Chrome.

## Test families

| Family | Primary outcome | Required verification |
|---|---|---|
| Download parallelism | Download wall time | Range requests, file integrity, server compatibility |
| Cache backend | Warm read latency | Cache hit ratio, network requests, restart persistence |
| GPU raster/compositor | Frame time / benchmark score | Feature status, renderer, GPU errors, multiple workloads |
| QUIC / HTTP/3 | Request latency | Actual negotiated h3 protocol before A/B |
| DXGI / presentation | Frame-time distribution | Confirm feature activation and collect reliable frame-time data |
| Memory / tabs | Process-tree memory | Document collection method and repeatability |

## Promotion criteria

Follow standards/browser-tuning-standard.md. A single benchmark win is not sufficient for general promotion. Keep experimental flags out of the primary profile until representative workloads and stability checks pass.

## Current imported run

See results/2026/2026-12-22_X99-E5-2680v3_chrome-optimization_v1/README.md.

This plan records the test family and future acceptance criteria; it does not claim that missing historical harnesses have been reconstructed.
