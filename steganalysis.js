// ===== Helper: Load Image into Canvas =====
function loadImageToCanvas(file) {
    return new Promise(resolve => {
        const img = new Image();
        img.onload = () => {
            let c = document.createElement('canvas');
            let ctx = c.getContext('2d');
            c.width = img.width;
            c.height = img.height;
            ctx.drawImage(img, 0, 0);
            resolve({canvas: c, ctx: ctx});
        };
        img.src = URL.createObjectURL(file);
    });
}

// ===== Histogram =====
function computeHistogram(ctx, w, h) {
    let hist = new Array(256).fill(0);
    let data = ctx.getImageData(0, 0, w, h).data;
    for (let i = 0; i < data.length; i += 4) hist[data[i]]++;
    return hist;
}

// ===== Entropy =====
function computeEntropy(hist, totalPixels) {
    let entropy = 0;
    hist.forEach(v => {
        if (v > 0) {
            let p = v / totalPixels;
            entropy -= p * Math.log2(p);
        }
    });
    return entropy;
}

// ===== Chi-Square =====
function chiSquare(hist) {
    let expected = hist.reduce((a, b) => a + b) / 256;
    let chi = 0;
    hist.forEach(v => {
        chi += ((v - expected) ** 2) / expected;
    });
    return chi.toFixed(2);
}

// ===== Pixel Correlation =====
function pixelCorrelation(ctx, w, h) {
    let img = ctx.getImageData(0, 0, w, h).data;
    let count = 0;
    let sumXY = 0, sumX = 0, sumY = 0, sumX2 = 0, sumY2 = 0;

    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w - 1; x++) {
            let i = (y * w + x) * 4;
            let x1 = img[i];
            let x2 = img[i + 4];

            sumX += x1; sumY += x2;
            sumXY += x1 * x2;
            sumX2 += x1 * x1;
            sumY2 += x2 * x2;
            count++;
        }
    }

    let corr = (count * sumXY - sumX * sumY) /
               Math.sqrt((count * sumX2 - sumX**2) * (count * sumY2 - sumY**2));

    return corr.toFixed(4);
}

// ===== DWT Approximation (Simple Haar) =====
function dwtCoefficientEnergy(ctx, w, h) {
    let img = ctx.getImageData(0, 0, w, h).data;
    let energy = 0;
    for (let i = 0; i < img.length; i += 8) {
        let a = img[i], b = img[i + 4];
        let coeff = (a + b) / 2;
        energy += coeff * coeff;
    }
    return energy;
}

// ========= MAIN ANALYSIS BUTTON ==========
document.getElementById("runAnalysisBtn").onclick = async function () {
    let coverFile = document.getElementById("coverInput").files[0];
    let stegoFile = document.getElementById("stegoInput").files[0];

    // Load both images
    let cover = await loadImageToCanvas(coverFile);
    let stego = await loadImageToCanvas(stegoFile);

    // Histogram
    let histCover = computeHistogram(cover.ctx, cover.canvas.width, cover.canvas.height);
    let histStego = computeHistogram(stego.ctx, stego.canvas.width, stego.canvas.height);

    new Chart(document.getElementById("histogramChart"), {
        type: 'line',
        data: {
            labels: [...Array(256).keys()],
            datasets: [
                {label: 'Cover', data: histCover, borderColor: 'blue'},
                {label: 'Stego', data: histStego, borderColor: 'red'}
            ]
        }
    });

    // Chi-square
    document.getElementById("chiSquareResult").innerHTML =
        chiSquare(histCover) + " → Cover<br>" +
        chiSquare(histStego) + " → Stego";

    // Entropy
    let total = cover.canvas.width * cover.canvas.height;
    let entropyC = computeEntropy(histCover, total);
    let entropyS = computeEntropy(histStego, total);

    document.getElementById("entropyResult").innerHTML =
        "Cover: " + entropyC.toFixed(4) +
        "<br>Stego: " + entropyS.toFixed(4);

    // Pixel correlation
    document.getElementById("corrResult").innerHTML =
        "Cover: " + pixelCorrelation(cover.ctx, cover.canvas.width, cover.canvas.height) +
        "<br>Stego: " + pixelCorrelation(stego.ctx, stego.canvas.width, stego.canvas.height);

    // DWT
    let dwtC = dwtCoefficientEnergy(cover.ctx, cover.canvas.width, cover.canvas.height);
    let dwtS = dwtCoefficientEnergy(stego.ctx, stego.canvas.width, stego.canvas.height);

    document.getElementById("dwtResult").innerHTML =
        "Cover Energy: " + dwtC.toFixed(2) +
        "<br>Stego Energy: " + dwtS.toFixed(2);
};