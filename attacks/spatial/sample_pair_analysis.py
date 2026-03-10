"""
Sample Pair Analysis (SPA) - Estimates embedding rate from trace set analysis.
"""
import os
import numpy as np
import cv2


def _get_gray(img):
    if len(img.shape) == 3:
        return cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    return img.copy()


def run(stego_image, output_dir=None):
    """
    Simplified SPA: use trace sets (pairs of pixels) to detect LSB embedding.
    """
    gray = _get_gray(stego_image).astype(np.uint8)
    h, w = gray.shape
    pixels = gray.ravel()
    # Sample pairs (horizontal)
    n = min(len(pixels) - 1, 50000)
    idx = np.random.RandomState(42).choice(len(pixels) - 1, size=n, replace=False)
    p1 = pixels[idx]
    p2 = pixels[idx + 1]
    # Trace set statistics: x_i < x_j and LSB flip relationship
    diff = (p2.astype(int) - p1.astype(int))
    # Count pairs where difference is 1 (sensitive to LSB)
    diff1 = np.sum(np.abs(diff) == 1)
    ratio = diff1 / (n + 1e-10)
    # Higher ratio can indicate LSB embedding
    metric_value = float(ratio)
    stego_detected = ratio > 0.02
    result = {
        "attack_name": "Sample Pair Analysis",
        "stego_detected": bool(stego_detected),
        "metric_value": metric_value,
        "pair_count": int(n),
    }
    if output_dir:
        os.makedirs(output_dir, exist_ok=True)
        with open(os.path.join(output_dir, "sample_pair_analysis.json"), "w") as f:
            import json
            json.dump(result, f, indent=2)
    return result
