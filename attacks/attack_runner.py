"""
Attack runner: runs all steganalysis attacks on a stego image and stores results.
Pipeline: stego_image -> run_attacks() -> evaluate -> (send to client)
"""
import os
import json
from datetime import datetime
import cv2
import numpy as np

# Import spatial and transform attack sets
try:
    from attacks.spatial import SPATIAL_ATTACKS
    from attacks.transform import TRANSFORM_ATTACKS
except ImportError:
    from .spatial import SPATIAL_ATTACKS
    from .transform import TRANSFORM_ATTACKS


def load_image(path_or_array):
    """Load image from path (str) or return as-is if numpy array."""
    if isinstance(path_or_array, np.ndarray):
        return path_or_array.copy()
    if isinstance(path_or_array, str):
        img = cv2.imread(path_or_array)
        if img is None:
            raise FileNotFoundError(f"Cannot load image: {path_or_array}")
        return img
    raise TypeError("stego_image must be path (str) or numpy array")


def run_attacks(
    stego_image,
    original_image=None,
    results_base_dir="attack_results",
    run_id=None,
):
    """
    Run all spatial and transform steganalysis attacks on stego_image.
    Optionally pass original_image for transform attacks and difference attack.

    Creates:
      - results_base_dir/
      - results_base_dir/spatial/
      - results_base_dir/transform/
    and writes JSON + plots per attack.

    Returns:
      dict with keys: spatial_results, transform_results, summary.
    """
    stego = load_image(stego_image)
    original = load_image(original_image) if original_image is not None else None

    if run_id is None:
        run_id = datetime.now().strftime("%Y%m%d_%H%M%S")
    spatial_dir = os.path.join(results_base_dir, "spatial", run_id)
    transform_dir = os.path.join(results_base_dir, "transform", run_id)
    os.makedirs(spatial_dir, exist_ok=True)
    os.makedirs(transform_dir, exist_ok=True)

    spatial_results = []
    for name, attack_fn in SPATIAL_ATTACKS:
        try:
            # Difference_image_attack accepts optional original
            if "difference_image" in name.lower() or "Difference Image" in name:
                res = attack_fn(stego, output_dir=spatial_dir, original_image=original)
            else:
                res = attack_fn(stego, output_dir=spatial_dir)
            spatial_results.append(res)
        except Exception as e:
            spatial_results.append({
                "attack_name": name,
                "stego_detected": False,
                "metric_value": None,
                "error": str(e),
            })

    transform_results = []
    for name, attack_fn in TRANSFORM_ATTACKS:
        try:
            res = attack_fn(stego, output_dir=transform_dir, original_image=original)
            transform_results.append(res)
        except Exception as e:
            transform_results.append({
                "attack_name": name,
                "stego_detected": False,
                "metric_value": None,
                "error": str(e),
            })

    all_results = spatial_results + transform_results
    summary = {
        "run_id": run_id,
        "timestamp": datetime.now().isoformat(),
        "stego_detected_count": sum(1 for r in all_results if r.get("stego_detected")),
        "total_attacks": len(all_results),
        "spatial_dir": spatial_dir,
        "transform_dir": transform_dir,
    }

    # Store aggregated results
    out_path = os.path.join(results_base_dir, f"attack_results_{run_id}.json")
    os.makedirs(results_base_dir, exist_ok=True)
    with open(out_path, "w") as f:
        json.dump({
            "spatial_results": spatial_results,
            "transform_results": transform_results,
            "summary": summary,
        }, f, indent=2)

    return {
        "spatial_results": spatial_results,
        "transform_results": transform_results,
        "summary": summary,
    }


if __name__ == "__main__":
    import sys
    if len(sys.argv) < 2:
        print("Usage: python -m attacks.attack_runner <stego_image_path> [original_image_path]")
        sys.exit(1)
    stego_path = sys.argv[1]
    original_path = sys.argv[2] if len(sys.argv) > 2 else None
    out = run_attacks(stego_path, original_image=original_path)
    print("Summary:", out["summary"])
    print("Spatial:", [r.get("attack_name") for r in out["spatial_results"]])
    print("Transform:", [r.get("attack_name") for r in out["transform_results"]])
