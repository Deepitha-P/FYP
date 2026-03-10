"""
Visual Steganalysis - Enhances and reveals LSB plane or residual for human/inspection.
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
    Extract and amplify LSB plane for visual inspection; structure suggests stego.
    """
    gray = _get_gray(stego_image).astype(np.uint8)
    lsb = ((gray & 1) * 255).astype(np.uint8)
    # Amplify for visibility
    visual = cv2.resize(lsb, (gray.shape[1] * 2, gray.shape[0] * 2), interpolation=cv2.INTER_NEAREST)
    # Metric: variance of LSB image (structured content => higher variance in blocks)
    metric_value = float(np.var(lsb))
    # Random LSB has variance ~ 0.25*255^2; natural LSB often different
    stego_detected = metric_value > 4000  # empirical
    result = {
        "attack_name": "Visual Steganalysis",
        "stego_detected": bool(stego_detected),
        "metric_value": metric_value,
    }
    if output_dir:
        os.makedirs(output_dir, exist_ok=True)
        cv2.imwrite(os.path.join(output_dir, "visual_lsb_plane.png"), visual)
        with open(os.path.join(output_dir, "visual_steganalysis.json"), "w") as f:
            import json
            json.dump(result, f, indent=2)
    return result
