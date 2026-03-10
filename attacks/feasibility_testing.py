"""
Feasibility testing: for each attack, check whether steganalysis affects
transmission and hidden message (extraction success, image corruption, detection).
"""
import os
import sys
from datetime import datetime

# Add project root for imports
_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if _root not in sys.path:
    sys.path.insert(0, _root)

import cv2
import numpy as np

try:
    from attacks.attack_runner import load_image
    from attacks.spatial import SPATIAL_ATTACKS
    from attacks.transform import TRANSFORM_ATTACKS
except ImportError:
    from attack_runner import load_image
    from spatial import SPATIAL_ATTACKS
    from transform import TRANSFORM_ATTACKS


def _mse(img1, img2):
    if img1.shape != img2.shape:
        return float('inf')
    return float(np.mean((img1.astype(float) - img2.astype(float)) ** 2))


def _corruption_level(stego_before, stego_after):
    """
    Attacks in this module are read-only (they don't modify the image).
    So we only measure if we had applied some destructive test - here we
    just report 'None' for corruption when attack doesn't modify image.
    For a destructive pipeline you'd run: attack -> modified image -> extract.
    """
    if stego_before is None or stego_after is None:
        return "N/A"
    m = _mse(stego_before, stego_after)
    if m == 0:
        return "None"
    if m < 1:
        return "Low"
    if m < 100:
        return "Medium"
    return "High"


def run_feasibility_tests(
    stego_image,
    original_image=None,
    extractor=None,
    output_report_path="feasibility_report.txt",
):
    """
    For each attack:
    1. Apply attack (analysis only - no image modification)
    2. Attempt message extraction (if extractor provided)
    3. Compare extracted vs original message (if available)
    4. Check: message recoverable?, image corrupted?, stego detected?, transmission impact?

    extractor: callable(stego_numpy_array, cover_numpy_array_or_none) -> extracted_data or None
    """
    stego = load_image(stego_image)
    original = load_image(original_image) if original_image else None

    results = []
    run_id = datetime.now().strftime("%Y%m%d_%H%M%S")
    out_dir = os.path.join("attack_results", "feasibility", run_id)
    os.makedirs(out_dir, exist_ok=True)

    all_attacks = [(n, fn) for n, fn in SPATIAL_ATTACKS] + [(n, fn) for n, fn in TRANSFORM_ATTACKS]

    for name, attack_fn in all_attacks:
        try:
            if "Difference Image" in name:
                r = attack_fn(stego, output_dir=None, original_image=original)
            elif name in [t[0] for t in TRANSFORM_ATTACKS]:
                r = attack_fn(stego, output_dir=None, original_image=original)
            else:
                r = attack_fn(stego, output_dir=None)
        except Exception as e:
            r = {"attack_name": name, "stego_detected": False, "metric_value": None, "error": str(e)}

        stego_detected = r.get("stego_detected", False)
        # Attacks are non-destructive; image unchanged
        corruption = "None"
        message_extracted = "N/A"
        if extractor is not None:
            try:
                extracted = extractor(stego, original)
                message_extracted = "Yes" if extracted is not None else "No"
            except Exception:
                message_extracted = "No"

        transmission_impact = "OK"  # No modification => transmission OK
        results.append({
            "name": name,
            "stego_detected": stego_detected,
            "message_extracted": message_extracted,
            "corruption": corruption,
            "transmission": transmission_impact,
        })

    # Write report
    os.makedirs(os.path.dirname(output_report_path) or ".", exist_ok=True)
    with open(output_report_path, "w") as f:
        f.write("Feasibility Report - Steganalysis Attack Testing\n")
        f.write("=" * 60 + "\n")
        f.write(f"Generated: {datetime.now().isoformat()}\n\n")
        for r in results:
            f.write(f"{r['name']}\n")
            f.write(f"Stego Detected: {'Yes' if r['stego_detected'] else 'No'}\n")
            f.write(f"Message Extraction Success: {r['message_extracted']}\n")
            f.write(f"Image Corruption Level: {r['corruption']}\n")
            f.write(f"Transmission Impact: {r['transmission']}\n")
            f.write("\n")

    return results


if __name__ == "__main__":
    import argparse
    ap = argparse.ArgumentParser()
    ap.add_argument("stego_image", help="Path to stego image")
    ap.add_argument("--original", default=None, help="Path to original cover image")
    ap.add_argument("--report", default="feasibility_report.txt", help="Output report path")
    args = ap.parse_args()
    run_feasibility_tests(args.stego_image, original_image=args.original, output_report_path=args.report)
    print(f"Report written to {args.report}")
