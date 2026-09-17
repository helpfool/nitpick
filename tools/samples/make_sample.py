#!/usr/bin/env python3
"""
Build a realistic PresentMon capture for testing the frametime parser.

Columns and semantics come from PresentMon's own documentation:
https://github.com/GameTechDev/PresentMon/blob/main/README-ConsoleApplication.md
This is the default metric set - no --v1_metrics or --v2_metrics.

    python3 tools/samples/make_sample.py
"""
import math
import os
import random

HERE = os.path.dirname(os.path.abspath(__file__))

COLS = ["Application", "ProcessID", "SwapChainAddress", "PresentRuntime", "SyncInterval",
        "PresentFlags", "AllowsTearing", "PresentMode", "FrameType", "CPUStartTime",
        "MsCPUBusy", "MsCPUWait", "MsGPULatency", "MsGPUTime", "MsGPUBusy", "MsGPUWait",
        "DisplayLatency", "DisplayedTime", "MsAnimationError", "AnimationTime",
        "MsClickToPhotonLatency", "MsAllInputToPhotonLatency", "InstrumentedLatency",
        "MsBetweenPresents", "MsInPresentAPI", "MsBetweenDisplayChange", "MsUntilDisplayed",
        "MsRenderPresentLatency", "MsBetweenSimulationStart", "MsBetweenAppStart"]


def write(path, app, pid, seconds, base_ft, gpu_ratio, shader_burst, drop_rate, seed):
    """One capture. gpu_ratio is how much of each frame the GPU is actually busy."""
    rnd = random.Random(seed)
    rows, t, n = [], 0.0, 0
    while t < seconds * 1000.0:
        ft = base_ft * rnd.uniform(0.94, 1.08)
        # shader compilation: heavy spikes early, fading out
        if shader_burst and t < 90000:
            if rnd.random() < 0.035 * max(0.0, 1.0 - t / 90000.0) * 3:
                ft += rnd.uniform(18, 70)
        # the odd spike later on, as any real capture has
        elif rnd.random() < 0.0015:
            ft += rnd.uniform(10, 26)
        gpu = min(ft * 0.98, ft * gpu_ratio * rnd.uniform(0.93, 1.05))
        cpu = max(0.4, ft - gpu) * rnd.uniform(0.5, 0.95)
        dropped = rnd.random() < drop_rate
        rows.append([
            app, pid, "0x000001F4A2B8C0D0", "DXGI", 0,
            0, 1, "Hardware: Independent Flip", "Application", round(t / 1000.0, 6),
            round(cpu, 4), round(max(0.0, ft - cpu), 4), round(rnd.uniform(0.3, 1.4), 4),
            round(gpu * rnd.uniform(1.0, 1.06), 4), round(gpu, 4), round(rnd.uniform(0.1, 0.9), 4),
            round(ft * rnd.uniform(1.2, 1.9), 4),
            "NA" if dropped else round(ft * rnd.uniform(0.95, 1.05), 4),
            round(rnd.uniform(-1.2, 1.2), 4), round(t / 1000.0, 6),
            round(rnd.uniform(18, 45), 4), round(rnd.uniform(18, 45), 4),
            round(rnd.uniform(20, 50), 4),
            round(ft, 4), round(rnd.uniform(0.05, 0.4), 4),
            round(ft * rnd.uniform(0.98, 1.02), 4), round(ft * rnd.uniform(0.8, 1.3), 4),
            round(ft * rnd.uniform(0.9, 1.4), 4), round(ft, 4), round(ft, 4),
        ])
        t += ft
        n += 1
    with open(path, "w", newline="\n") as f:
        f.write(",".join(COLS) + "\n")
        for r in rows:
            f.write(",".join(str(x) for x in r) + "\n")
    print("%s  %d frames, %.0fs" % (os.path.basename(path), n, t / 1000.0))


if __name__ == "__main__":
    # CPU bound, with shader compilation stutters early in the session
    write(os.path.join(HERE, "cs2-cpu-bound.csv"), "cs2.exe", 14820, 180,
          7.4, 0.55, True, 0.004, 7)
    # GPU bound and steady
    write(os.path.join(HERE, "cyberpunk2077-gpu-bound.csv"), "Cyberpunk2077.exe", 9112, 120,
          15.6, 0.94, False, 0.001, 11)
