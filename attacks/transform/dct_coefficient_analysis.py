"""
DCT Coefficient Analysis - Frequency domain anomalies (e.g. JPEG / block DCT).
"""
import os
import numpy as np
import cv2
from scipy import fft
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt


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
    Compare DCT coefficient statistics; stego can alter AC coefficient distribution.
    """
    gray = _get_gray(stego_image).astype(np.float64)
    if original_image is not None:
        orig = _get_gray(original_image).astype(np.float64)
        if orig.shape != gray.shape:
            orig = cv2.resize(orig, (gray.shape[1], gray.shape[0]))
    else:
        orig = gray  # no reference
    dct_stego = _block_dct(gray)
    dct_orig = _block_dct(orig)
    # Anomaly: difference in AC energy
    ac_stego = np.abs(dct_stego).ravel()
    ac_orig = np.abs(dct_orig).ravel()
    diff_mean = np.mean(np.abs(ac_stego - ac_orig))
    metric_value = float(diff_mean)
    stego_detected = metric_value > 0.5 if original_image is not None else False
    result = {
        "attack_name": "DCT Coefficient Analysis",
        "stego_detected": bool(stego_detected),
        "metric_value": metric_value,
        "statistical_anomaly": metric_value,
    }
    if output_dir:
        os.makedirs(output_dir, exist_ok=True)
        with open(os.path.join(output_dir, "dct_coefficient_analysis.json"), "w") as f:
            import json
            json.dump(result, f, indent=2)
        fig, axes = plt.subplots(1, 2, figsize=(10, 4))
        axes[0].imshow(np.log1p(np.abs(dct_stego)), cmap='hot')
        axes[0].set_title('DCT (Stego)')
        axes[0].axis('off')
        axes[1].imshow(np.log1p(np.abs(dct_stego - dct_orig)), cmap='hot')
        axes[1].set_title('DCT Difference')
        axes[1].axis('off')
        plt.tight_layout()
        plt.savefig(os.path.join(output_dir, "dct_heatmap.png"), dpi=100)
        plt.close()
    return result
