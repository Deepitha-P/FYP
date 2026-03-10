"""
Frequency Domain Statistical Analysis - FFT magnitude/phase statistics.
"""
import os
import numpy as np
import cv2
from scipy import fft as scipy_fft


def _get_gray(img):
    if len(img.shape) == 3:
        return cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    return img.copy()


def run(stego_image, output_dir=None, original_image=None):
    """
    Compare FFT magnitude/phase statistics; stego can introduce anomalies.
    """
    gray = _get_gray(stego_image).astype(np.float64)
    f = scipy_fft.fft2(gray)
    mag = np.abs(f)
    if original_image is not None:
        orig = _get_gray(original_image).astype(np.float64)
        if orig.shape != gray.shape:
            orig = cv2.resize(orig, (gray.shape[1], gray.shape[0]))
        f_orig = scipy_fft.fft2(orig)
        mag_orig = np.abs(f_orig)
        diff = np.abs(mag - mag_orig)
        metric_value = float(np.mean(diff))
        stego_detected = metric_value > 1.0
    else:
        # No reference: use high-frequency energy ratio as proxy
        h, w = mag.shape
        cy, cx = h // 2, w // 2
        low = mag[cy-cy//2:cy+cy//2, cx-cx//2:cx+cx//2].mean()
        high = mag.mean()
        metric_value = float(high / (low + 1e-10))
        stego_detected = False
    result = {
        "attack_name": "Frequency Domain Statistical Analysis",
        "stego_detected": bool(stego_detected),
        "metric_value": metric_value,
    }
    if output_dir:
        os.makedirs(output_dir, exist_ok=True)
        with open(os.path.join(output_dir, "frequency_domain_statistical.json"), "w") as f:
            import json
            json.dump(result, f, indent=2)
    return result
