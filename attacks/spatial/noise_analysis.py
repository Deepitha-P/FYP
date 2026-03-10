"""
Noise Analysis - Unusual noise pattern from LSB embedding.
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
    Estimate "noise" as residual after smooth prediction; LSB stego adds specific noise.
    """
    gray = _get_gray(stego_image).astype(np.float64)
    # Predict with 3x3 mean (excluding center)
    kernel = np.ones((3, 3), np.float64) / 9
    smooth = cv2.filter2D(gray, -1, kernel)
    residual = np.abs(gray - smooth)
    metric_value = float(np.mean(residual))
    # Distribution of residual: LSB embedding can show discrete peaks
    hist, _ = np.histogram(residual.ravel(), bins=50, range=(0, 50))
    peak_ratio = np.max(hist) / (np.sum(hist) + 1e-10)
    stego_detected = metric_value > 2.0 or peak_ratio > 0.3
    result = {
        "attack_name": "Noise Analysis",
        "stego_detected": bool(stego_detected),
        "metric_value": metric_value,
        "peak_ratio": float(peak_ratio),
    }
    if output_dir:
        os.makedirs(output_dir, exist_ok=True)
        with open(os.path.join(output_dir, "noise_analysis.json"), "w") as f:
            import json
            json.dump(result, f, indent=2)
        fig, ax = plt.subplots(figsize=(6, 4))
        ax.hist(residual.ravel(), bins=50, range=(0, 50), color='coral', alpha=0.8)
        ax.set_xlabel('Residual magnitude')
        ax.set_ylabel('Frequency')
        ax.set_title('Noise (Residual) Distribution')
        fig.tight_layout()
        fig.savefig(os.path.join(output_dir, "noise_distribution.png"), dpi=100)
        plt.close()
    return result
