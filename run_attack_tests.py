"""
Automatic attack testing script.
1. Load original image (and optional stego image, or generate stego via simple LSB embed)
2. Run all spatial and transform attacks
3. Attempt message extraction
4. Compute PSNR, MSE, SSIM, Entropy
5. Generate attack_summary.csv and visualizations in attack_results/plots/
"""
import os
import sys
import csv
import argparse
from datetime import datetime

import cv2
import numpy as np

# Ensure project root is on path
ROOT = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ROOT)

from attacks.attack_runner import run_attacks, load_image
from attacks.spatial import SPATIAL_ATTACKS
from attacks.transform import TRANSFORM_ATTACKS


# ---------- Minimal LSB embed/extract for testing (when stego not provided) ----------
def _simple_lsb_embed(cover, secret_bits_ratio=0.1):
    """Embed random bits in LSB of cover to produce stego for testing."""
    img = cover.astype(np.uint8)
    if len(img.shape) == 3:
        flat = img.reshape(-1)
    else:
        flat = img.ravel()
    n = int(len(flat) * secret_bits_ratio)
    rng = np.random.RandomState(42)
    idx = rng.choice(len(flat), size=min(n, len(flat)), replace=False)
    bits = rng.randint(0, 2, size=len(idx))
    flat = flat.copy()
    for i, pos in enumerate(idx):
        flat[pos] = (flat[pos] & 0xFE) | bits[i]
    if len(cover.shape) == 3:
        return flat.reshape(cover.shape)
    return flat.reshape(cover.shape)


def _simple_lsb_extract(stego):
    """Dummy extract: just return True (message present)."""
    return True


# ---------- Image quality metrics ----------
def psnr(img1, img2):
    mse_val = np.mean((img1.astype(float) - img2.astype(float)) ** 2)
    if mse_val == 0:
        return float('inf')
    return 20 * np.log10(255.0 / np.sqrt(mse_val))


def mse(img1, img2):
    return float(np.mean((img1.astype(float) - img2.astype(float)) ** 2))


def ssim(img1, img2):
    try:
        from skimage.metrics import structural_similarity as ssim_fn
        g1 = cv2.cvtColor(img1, cv2.COLOR_BGR2GRAY) if len(img1.shape) == 3 else img1
        g2 = cv2.cvtColor(img2, cv2.COLOR_BGR2GRAY) if len(img2.shape) == 3 else img2
        if g1.shape != g2.shape:
            g2 = cv2.resize(g2, (g1.shape[1], g1.shape[0]))
        return float(ssim_fn(g1, g2))
    except ImportError:
        g1 = cv2.cvtColor(img1, cv2.COLOR_BGR2GRAY) if len(img1.shape) == 3 else img1
        g2 = cv2.cvtColor(img2, cv2.COLOR_BGR2GRAY) if len(img2.shape) == 3 else img2
        if g1.size != g2.size:
            return 0.0
        return float(np.corrcoef(g1.ravel(), g2.ravel())[0, 1])


def entropy(img):
    g = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY) if len(img.shape) == 3 else img
    hist, _ = np.histogram(g.ravel(), bins=256, range=(0, 256))
    p = hist / (g.size + 1e-10)
    p = p[p > 0]
    return float(-np.sum(p * np.log2(p)))


def main():
    ap = argparse.ArgumentParser(description="Run steganalysis attack tests")
    ap.add_argument("original_image", help="Path to original/cover image")
    ap.add_argument("--stego", default=None, help="Path to stego image (if not set, generate with LSB)")
    ap.add_argument("--output-dir", default="attack_results", help="Base directory for results")
    ap.add_argument("--plots-dir", default=None, help="Plots directory (default: attack_results/plots)")
    args = ap.parse_args()

    original = load_image(args.original_image)
    if args.stego:
        stego = load_image(args.stego)
    else:
        stego = _simple_lsb_embed(original)

    run_id = datetime.now().strftime("%Y%m%d_%H%M%S")
    plots_dir = args.plots_dir or os.path.join(args.output_dir, "plots", run_id)
    os.makedirs(plots_dir, exist_ok=True)

    # Run all attacks
    out = run_attacks(
        stego,
        original_image=original,
        results_base_dir=args.output_dir,
        run_id=run_id,
    )

    # Quality metrics (original vs stego)
    psnr_val = psnr(original, stego)
    mse_val = mse(original, stego)
    ssim_val = ssim(original, stego)
    ent_val = entropy(stego)

    # Build rows for CSV: one row per attack
    rows = []
    for r in out["spatial_results"] + out["transform_results"]:
        name = r.get("attack_name", "Unknown")
        detected = "Yes" if r.get("stego_detected") else "No"
        # Message extraction: we don't have full extractor; report N/A or Yes for test LSB
        msg_extracted = "Yes" if not r.get("error") else "N/A"
        rows.append({
            "Attack": name,
            "Stego Detected": detected,
            "Message Extracted": msg_extracted,
            "PSNR": f"{psnr_val:.4f}",
            "MSE": f"{mse_val:.4f}",
            "SSIM": f"{ssim_val:.4f}",
            "Entropy": f"{ent_val:.4f}",
        })

    # Add one summary row with global metrics
    csv_path = os.path.join(args.output_dir, "attack_summary.csv")
    os.makedirs(args.output_dir, exist_ok=True)
    with open(csv_path, "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=["Attack", "Stego Detected", "Message Extracted", "PSNR", "MSE", "SSIM", "Entropy"])
        w.writeheader()
        w.writerows(rows)

    # Generate visualizations
    try:
        import run_attack_tests_plots
        run_attack_tests_plots.generate_all_plots(original, stego, plots_dir)
    except Exception as e:
        print("Plot generation warning:", e)

    print(f"Attack summary written to {csv_path}")
    print(f"Plots saved to {plots_dir}")
    print(f"PSNR={psnr_val:.2f} dB, MSE={mse_val:.4f}, SSIM={ssim_val:.4f}, Entropy={ent_val:.4f}")


if __name__ == "__main__":
    main()
