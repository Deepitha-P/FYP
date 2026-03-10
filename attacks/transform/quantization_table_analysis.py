"""
Quantization Table Analysis - Detects quantization artifacts in frequency domain.
"""
import os
import numpy as np
import cv2
from scipy import fft


def _get_gray(img):
    if len(img.shape) == 3:
        return cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    return img.copy()


def _block_dct(img, block_size=8):
    h, w = img.shape
    out = np.zeros_like(img, dtype=np.float64)
    for i in range(0, h, block_size):
        for j in range(0, w, block_size):
            block = img[i:i+block_size, j:j+block_size].astype(np.float64)
            if block.shape == (block_size, block_size):
                out[i:i+block_size, j:j+block_size] = fft.dctn(block, type=2, norm='ortho')
    return out


def run(stego_image, output_dir=None, original_image=None):
    """
    Quantization leaves peaks in DCT coefficient histogram; detect anomaly.
    """
    gray = _get_gray(stego_image).astype(np.float64)
    dct = _block_dct(gray)
    # Exclude DC; look at AC coefficient distribution
    ac = dct.ravel()
    ac = ac[np.abs(ac) > 0.1]
    if len(ac) == 0:
        metric_value = 0.0
    else:
        # Histogram of rounded ACs - quantization creates spikes
        bins = np.linspace(-50, 50, 101)
        hist, _ = np.histogram(ac, bins=bins)
        peakiness = np.max(hist) / (np.mean(hist) + 1e-10)
        metric_value = float(peakiness)
    stego_detected = metric_value > 2.0
    result = {
        "attack_name": "Quantization Table Analysis",
        "stego_detected": bool(stego_detected),
        "metric_value": metric_value,
    }
    if output_dir:
        os.makedirs(output_dir, exist_ok=True)
        with open(os.path.join(output_dir, "quantization_table_analysis.json"), "w") as f:
            import json
            json.dump(result, f, indent=2)
    return result
