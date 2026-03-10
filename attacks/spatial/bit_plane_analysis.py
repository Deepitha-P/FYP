"""
Bit Plane Analysis - LSB plane randomness and structure.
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


def _entropy(arr):
    hist, _ = np.histogram(arr.ravel(), bins=256, range=(0, 256))
    p = hist / (arr.size + 1e-10)
    p = p[p > 0]
    return -np.sum(p * np.log2(p))


def run(stego_image, output_dir=None):
    """
    Analyze bit planes; LSB plane with high entropy suggests random hidden data.
    """
    gray = _get_gray(stego_image).astype(np.uint8)
    planes = []
    for b in range(8):
        plane = ((gray >> b) & 1).astype(np.uint8) * 255
        planes.append(plane)
    lsb_entropy = _entropy(planes[0])
    # Random LSB plane has entropy ~1; natural image LSB often lower
    metric_value = float(lsb_entropy)
    stego_detected = lsb_entropy > 0.95
    result = {
        "attack_name": "Bit Plane Analysis",
        "stego_detected": bool(stego_detected),
        "metric_value": metric_value,
        "lsb_entropy": metric_value,
    }
    if output_dir:
        os.makedirs(output_dir, exist_ok=True)
        with open(os.path.join(output_dir, "bit_plane_analysis.json"), "w") as f:
            import json
            json.dump(result, f, indent=2)
        fig, axes = plt.subplots(2, 4, figsize=(12, 6))
        axes = axes.ravel()
        for i, plane in enumerate(planes):
            axes[i].imshow(plane, cmap='gray')
            axes[i].set_title(f'Bit {i}')
            axes[i].axis('off')
        plt.suptitle('Bit Plane Images')
        plt.tight_layout()
        plt.savefig(os.path.join(output_dir, "bit_planes.png"), dpi=100)
        plt.close()
    return result
