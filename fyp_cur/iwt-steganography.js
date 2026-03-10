// =========================================
// IWT + Rhotrix with LSB embedding in cA
// JavaScript implementation for browser
// =========================================

class IWTRhotrixSteganography {
    constructor() {
        this.k = 4; // Default LSB bits
    }

    // ---------- Integer haar functions ----------
    haar1dIntForward(arr) {
        const n = arr.length;
        const s = Array(n >> 1).fill(0);
        const d = Array(n >> 1).fill(0);
        
        for (let i = 0; i < n; i += 2) {
            const x0 = arr[i] | 0;
            const x1 = arr[i + 1] | 0;
            s[i >> 1] = ((x0 + x1) / 2) | 0;
            d[i >> 1] = x0 - x1;
        }
        return { s, d };
    }

    haar1dIntInverse(s, d) {
        const n2 = s.length;
        const out = Array(n2 * 2).fill(0);
        
        for (let i = 0; i < n2; i++) {
            // ceil(d/2) handling
            let halfUp;
            if (d[i] >= 0) {
                halfUp = ((d[i] + 1) / 2) | 0;
            } else {
                halfUp = (d[i] / 2) | 0; // integer division floors toward negative
            }
            const x0 = s[i] + halfUp;
            const x1 = s[i] - ((d[i] / 2) | 0);
            out[2 * i] = x0;
            out[2 * i + 1] = x1;
        }
        return out;
    }

    ihaar2dForward(mat) {
        const h = mat.length;
        const w = mat[0].length;
        
        // row transform
        const rowS = Array(h).fill().map(() => Array(w >> 1).fill(0));
        const rowD = Array(h).fill().map(() => Array(w >> 1).fill(0));
        
        for (let r = 0; r < h; r++) {
            const rowData = mat[r].slice(0, w - (w % 2));
            const { s, d } = this.haar1dIntForward(rowData);
            for (let i = 0; i < s.length; i++) {
                rowS[r][i] = s[i];
                rowD[r][i] = d[i];
            }
        }
        
        // column transform on row_s => cA, cV
        const cA = Array(h >> 1).fill().map(() => Array(w >> 1).fill(0));
        const cV = Array(h >> 1).fill().map(() => Array(w >> 1).fill(0));
        
        for (let c = 0; c < (w >> 1); c++) {
            const colData = Array(h - (h % 2)).fill(0).map((_, i) => rowS[i][c]);
            const { s: sCol, d: dCol } = this.haar1dIntForward(colData);
            for (let i = 0; i < sCol.length; i++) {
                cA[i][c] = sCol[i];
                cV[i][c] = dCol[i];
            }
        }
        
        // column transform on row_d => cH, cD
        const cH = Array(h >> 1).fill().map(() => Array(w >> 1).fill(0));
        const cD = Array(h >> 1).fill().map(() => Array(w >> 1).fill(0));
        
        for (let c = 0; c < (w >> 1); c++) {
            const colData = Array(h - (h % 2)).fill(0).map((_, i) => rowD[i][c]);
            const { s: sCol, d: dCol } = this.haar1dIntForward(colData);
            for (let i = 0; i < sCol.length; i++) {
                cH[i][c] = sCol[i];
                cD[i][c] = dCol[i];
            }
        }
        
        return { cA, cH, cV, cD };
    }

