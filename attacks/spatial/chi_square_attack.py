"""
Chi-Square Attack - Detects LSB steganography via histogram pairing artifact.
"""
import os
import numpy as np
import cv2
from scipy import stats


def _get_gray(img):
    if len(img.shape) == 3:
        return cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    return img.copy()


def run(stego_image, output_dir=None):
    """
    Chi-Square test on pairs (2k, 2k+1). LSB embedding tends to equalize pairs.
    """
    gray = _get_gray(stego_image).astype(np.uint8)
    hist, _ = np.histogram(gray.ravel(), bins=256, range=(0, 256))
    # Pair values: n2k and n2k+1
    chi2_sum = 0
    dof = 0
    for k in range(128):
        n2k = hist[2 * k]
        n2k1 = hist[2 * k + 1]
        total = n2k + n2k1
        if total > 0:
            expected = total / 2
            chi2_sum += ((n2k - expected) ** 2 + (n2k1 - expected) ** 2) / (expected + 1e-10)
            dof += 1
    p_value = 1 - stats.chi2.cdf(chi2_sum, dof) if dof else 0.5
    # Low p-value => reject "no stego" => stego detected
    stego_detected = p_value < 0.05
    metric_value = float(chi2_sum / max(dof, 1))
    result = {
        "attack_name": "Chi-Square Attack",
        "stego_detected": bool(stego_detected),
        "metric_value": metric_value,
        "chi2_statistic": float(chi2_sum),
        "p_value": float(p_value),
    }
    if output_dir:
        os.makedirs(output_dir, exist_ok=True)
        with open(os.path.join(output_dir, "chi_square_attack.json"), "w") as f:
            import json
            json.dump(result, f, indent=2)
    return result
