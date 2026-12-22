#!/usr/bin/env python3
"""Recompute descriptive statistics and Welch 95% CIs from immutable raw JSON."""

from __future__ import annotations

import csv
import json
from pathlib import Path
from statistics import median

from scipy import stats

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "raw"
OUT = Path(__file__).resolve().parent / "summary.csv"


def load_json(name: str):
    with (RAW / name).open("r", encoding="utf-8") as stream:
        return json.load(stream)


def welch_row(name: str, a: list[float], b: list[float], unit: str, direction: str):
    result = stats.ttest_ind(b, a, equal_var=False)
    var_a = stats.tvar(a)
    var_b = stats.tvar(b)
    se = (var_a / len(a) + var_b / len(b)) ** 0.5
    df = (var_a / len(a) + var_b / len(b)) ** 2 / (
        (var_a / len(a)) ** 2 / (len(a) - 1) + (var_b / len(b)) ** 2 / (len(b) - 1)
    )
    delta = stats.tmean(b) - stats.tmean(a)
    critical = stats.t.ppf(0.975, df)
    low, high = delta - critical * se, delta + critical * se
    mean_a, mean_b = stats.tmean(a), stats.tmean(b)
    return {
        "test": name,
        "n_A": len(a),
        "n_B": len(b),
        "mean_A": mean_a,
        "mean_B": mean_b,
        "median_A": median(a),
        "median_B": median(b),
        "sd_A": stats.tstd(a),
        "sd_B": stats.tstd(b),
        "delta_B_minus_A": delta,
        "ci95_low": low,
        "ci95_high": high,
        "relative_change_pct": (mean_b / mean_a - 1) * 100,
        "p_unadjusted": result.pvalue,
        "unit": unit,
        "direction": direction,
        "method": "Welch independent-samples t interval/test",
    }


def main():
    rows = []

    download = load_json("parallel-download-results.json")
    rows.append(
        welch_row(
            "ParallelDownloading: local HTTP/1.1 Range download",
            [x["downloadMs"] for x in download if x["arm"] == "A"],
            [x["downloadMs"] for x in download if x["arm"] == "B"],
            "ms",
            "lower_is_better",
        )
    )

    cache_default = load_json("cache-backend-flush-retest.json")
    simple = load_json("simple-cache-flush-retest.json")
    sql = [x for x in cache_default if x["backend"] == "sql"]
    default = [x for x in cache_default if x["backend"] == "default"]
    rows.append(
        welch_row(
            "Cache backend: Simple vs Default (flush retest)",
            [x["warm"]["jsDurationMs"] for x in default],
            [x["warm"]["jsDurationMs"] for x in simple],
            "ms",
            "lower_is_better",
        )
    )
    rows.append(
        welch_row(
            "Cache backend: SQL vs Default (flush retest)",
            [x["warm"]["jsDurationMs"] for x in default],
            [x["warm"]["jsDurationMs"] for x in sql],
            "ms",
            "lower_is_better",
        )
    )
    rows.append(
        welch_row(
            "Cache backend: Simple vs SQL (flush retest)",
            [x["warm"]["jsDurationMs"] for x in sql],
            [x["warm"]["jsDurationMs"] for x in simple],
            "ms",
            "lower_is_better",
        )
    )

    speed = load_json("gpu-raster-speedometer-ab.json")
    rows.append(
        welch_row(
            "GPU Raster + blocklist bypass: Speedometer 3.1",
            [x["score"] for x in speed if x["arm"] == "A"],
            [x["score"] for x in speed if x["arm"] == "B"],
            "score",
            "higher_is_better",
        )
    )

    motion = load_json("motionmark-full-suite-partial.json")
    rows.append(
        welch_row(
            "GPU feature bundle: MotionMark Canvas Arcs",
            [x["data"]["raw"]["score"] for x in motion if x["arm"] == "A"],
            [x["data"]["raw"]["score"] for x in motion if x["arm"] == "B"],
            "score",
            "higher_is_better",
        )
    )

    animation = load_json("custom-animation-load-results.json")
    base = [x["perf"]["fps"] for x in animation if x["config"] == "A-baseline"]
    for config, label in (
        ("B-gpu-raster", "GPU Raster animation + scroll"),
        ("C-zero-copy", "Zero-copy animation + scroll"),
        ("D-vulkan", "Vulkan animation + scroll"),
    ):
        rows.append(
            welch_row(
                label,
                base,
                [x["perf"]["fps"] for x in animation if x["config"] == config],
                "FPS",
                "higher_is_better",
            )
        )

    ordered = sorted(range(len(rows)), key=lambda index: rows[index]["p_unadjusted"])
    running_max = 0.0
    for rank, index in enumerate(ordered):
        adjusted = min(1.0, (len(rows) - rank) * rows[index]["p_unadjusted"])
        running_max = max(running_max, adjusted)
        rows[index]["p_holm"] = running_max

    fields = list(rows[0])
    with OUT.open("w", newline="", encoding="utf-8-sig") as stream:
        writer = csv.DictWriter(stream, fieldnames=fields)
        writer.writeheader()
        writer.writerows(rows)

    print(f"Wrote {OUT}")
    for row in rows:
        print(
            f"{row['test']}: delta={row['delta_B_minus_A']:.6g} "
            f"CI95=[{row['ci95_low']:.6g}, {row['ci95_high']:.6g}] "
            f"p={row['p_unadjusted']:.6g} p_holm={row['p_holm']:.6g}"
        )


if __name__ == "__main__":
    main()