    ihaar2dInverse(cA, cH, cV, cD, outShape) {
        const h = outShape[0];
        const w = outShape[1];
        
        const rowS = Array(h).fill().map(() => Array(w >> 1).fill(0));
        const rowD = Array(h).fill().map(() => Array(w >> 1).fill(0));
        
        for (let c = 0; c < (w >> 1); c++) {
            const cACol = Array(cA.length).fill(0).map((_, i) => cA[i][c]);
            const cVCol = Array(cV.length).fill(0).map((_, i) => cV[i][c]);
            const colS = this.haar1dIntInverse(cACol, cVCol);
            for (let i = 0; i < colS.length && i < h; i++) {
                rowS[i][c] = colS[i];
            }
            
            const cHCol = Array(cH.length).fill(0).map((_, i) => cH[i][c]);
            const cDCol = Array(cD.length).fill(0).map((_, i) => cD[i][c]);
            const colD = this.haar1dIntInverse(cHCol, cDCol);
            for (let i = 0; i < colD.length && i < h; i++) {
                rowD[i][c] = colD[i];
            }
        }
        
        const out = Array(h).fill().map(() => Array(w).fill(0));
        for (let r = 0; r < h; r++) {
            const s = rowS[r];
            const d = rowD[r];
            const row = this.haar1dIntInverse(s, d);
            for (let i = 0; i < row.length && i < w; i++) {
                out[r][i] = row[i];
            }
        }
        
        return out;
    }

    // ---------- Rhotrix helpers ----------
    constructRhotrix2d(shape, channelIndex = 0) {
        const h = shape[0];
        const w = shape[1];
        const R = Array(h).fill().map((_, i) => 
            Array(w).fill().map((_, j) => (i + j + channelIndex) % 256)
        );
        return R;
    }

    rhotrixAddModK(values, R, k) {
        const mod = 1 << k;
        return values.map((row, i) => 
            row.map((val, j) => ((val + (R[i][j] % mod)) % mod) & 0xFF)
        );
    }

    rhotrixSubModK(values, R, k) {
        const mod = 1 << k;
        return values.map((row, i) => 
            row.map((val, j) => ((val - (R[i][j] % mod) + mod) % mod) & 0xFF)
        );
    }

