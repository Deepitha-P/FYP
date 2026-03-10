"""
Entropy Analysis - Image entropy changes with LSB embedding.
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


def _entropy(img):
    hist, _ = np.histogram(img.ravel(), bins=256, range=(0, 256))
    p = hist / (img.size + 1e-10)
    p = p[p > 0]
    return -np.sum(p * np.log2(p))


def run(stego_image, output_dir=None):
    """
    High entropy (close to 8) can indicate random LSB embedding.
    """
    gray = _get_gray(stego_image).astype(np.uint8)
    ent = _entropy(gray)
    metric_value = float(ent)
    # Natural images often 7-7.5; heavily embedded can approach 8
    stego_detected = ent > 7.6
    result = {
        "attack_name": "Entropy Analysis",
        "stego_detected": bool(stego_detected),
        "metric_value": metric_value,
    }
    if output_dir:
        os.makedirs(output_dir, exist_ok=True)
        with open(os.path.join(output_dir, "entropy_analysis.json"), "w") as f:
            import json
            json.dump(result, f, indent=2)
        fig, ax = plt.subplots(figsize=(5, 3))
        ax.bar(['Entropy'], [ent], color='teal')
        ax.axhline(y=8, color='gray', linestyle='--', label='Max (8)')
        ax.set_ylabel('Bits')
        ax.set_ylim(0, 8.5)
        ax.set_title('Image Entropy')
        ax.legend()
        fig.tight_layout()
        fig.savefig(os.path.join(output_dir, "entropy_chart.png"), dpi=100)
        plt.close()
    return result
