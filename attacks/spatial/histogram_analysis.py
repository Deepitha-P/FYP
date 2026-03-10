"""
Histogram Analysis - Detects anomalies in pixel value distribution (LSB embedding).
"""
import os
import numpy as np
import cv2
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt


def _get_gray(img):
    if len(img.shape) == 3:
        return cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    return img.copy()


def run(stego_image, output_dir=None):
    """
    Analyze histogram for LSB artifacts: even/odd pairing, unusual smoothness.
    """
    gray = _get_gray(stego_image).astype(np.uint8)
    hist, _ = np.histogram(gray.ravel(), bins=256, range=(0, 256))
    # Metric: variance of differences between adjacent bins (smoother => more stego-like)
    diff = np.diff(hist.astype(float))
    smoothness = 1.0 / (1.0 + np.var(diff))
    # Pair ratio: in LSB stego, (2k, 2k+1) tend to be similar
    pair_ratios = []
    for k in range(128):
        a, b = hist[2 * k], hist[2 * k + 1]
        s = a + b
        if s > 0:
            pair_ratios.append(min(a, b) / s)
    pair_metric = np.mean(pair_ratios) if pair_ratios else 0.5
    # High pair_metric (close to 0.5) suggests pairing artifact => stego
    metric_value = float(pair_metric)
    stego_detected = pair_metric > 0.45
    result = {
        "attack_name": "Histogram Analysis",
        "stego_detected": bool(stego_detected),
        "metric_value": metric_value,
        "smoothness": float(smoothness),
    }
    if output_dir:
        os.makedirs(output_dir, exist_ok=True)
        with open(os.path.join(output_dir, "histogram_analysis.json"), "w") as f:
            import json
            json.dump(result, f, indent=2)
        fig, ax = plt.subplots(figsize=(8, 4))
        ax.bar(range(256), hist, color='steelblue', alpha=0.8)
        ax.set_xlabel('Pixel value')
        ax.set_ylabel('Frequency')
        ax.set_title('Stego Image Histogram')
        fig.tight_layout()
        fig.savefig(os.path.join(output_dir, "histogram.png"), dpi=100)
        plt.close()
    return result