    // ---------- Image processing helpers ----------
    loadPrepareCover(imgData) {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        canvas.width = imgData.width;
        canvas.height = imgData.height;
        ctx.drawImage(imgData, 0, 0);
        
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imageData.data;
        
        // Ensure even dimensions
        const h = canvas.height - (canvas.height % 2);
        const w = canvas.width - (canvas.width % 2);
        
        // Detect if image is grayscale
        const isGrayscale = this.detectGrayscale(data, canvas.width, canvas.height);
        
        if (isGrayscale) {
            // Convert grayscale to BGR (3 identical channels)
            const bgr = Array(h).fill().map(() => Array(w).fill().map(() => [0, 0, 0]));
            
            for (let y = 0; y < h; y++) {
                for (let x = 0; x < w; x++) {
                    const idx = (y * canvas.width + x) * 4;
                    const gray = Math.round(0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]);
                    bgr[y][x] = [gray, gray, gray]; // Same value for B, G, R
                }
            }
            
            return { bgr, isGrayscale: true };
        } else {
            // Convert to BGR format for color images
            const bgr = Array(h).fill().map(() => Array(w).fill().map(() => [0, 0, 0]));
            
            for (let y = 0; y < h; y++) {
                for (let x = 0; x < w; x++) {
                    const idx = (y * canvas.width + x) * 4;
                    bgr[y][x] = [data[idx + 2], data[idx + 1], data[idx]]; // BGR
                }
            }
            
            return { bgr, isGrayscale: false };
        }
    }

    detectGrayscale(data, width, height) {
        // Sample some pixels to detect if image is grayscale
        const sampleSize = Math.min(100, width * height);
        let grayscaleCount = 0;
        
        for (let i = 0; i < sampleSize; i++) {
            const pixelIndex = Math.floor(Math.random() * (width * height));
            const idx = pixelIndex * 4;
            
            const r = data[idx];
            const g = data[idx + 1];
            const b = data[idx + 2];
            
            // Check if R, G, B values are approximately equal (within 10% tolerance)
            const avg = (r + g + b) / 3;
            const tolerance = avg * 0.1;
            
            if (Math.abs(r - avg) < tolerance && 
                Math.abs(g - avg) < tolerance && 
                Math.abs(b - avg) < tolerance) {
                grayscaleCount++;
            }
        }
        
        // If more than 80% of sampled pixels are grayscale, consider it grayscale
        return (grayscaleCount / sampleSize) > 0.8;
    }

    // ---------- Main steganography functions ----------
    iwtRhotrixLsbEmbed(coverData, secretData, k = 4) {
        this.k = k;
        const coverBgr = coverData.bgr;
        const secretBgr = secretData.bgr;
        const h = coverBgr.length;
        const w = coverBgr[0].length;
        
        // Resize secret to match cover dimensions
        const secretResized = this.resizeImage(secretBgr, w, h);
        
        const stegoChannels = [];
        const meta = [];
        
        for (let ch = 0; ch < 3; ch++) {
            const coverCh = coverBgr.map(row => row.map(pixel => pixel[ch]));
            const secretCh = secretResized.map(row => row.map(pixel => pixel[ch]));
            
            // Forward integer IWT
            const { cA: cAC, cH: cHC, cV: cVC, cD: cDC } = this.ihaar2dForward(coverCh);
            const { cA: sAS, cH: sHS, cV: sVS, cD: sDS } = this.ihaar2dForward(secretCh);
            
            // Normalize secret approx to k-bit range [0, 2^k - 1]
            const sASFlat = sAS.flat();
            const minS = Math.min(...sASFlat);
            const maxS = Math.max(...sASFlat);
            const mod = 1 << k;
            
            let sAK;
            if (Math.abs(maxS - minS) < 1e-6) {
                sAK = sAS.map(row => row.map(() => 0));
            } else {
                sAK = sAS.map(row => 
                    row.map(val => Math.round((val - minS) / (maxS - minS) * (mod - 1)) & (mod - 1))
                );
            }
            
            // Apply Rhotrix in k-bit domain
            const RFull = this.constructRhotrix2d(sAK.map(row => row.length), ch);
            const sARhotrixK = this.rhotrixAddModK(sAK, RFull, k);
            
            // Prepare cover cA in 0..255 domain for bit replacement
            const cACU8 = cAC.map(row => row.map(val => val % 256));
            
            // Replace k LSBs of cA_c_u8 with sA_rhotrix_k
            const maskClear = (~((1 << k) - 1)) & 0xFF;
            const cAEmbeddedU8 = cACU8.map((row, i) => 
                row.map((val, j) => (val & maskClear) | (sARhotrixK[i][j] & ((1 << k) - 1)))
            );
            
            // Convert back to int32 for inverse transform
            const cAEmbedded = cAEmbeddedU8.map(row => row.map(val => val));
            
            // Reconstruct stego channel using inverse integer IWT
            const stegoChInt = this.ihaar2dInverse(cAEmbedded, cHC, cVC, cDC, [h, w]);
            const stegoCh = stegoChInt.map(row => 
                row.map(val => Math.max(0, Math.min(255, val)))
            );
            
            stegoChannels.push(stegoCh);
            meta.push({ R: RFull, minS, maxS });
        }
        
        const stego = Array(h).fill().map((_, i) => 
            Array(w).fill().map((_, j) => [
                stegoChannels[0][i][j],
                stegoChannels[1][i][j],
                stegoChannels[2][i][j]
            ])
        );
        
        return { stego, meta };
    }

    iwtRhotrixLsbExtract(stegoData, coverData, meta, k = 4) {
        this.k = k;
        const stegoBgr = stegoData.bgr;
        const coverBgr = coverData.bgr;
        const h = stegoBgr.length;
        const w = stegoBgr[0].length;
        
        const coverResized = this.resizeImage(coverBgr, w, h);
        const recoveredChannels = [];
        
        for (let ch = 0; ch < 3; ch++) {
            const stegoCh = stegoBgr.map(row => row.map(pixel => pixel[ch]));
            const coverCh = coverResized.map(row => row.map(pixel => pixel[ch]));
            
            const { cA: cASg, cH: cHSg, cV: cVSg, cD: cDSg } = this.ihaar2dForward(stegoCh);
            const { cA: cACv, cH: cHCv, cV: cVCv, cD: cDCv } = this.ihaar2dForward(coverCh);
            
            // Get uint8 form and extract k LSBs
            const cASgU8 = cASg.map(row => row.map(val => val % 256));
            const sARhotrixK = cASgU8.map(row => 
                row.map(val => val & ((1 << k) - 1))
            );
            
            const { R: RFull, minS, maxS } = meta[ch];
            
            // Reverse Rhotrix in k-bit domain
            const sAK = this.rhotrixSubModK(sARhotrixK, RFull, k);
            
            // Map back to original cA_s scale
            let sARecovered;
            if (Math.abs(maxS - minS) < 1e-6) {
                sARecovered = sAK.map(row => row.map(val => val));
            } else {
                sARecovered = sAK.map(row => 
                    row.map(val => Math.round((val / ((1 << k) - 1)) * (maxS - minS) + minS))
                );
            }
            
            // Reconstruct secret channel from approx only (zero details)
            const zeros = sARecovered.map(row => row.map(() => 0));
            const secretChInt = this.ihaar2dInverse(sARecovered, zeros, zeros, zeros, [h, w]);
            const secretCh = secretChInt.map(row => 
                row.map(val => Math.max(0, Math.min(255, val)))
            );
            
            recoveredChannels.push(secretCh);
        }
        
        const recovered = Array(h).fill().map((_, i) => 
            Array(w).fill().map((_, j) => [
                recoveredChannels[0][i][j],
                recoveredChannels[1][i][j],
                recoveredChannels[2][i][j]
            ])
        );
        
        return recovered;
    }

    // Helper function to resize image data
    resizeImage(imageData, newWidth, newHeight) {
        const h = imageData.length;
        const w = imageData[0].length;
        
        if (h === newHeight && w === newWidth) {
            return imageData;
        }
        
        const resized = Array(newHeight).fill().map(() => 
            Array(newWidth).fill().map(() => [0, 0, 0])
        );
        
        for (let y = 0; y < newHeight; y++) {
            for (let x = 0; x < newWidth; x++) {
                const srcY = Math.floor((y * h) / newHeight);
                const srcX = Math.floor((x * w) / newWidth);
                resized[y][x] = [...imageData[srcY][srcX]];
            }
        }
        
        return resized;
    }

    // Convert BGR array to canvas
    bgrToCanvas(bgrData, isGrayscale = false) {
        const h = bgrData.length;
        const w = bgrData[0].length;
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        canvas.width = w;
        canvas.height = h;
        
        const imageData = ctx.createImageData(w, h);
        const data = imageData.data;
        
        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                const idx = (y * w + x) * 4;
                const pixel = bgrData[y][x];
                
                if (isGrayscale) {
                    // For grayscale, use the first channel (all channels should be identical)
                    const gray = pixel[0];
                    data[idx] = gray;     // R
                    data[idx + 1] = gray; // G
                    data[idx + 2] = gray; // B
                } else {
                    // For color images, convert BGR to RGB
                    data[idx] = pixel[2];     // R
                    data[idx + 1] = pixel[1]; // G
                    data[idx + 2] = pixel[0]; // B
                }
                data[idx + 3] = 255;      // A
            }
        }
        
        ctx.putImageData(imageData, 0, 0);
        return canvas;
    }

    // Calculate PSNR
    calculatePSNR(img1, img2) {
        const h = img1.length;
        const w = img1[0].length;
        let mse = 0;
        let count = 0;
        
        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                for (let ch = 0; ch < 3; ch++) {
                    const diff = img1[y][x][ch] - img2[y][x][ch];
                    mse += diff * diff;
                    count++;
                }
            }
        }
        
        mse /= count;
        if (mse === 0) return Infinity;
        
        return 20 * Math.log10(255 / Math.sqrt(mse));
    }
}
