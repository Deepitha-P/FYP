"""
Generate visualization graphs for steganalysis: histograms, entropy, correlation,
noise, bit planes, DCT heatmap, wavelet coefficients.
"""
import os
import numpy as np
import cv2
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from scipy import fft
try:
    import pywt
except ImportError:
    pywt = None


def _gray(img):
    if len(img.shape) == 3:
        return cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    return img


def _entropy(img):
    g = _gray(img).astype(np.uint8)
    hist, _ = np.histogram(g.ravel(), bins=256, range=(0, 256))
    p = hist / (g.size + 1e-10)
    p = p[p > 0]
    return -np.sum(p * np.log2(p))


def _pixel_correlation(gray):
    p1 = gray[:, :-1].ravel()
    p2 = gray[:, 1:].ravel()
    return np.corrcoef(p1, p2)[0, 1] if np.std(p1) > 0 else 0


def _noise_estimate(img):
    g = _gray(img).astype(np.float64)
    smooth = cv2.GaussianBlur(g, (5, 5), 1)
    return np.abs(g - smooth)


def _block_dct(img, bs=8):
    h, w = img.shape
    out = np.zeros_like(img, dtype=np.float64)
    for i in range(0, h, bs):
        for j in range(0, w, bs):
            b = img[i:i+bs, j:j+bs]
            if b.shape == (bs, bs):
                out[i:i+bs, j:j+bs] = fft.dctn(b.astype(np.float64), type=2, norm='ortho')
    return out


def generate_all_plots(original, stego, plots_dir):
    os.makedirs(plots_dir, exist_ok=True)
    orig_g = _gray(original)
    stego_g = _gray(stego)

    # 1. Original vs Stego histogram
    fig, axes = plt.subplots(1, 2, figsize=(10, 4))
    h_o, _ = np.histogram(orig_g.ravel(), bins=256, range=(0, 256))
    h_s, _ = np.histogram(stego_g.ravel(), bins=256, range=(0, 256))
    axes[0].bar(range(256), h_o, color='steelblue', alpha=0.7)
    axes[0].set_title('Original Histogram')
    axes[0].set_xlabel('Pixel value')
    axes[1].bar(range(256), h_s, color='coral', alpha=0.7)
    axes[1].set_title('Stego Histogram')
    axes[1].set_xlabel('Pixel value')
    plt.tight_layout()
    plt.savefig(os.path.join(plots_dir, "original_vs_stego_histogram.png"), dpi=100)
    plt.close()

    # 2. Entropy comparison
    e_orig = _entropy(original)
    e_stego = _entropy(stego)
    fig, ax = plt.subplots(figsize=(5, 4))
    ax.bar(['Original', 'Stego'], [e_orig, e_stego], color=['steelblue', 'coral'])
    ax.axhline(y=8, color='gray', linestyle='--')
    ax.set_ylabel('Entropy (bits)')
    ax.set_title('Entropy Comparison')
    plt.tight_layout()
    plt.savefig(os.path.join(plots_dir, "entropy_comparison.png"), dpi=100)
    plt.close()

    # 3. Pixel correlation comparison
    c_orig = _pixel_correlation(orig_g)
    c_stego = _pixel_correlation(stego_g)
    fig, ax = plt.subplots(figsize=(5, 4))
    ax.bar(['Original', 'Stego'], [c_orig, c_stego], color=['steelblue', 'coral'])
    ax.set_ylabel('Correlation')
    ax.set_title('Pixel Correlation Comparison')
    plt.tight_layout()
    plt.savefig(os.path.join(plots_dir, "pixel_correlation_comparison.png"), dpi=100)
    plt.close()

    # 4. Noise distribution
    noise_s = _noise_estimate(stego)
    fig, ax = plt.subplots(figsize=(6, 4))
    ax.hist(noise_s.ravel(), bins=50, range=(0, 20), color='coral', alpha=0.8)
    ax.set_xlabel('Noise magnitude')
    ax.set_ylabel('Frequency')
    ax.set_title('Noise Distribution (Stego)')
    plt.tight_layout()
    plt.savefig(os.path.join(plots_dir, "noise_distribution.png"), dpi=100)
    plt.close()

    # 5. Bit plane images (stego LSB and a few more)
    fig, axes = plt.subplots(2, 4, figsize=(12, 6))
    axes = axes.ravel()
    for b in range(8):
        plane = ((stego_g.astype(np.uint8) >> b) & 1) * 255
        axes[b].imshow(plane, cmap='gray')
        axes[b].set_title(f'Bit plane {b}')
        axes[b].axis('off')
    plt.suptitle('Bit Plane Images (Stego)')
    plt.tight_layout()
    plt.savefig(os.path.join(plots_dir, "bit_plane_images.png"), dpi=100)
    plt.close()

    # 6. DCT coefficient heatmap (stego)
    dct_s = _block_dct(stego_g.astype(np.float64))
    fig, ax = plt.subplots(figsize=(6, 5))
    ax.imshow(np.log1p(np.abs(dct_s)), cmap='hot')
    ax.set_title('DCT Coefficient Heatmap (Stego)')
    ax.axis('off')
    plt.tight_layout()
    plt.savefig(os.path.join(plots_dir, "dct_coefficient_heatmap.png"), dpi=100)
    plt.close()

    # 7. Wavelet coefficient visualization
    if pywt is not None:
        cA, (cH, cV, cD) = pywt.dwt2(stego_g.astype(np.float64), 'haar')
        fig, axes = plt.subplots(2, 2, figsize=(8, 8))
        axes[0, 0].imshow(cA, cmap='gray')
        axes[0, 0].set_title('Approx (cA)')
        axes[0, 0].axis('off')
        axes[0, 1].imshow(cH, cmap='gray')
        axes[0, 1].set_title('Horizontal (cH)')
        axes[0, 1].axis('off')
        axes[1, 0].imshow(cV, cmap='gray')
        axes[1, 0].set_title('Vertical (cV)')
        axes[1, 0].axis('off')
        axes[1, 1].imshow(cD, cmap='gray')
        axes[1, 1].set_title('Diagonal (cD)')
        axes[1, 1].axis('off')
        plt.suptitle('Wavelet Coefficient Visualization (Stego)')
        plt.tight_layout()
        plt.savefig(os.path.join(plots_dir, "wavelet_coefficient_visualization.png"), dpi=100)
        plt.close()
