"""
RS Steganalysis - Detects LSB steganography by analyzing regular/singular groups.
"""
import os
import numpy as np
import cv2


def _get_gray(img):
    if len(img.shape) == 3:
        return cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    return img.copy()


def _flip_lsb(pixels, mask):
    return np.bitwise_xor(pixels, mask)


def _rs_measure(gray, mask):
    h, w = gray.shape
    pixels = gray.ravel()
    n = len(pixels)
    r_mask = np.zeros(n, dtype=np.uint8)
    for i in range(n - 1):
        if (i % w) < w - 1:
            r_mask[i] = 1
    r_mask = r_mask.astype(bool)
    p1, p2 = pixels[:-1][r_mask], pixels[1:][r_mask]
    g = np.abs(p2.astype(int) - p1.astype(int))
    f_p1 = _flip_lsb(p1, mask)
    f_p2 = _flip_lsb(p2, mask)
    g_f = np.abs(f_p2.astype(int) - f_p1.astype(int))
    r = np.sum(g_f > g)
    s = np.sum(g_f < g)
    return r, s


def run(stego_image, output_dir=None):
    """
    Run RS Steganalysis on stego image.
    Returns dict with attack_name, stego_detected, metric_value.
    """
    gray = _get_gray(stego_image).astype(np.uint8)
    mask = 1  # LSB flip
    r_neg, s_neg = _rs_measure(gray, mask)
    r_pos, s_pos = _rs_measure(gray, 255 - mask)
    # For cover: R_m ≈ S_m, R_{-m} ≈ S_{-m}. For stego: asymmetry.
    diff_neg = abs(r_neg - s_neg)
    diff_pos = abs(r_pos - s_pos)
    metric_value = (diff_neg + diff_pos) / (r_neg + s_neg + r_pos + s_pos + 1e-10)
    # Threshold: higher asymmetry suggests stego
    threshold = 0.02
    stego_detected = metric_value > threshold
    result = {
        "attack_name": "RS Steganalysis",
        "stego_detected": bool(stego_detected),
        "metric_value": float(metric_value),
        "r_neg": int(r_neg),
        "s_neg": int(s_neg),
        "r_pos": int(r_pos),
        "s_pos": int(s_pos),
    }
    if output_dir:
        os.makedirs(output_dir, exist_ok=True)
        with open(os.path.join(output_dir, "rs_steganalysis.json"), "w") as f:
            import json
            json.dump(result, f, indent=2)
    return result
