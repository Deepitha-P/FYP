"""
Pixel Correlation Analysis - Adjacent pixel correlation disrupted by LSB embedding.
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
    Correlation between adjacent pixels; LSB embedding tends to reduce it.
    """
    gray = _get_gray(stego_image).astype(np.float64)
    h, w = gray.shape
    # Horizontal correlation
    p1 = gray[:, :-1].ravel()
    p2 = gray[:, 1:].ravel()
    corr_h = np.corrcoef(p1, p2)[0, 1] if np.std(p1) > 0 and np.std(p2) > 0 else 0
    # Vertical correlation
    p1 = gray[:-1, :].ravel()
    p2 = gray[1:, :].ravel()
    corr_v = np.corrcoef(p1, p2)[0, 1] if np.std(p1) > 0 and np.std(p2) > 0 else 0
    metric_value = float((corr_h + corr_v) / 2)
    # Lower correlation can indicate LSB noise
    stego_detected = metric_value < 0.85
    result = {
        "attack_name": "Pixel Correlation Analysis",
        "stego_detected": bool(stego_detected),
        "metric_value": metric_value,
        "corr_horizontal": float(corr_h),
        "corr_vertical": float(corr_v),
    }
    if output_dir:
        os.makedirs(output_dir, exist_ok=True)
        with open(os.path.join(output_dir, "pixel_correlation_analysis.json"), "w") as f:
            import json
            json.dump(result, f, indent=2)
    return result
