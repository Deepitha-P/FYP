"""
JPEG Block Artifact Analysis - 8x8 block boundary artifacts.
"""
import os
import numpy as np
import cv2


def _get_gray(img):
    if len(img.shape) == 3:
        return cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    return img.copy()


def run(stego_image, output_dir=None, original_image=None):
    """
    Detect block boundary discontinuities (e.g. from JPEG or block-based stego).
    """
    gray = _get_gray(stego_image).astype(np.float64)
    block_size = 8
    h, w = gray.shape
    # Vertical boundaries at j = 8, 16, ...
    v_edges = []
    for j in range(block_size, w - 1):
        diff = np.abs(gray[:, j] - gray[:, j - 1])
        v_edges.append(np.mean(diff))
    # Horizontal boundaries
    h_edges = []
    for i in range(block_size, h - 1):
        diff = np.abs(gray[i, :] - gray[i - 1, :])
        h_edges.append(np.mean(diff))
    # Compare boundary strength vs non-boundary
    boundary_strength = np.mean(v_edges + h_edges) if (v_edges and h_edges) else 0
    # Non-boundary sample
    non_bound = []
    for j in range(1, w):
        if j % block_size == 0:
            continue
        non_bound.append(np.mean(np.abs(gray[:, j] - gray[:, j-1])))
    non_bound_strength = np.mean(non_bound) if non_bound else 0
    metric_value = float(boundary_strength - non_bound_strength)
    stego_detected = abs(metric_value) > 0.3
    result = {
        "attack_name": "JPEG Block Artifact Analysis",
        "stego_detected": bool(stego_detected),
        "metric_value": metric_value,
        "boundary_strength": float(boundary_strength),
    }
    if output_dir:
        os.makedirs(output_dir, exist_ok=True)
        with open(os.path.join(output_dir, "jpeg_block_artifact_analysis.json"), "w") as f:
            import json
            json.dump(result, f, indent=2)
    return result
