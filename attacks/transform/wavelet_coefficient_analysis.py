"""
Wavelet Coefficient Analysis (DWT) - Multi-scale frequency anomalies.
"""
import os
import numpy as np
import cv2
import pywt
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt


def _get_gray(img):
    if len(img.shape) == 3:
        return cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    return img.copy()


def run(stego_image, output_dir=None, original_image=None):
    """
    DWT coefficient statistics; compare with original if available.
    """
    gray = _get_gray(stego_image).astype(np.float64)
    coeffs_s = pywt.dwt2(gray, 'haar')
    cA_s, (cH_s, cV_s, cD_s) = coeffs_s
    if original_image is not None:
        orig = _get_gray(original_image).astype(np.float64)
        if orig.shape != gray.shape:
            orig = cv2.resize(orig, (gray.shape[1], gray.shape[0]))
        coeffs_o = pywt.dwt2(orig, 'haar')
        cA_o, (cH_o, cV_o, cD_o) = coeffs_o
        diff_h = np.mean(np.abs(cH_s - cH_o))
        diff_v = np.mean(np.abs(cV_s - cV_o))
        diff_d = np.mean(np.abs(cD_s - cD_o))
        metric_value = float((diff_h + diff_v + diff_d) / 3)
        stego_detected = metric_value > 0.5
    else:
        # Variance of detail coefficients (stego can alter distribution)
        metric_value = float(np.var(cH_s) + np.var(cV_s) + np.var(cD_s))
        stego_detected = False
    result = {
        "attack_name": "Wavelet Coefficient Analysis",
        "stego_detected": bool(stego_detected),
        "metric_value": metric_value,
    }
    if output_dir:
        os.makedirs(output_dir, exist_ok=True)
        with open(os.path.join(output_dir, "wavelet_coefficient_analysis.json"), "w") as f:
            import json
            json.dump(result, f, indent=2)
        fig, axes = plt.subplots(2, 2, figsize=(8, 8))
        axes[0, 0].imshow(cA_s, cmap='gray')
        axes[0, 0].set_title('Approx (cA)')
        axes[0, 0].axis('off')
        axes[0, 1].imshow(cH_s, cmap='gray')
        axes[0, 1].set_title('Horizontal (cH)')
        axes[0, 1].axis('off')
        axes[1, 0].imshow(cV_s, cmap='gray')
        axes[1, 0].set_title('Vertical (cV)')
        axes[1, 0].axis('off')
        axes[1, 1].imshow(cD_s, cmap='gray')
        axes[1, 1].set_title('Diagonal (cD)')
        axes[1, 1].axis('off')
        plt.suptitle('Wavelet Coefficients (Stego)')
        plt.tight_layout()
        plt.savefig(os.path.join(output_dir, "wavelet_visualization.png"), dpi=100)
        plt.close()
    return result
