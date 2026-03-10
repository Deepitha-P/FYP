"""
Difference Image Attack - Detects stego by comparing with predicted cover (e.g. filtered).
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
    If original not provided: use median filter as cover estimate; large residual suggests stego.
    """
    gray = _get_gray(stego_image).astype(np.float64)
    if original_image is not None:
        cover = _get_gray(original_image).astype(np.float64)
        if cover.shape != gray.shape:
            cover = cv2.resize(cover, (gray.shape[1], gray.shape[0]))
    else:
        cover = cv2.medianBlur(stego_image, 3)
        if len(cover.shape) == 3:
            cover = cv2.cvtColor(cover, cv2.COLOR_BGR2GRAY)
        cover = cover.astype(np.float64)
    diff = np.abs(gray - cover)
    metric_value = float(np.mean(diff))
    # High mean difference when cover is estimated by filter can indicate hidden data
    stego_detected = metric_value > 1.5
    result = {
        "attack_name": "Difference Image Attack",
        "stego_detected": bool(stego_detected),
        "metric_value": metric_value,
        "max_diff": float(np.max(diff)),
    }
    if output_dir:
        os.makedirs(output_dir, exist_ok=True)
        with open(os.path.join(output_dir, "difference_image_attack.json"), "w") as f:
            import json
            json.dump(result, f, indent=2)
    return result
