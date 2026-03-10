// Main application logic
class SteganographyApp {
    constructor() {
        this.steganography = new IWTRhotrixSteganography();
        this.coverImage = null;
        this.secretImage = null;
        this.stegoImage = null;
        this.recoveredImage = null;
        this.meta = null;
        this.stegoCanvasFull = null;
        this.recoveredCanvasFull = null;
        this.currentMode = 'encode'; // 'encode' or 'decode'
        
        this.initializeEventListeners();
        this.updateSliderDisplay();
        this.initializeMode();
    }

    initializeEventListeners() {
        // Mode selection handlers
        document.getElementById('encodeModeBtn').addEventListener('click', () => this.setMode('encode'));
        document.getElementById('decodeModeBtn').addEventListener('click', () => this.setMode('decode'));

        // Control handlers
        document.getElementById('kBits').addEventListener('input', (e) => {
            this.updateSliderDisplay();
        });

        document.getElementById('processBtn').addEventListener('click', () => this.process());
        document.getElementById('clearBtn').addEventListener('click', () => this.clearAll());

        // Metadata handlers
        document.getElementById('downloadMetaBtn').addEventListener('click', () => this.downloadMetadata());
        document.getElementById('uploadMetaBtn').addEventListener('click', () => document.getElementById('metaInput').click());
        document.getElementById('clearMetaBtn').addEventListener('click', () => this.clearMetadata());
        document.getElementById('metaInput').addEventListener('change', (e) => this.uploadMetadata(e));

        // Download handlers
        document.getElementById('downloadStego').addEventListener('click', () => this.downloadImage('stego'));
        document.getElementById('downloadRecovered').addEventListener('click', () => this.downloadImage('recovered'));

        // Client-server transfer handlers
        document.getElementById('sendToServerBtn').addEventListener('click', () => this.sendToServer());
        document.getElementById('receiveFromServerBtn').addEventListener('click', () => {
            const code = (document.getElementById('receiveCodeInput').value || '').trim();
            this.receiveFromServer(code);
        });
        document.getElementById('copyShareLinkBtn').addEventListener('click', () => this.copyShareLink());
    }

    initializeMode() {
        this.setMode('encode');
    }

    setMode(mode) {
        this.currentMode = mode;
        
        // Update mode buttons
        document.getElementById('encodeModeBtn').classList.toggle('active', mode === 'encode');
        document.getElementById('decodeModeBtn').classList.toggle('active', mode === 'decode');
        
        // Show/hide metadata section based on mode
        const metadataSection = document.getElementById('metadataSection');
        metadataSection.style.display = mode === 'decode' ? 'block' : 'none';
        
        // Update upload interface
        this.updateUploadInterface();
        
        // Reset images and hide results
        this.coverImage = null;
        this.secretImage = null;
        this.stegoImage = null;
        this.recoveredImage = null;
        this.meta = null;
        this.stegoCanvasFull = null;
        this.recoveredCanvasFull = null;
        
        document.getElementById('resultsSection').style.display = 'none';
        document.getElementById('shareResult').style.display = 'none';
        document.getElementById('shareCode').textContent = '-';
        document.getElementById('shareLink').value = '';
        document.getElementById('receiveStatus').textContent = '';
        document.getElementById('receiveStatus').className = 'receive-status';
        this.updateButtonStates();
        this.updateMetadataStatus();
    }

    updateUploadInterface() {
        const uploadGrid = document.getElementById('uploadGrid');
        
        if (this.currentMode === 'encode') {
            uploadGrid.innerHTML = `
                <div class="upload-area" id="coverUpload">
                    <div class="upload-content">
                        <i class="fas fa-image"></i>
                        <h3>Cover Image</h3>
                        <p>Upload the image that will hide the secret</p>
                        <input type="file" id="coverInput" accept="image/*" hidden>
                        <button class="upload-btn" id="coverBtn">
                            Choose File
                        </button>
                    </div>
                    <div class="image-preview" id="coverPreview"></div>
                </div>

                <div class="upload-area" id="secretUpload">
                    <div class="upload-content">
                        <i class="fas fa-lock"></i>
                        <h3>Secret Image</h3>
                        <p>Upload the image to be hidden</p>
                        <input type="file" id="secretInput" accept="image/*" hidden>
                        <button class="upload-btn" id="secretBtn">
                            Choose File
                        </button>
                    </div>
                    <div class="image-preview" id="secretPreview"></div>
                </div>
            `;
        } else {
            uploadGrid.innerHTML = `
                <div class="upload-area" id="stegoUpload">
                    <div class="upload-content">
                        <i class="fas fa-shield-alt"></i>
                        <h3>Stego Image</h3>
                        <p>Upload the stego image containing hidden data</p>
                        <input type="file" id="stegoInput" accept="image/*" hidden>
                        <button class="upload-btn" id="stegoBtn">
                            Choose File
                        </button>
                    </div>
                    <div class="image-preview" id="stegoPreview"></div>
                </div>

                <div class="upload-area" id="coverUpload">
                    <div class="upload-content">
                        <i class="fas fa-image"></i>
                        <h3>Original Cover Image (Optional)</h3>
                        <p>Optional. This implementation can extract from the stego image alone.</p>
                        <input type="file" id="coverInput" accept="image/*" hidden>
                        <button class="upload-btn" id="coverBtn">
                            Choose File
                        </button>
                    </div>
                    <div class="image-preview" id="coverPreview"></div>
                </div>
            `;
        }
        
        // Re-attach event listeners
        this.attachUploadListeners();
    }

    attachUploadListeners() {
        if (this.currentMode === 'encode') {
            // Encode mode: cover and secret
            const coverInput = document.getElementById('coverInput');
            const secretInput = document.getElementById('secretInput');
            const coverBtn = document.getElementById('coverBtn');
            const secretBtn = document.getElementById('secretBtn');
            const coverUpload = document.getElementById('coverUpload');
            const secretUpload = document.getElementById('secretUpload');

            coverBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                coverInput.click();
            });

            secretBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                secretInput.click();
            });

            coverInput.addEventListener('change', (e) => this.handleFileUpload(e, 'cover'));
            secretInput.addEventListener('change', (e) => this.handleFileUpload(e, 'secret'));

            // Drag and drop for cover
            this.setupDragDrop(coverUpload, coverInput, 'cover');
            this.setupDragDrop(secretUpload, secretInput, 'secret');
        } else {
            // Decode mode: stego and cover
            const stegoInput = document.getElementById('stegoInput');
            const coverInput = document.getElementById('coverInput');
            const stegoBtn = document.getElementById('stegoBtn');
            const coverBtn = document.getElementById('coverBtn');
            const stegoUpload = document.getElementById('stegoUpload');
            const coverUpload = document.getElementById('coverUpload');

            stegoBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                stegoInput.click();
            });

            coverBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                coverInput.click();
            });

            stegoInput.addEventListener('change', (e) => this.handleFileUpload(e, 'stego'));
            coverInput.addEventListener('change', (e) => this.handleFileUpload(e, 'cover'));

            // Drag and drop
            this.setupDragDrop(stegoUpload, stegoInput, 'stego');
            this.setupDragDrop(coverUpload, coverInput, 'cover');
        }
    }

    setupDragDrop(area, input, type) {
        area.addEventListener('dragover', (e) => {
            e.preventDefault();
            area.classList.add('dragover');
        });

        area.addEventListener('dragleave', () => {
            area.classList.remove('dragover');
        });

        area.addEventListener('drop', (e) => {
            e.preventDefault();
            area.classList.remove('dragover');
            const files = e.dataTransfer.files;
            if (files.length > 0) {
                this.handleFileUpload({ target: { files } }, type);
            }
        });
    }

    updateSliderDisplay() {
        const slider = document.getElementById('kBits');
        const value = document.getElementById('kValue');
        value.textContent = slider.value;
    }

    handleFileUpload(event, type) {
        const file = event.target.files[0];
        if (!file) return;

        if (!file.type.startsWith('image/')) {
            this.showError('Please select a valid image file.');
            return;
        }

        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                if (type === 'cover') {
                    this.coverImage = img;
                    this.displayImagePreview(img, 'coverPreview');
                    this.showImageType(img, 'cover');
                } else if (type === 'secret') {
                    this.secretImage = img;
                    this.displayImagePreview(img, 'secretPreview');
                    this.showImageType(img, 'secret');
                } else if (type === 'stego') {
                    this.stegoImage = img;
                    this.displayImagePreview(img, 'stegoPreview');
                    this.showImageType(img, 'stego');
                }
                this.updateButtonStates();
            };
            img.src = e.target.result;
        };
        reader.readAsDataURL(file);
    }

    showImageType(img, type) {
        // Detect image type by analyzing the image data
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        canvas.width = img.width;
        canvas.height = img.height;
        ctx.drawImage(img, 0, 0);
        
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imageData.data;
        const isGrayscale = this.steganography.detectGrayscale(data, canvas.width, canvas.height);
        
        // Find the preview container and add type indicator
        const preview = document.getElementById(type + 'Preview');
        if (preview) {
            // Remove existing type indicator
            const existingInfo = preview.querySelector('.image-info');
            if (existingInfo) {
                existingInfo.remove();
            }
            
            // Add new type indicator
            const imageInfo = document.createElement('div');
            imageInfo.className = 'image-info';
            imageInfo.innerHTML = `<span class="image-type ${isGrayscale ? 'grayscale' : 'color'}">${isGrayscale ? 'Grayscale' : 'Color'}</span>`;
            preview.appendChild(imageInfo);
        }
    }

    displayImagePreview(img, previewId) {
        const preview = document.getElementById(previewId);
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        
        // Calculate dimensions to fit in preview
        const maxWidth = 200;
        const maxHeight = 200;
        let { width, height } = img;
        
        if (width > height) {
            if (width > maxWidth) {
                height = (height * maxWidth) / width;
                width = maxWidth;
            }
        } else {
            if (height > maxHeight) {
                width = (width * maxHeight) / height;
                height = maxHeight;
            }
        }
        
        canvas.width = width;
        canvas.height = height;
        ctx.drawImage(img, 0, 0, width, height);
        
        preview.innerHTML = '';
        preview.appendChild(canvas);
        preview.classList.add('show');
    }

    updateButtonStates() {
        const processBtn = document.getElementById('processBtn');
        const downloadMetaBtn = document.getElementById('downloadMetaBtn');
        const transferSection = document.getElementById('transferSection');
        const sendPane = document.getElementById('sendPane');
        const receivePane = document.getElementById('receivePane');
        const sendToServerBtn = document.getElementById('sendToServerBtn');
        
        let canProcess = false;
        if (this.currentMode === 'encode') {
            canProcess = this.coverImage && this.secretImage;
        } else {
            // cover is optional for this implementation; we still allow it if provided
            canProcess = !!this.stegoImage;
        }
        
        processBtn.disabled = !canProcess;
        
        // Show/hide controls section
        const controlsSection = document.getElementById('controlsSection');
        controlsSection.style.display = canProcess ? 'block' : 'none';
        
        // Show transfer section when relevant
        transferSection.style.display = 'block';
        sendPane.style.display = this.currentMode === 'encode' ? 'block' : 'none';
        receivePane.style.display = this.currentMode === 'decode' ? 'block' : 'none';

        // Enable send only after stego is generated (encode)
        const canSend = this.currentMode === 'encode' && !!this.stegoCanvasFull && !!this.meta;
        sendToServerBtn.disabled = !canSend;

        // Show metadata download button in results for encode mode
        if (this.currentMode === 'encode') {
            downloadMetaBtn.style.display = this.meta ? 'block' : 'none';
        } else {
            downloadMetaBtn.style.display = 'none';
        }
    }

    async process() {
        if (this.currentMode === 'encode') {
            await this.encode();
        } else {
            await this.decode();
        }
    }

    async encode() {
        if (!this.coverImage || !this.secretImage) {
            this.showError('Please upload both cover and secret images.');
            return;
        }

        this.showLoading(true);
        const startTime = performance.now();

        try {
            // Convert images to BGR format
            const coverData = this.steganography.loadPrepareCover(this.coverImage);
            const secretData = this.steganography.loadPrepareCover(this.secretImage);

            // Get k value
            const k = parseInt(document.getElementById('kBits').value);

            // Perform steganography
            const { stego, meta } = this.steganography.iwtRhotrixLsbEmbed(coverData, secretData, k);
            
            this.stegoImage = stego;
            this.meta = meta;
            
            // Store metadata in localStorage for potential use in decode mode
            localStorage.setItem('steganography_meta', JSON.stringify(meta));

            // Convert to canvas for display
            const stegoCanvas = this.steganography.bgrToCanvas(stego, coverData.isGrayscale);
            this.stegoCanvasFull = stegoCanvas;
            this.displayResult(stegoCanvas, 'stegoCanvas');

            // Calculate metrics
            const endTime = performance.now();
            const processingTime = ((endTime - startTime) / 1000).toFixed(2);
            const coverPSNR = this.steganography.calculatePSNR(coverData.bgr, stego);

            // Update metrics
            document.getElementById('coverPSNR').textContent = `${coverPSNR.toFixed(2)} dB`;
            document.getElementById('processingTime').textContent = `${processingTime}s`;

            // Show results section
            document.getElementById('resultsSection').style.display = 'block';
            this.updateButtonStates();

            this.showSuccess('Steganography encoding completed successfully!');

        } catch (error) {
            console.error('Encoding error:', error);
            this.showError('Error during encoding: ' + error.message);
        } finally {
            this.showLoading(false);
        }
    }

    async decode() {
        if (!this.stegoImage) {
            this.showError('Please upload a stego image (or fetch it using a share code).');
            return;
        }

        this.showLoading(true);
        const startTime = performance.now();

        try {
            // Convert images to BGR format
            const stegoData = this.steganography.loadPrepareCover(this.stegoImage);
            // Cover is optional; if missing, reuse stego as a placeholder cover (dimensions match)
            const coverData = this.coverImage
                ? this.steganography.loadPrepareCover(this.coverImage)
                : this.steganography.loadPrepareCover(this.stegoImage);

            // Get k value
            const k = parseInt(document.getElementById('kBits').value);

            let recovered;
            let usedMetadata = false;
            
            // Use uploaded metadata if available
            if (this.meta) {
                try {
                    recovered = this.steganography.iwtRhotrixLsbExtract(stegoData, coverData, this.meta, k);
                    usedMetadata = true;
                    console.log('Used uploaded metadata for exact decoding');
                } catch (e) {
                    console.log('Failed to use uploaded metadata, using simplified extraction');
                    recovered = this.extractWithoutMeta(stegoData, coverData, k);
                }
            } else {
                // Try to use stored metadata from localStorage (if available from previous encoding)
                const storedMeta = localStorage.getItem('steganography_meta');
                if (storedMeta) {
                    try {
                        const meta = JSON.parse(storedMeta);
                        // Convert stored meta back to proper format
                        const convertedMeta = meta.map(m => ({
                            R: m.R,
                            minS: m.minS,
                            maxS: m.maxS
                        }));
                        recovered = this.steganography.iwtRhotrixLsbExtract(stegoData, coverData, convertedMeta, k);
                        usedMetadata = true;
                        console.log('Used stored metadata for exact decoding');
                    } catch (e) {
                        console.log('Failed to use stored metadata, using simplified extraction');
                        recovered = this.extractWithoutMeta(stegoData, coverData, k);
                    }
                } else {
                    // Use simplified extraction without metadata
                    recovered = this.extractWithoutMeta(stegoData, coverData, k);
                }
            }
            
            this.recoveredImage = recovered;

            // Convert to canvas for display
            const recoveredCanvas = this.steganography.bgrToCanvas(recovered, coverData.isGrayscale);
            this.recoveredCanvasFull = recoveredCanvas;
            this.displayResult(recoveredCanvas, 'recoveredCanvas');

            // Calculate metrics
            const endTime = performance.now();
            const processingTime = ((endTime - startTime) / 1000).toFixed(2);

            // Update metrics
            document.getElementById('processingTime').textContent = `${processingTime}s`;

            // Show results section
            document.getElementById('resultsSection').style.display = 'block';
            this.updateButtonStates();

            const method = usedMetadata ? 'exact extraction (with metadata)' : 'simplified extraction (without metadata)';
            this.showSuccess(`Secret image extracted successfully using ${method}!`);

        } catch (error) {
            console.error('Decoding error:', error);
            this.showError('Error during decoding: ' + error.message);
        } finally {
            this.showLoading(false);
        }
    }

    // Simplified extraction without metadata (for decode mode)
    // This matches the exact algorithm from your working Colab code
    extractWithoutMeta(stegoData, coverData, k) {
        const stegoBgr = stegoData.bgr;
        const coverBgr = coverData.bgr;
        const h = stegoBgr.length;
        const w = stegoBgr[0].length;
        
        // Resize cover to match stego dimensions (like in Colab code)
        const coverResized = this.steganography.resizeImage(coverBgr, w, h);
        const recoveredChannels = [];
        
        for (let ch = 0; ch < 3; ch++) {
            const stegoCh = stegoBgr.map(row => row.map(pixel => pixel[ch]));
            const coverCh = coverResized.map(row => row.map(pixel => pixel[ch]));
            
            // Forward integer IWT (exactly like Colab)
            const { cA: cASg, cH: cHSg, cV: cVSg, cD: cDSg } = this.steganography.ihaar2dForward(stegoCh);
            const { cA: cACv, cH: cHCv, cV: cVCv, cD: cDCv } = this.steganography.ihaar2dForward(coverCh);
            
            // Get uint8 form and extract k LSBs (exactly like Colab)
            const cASgU8 = cASg.map(row => row.map(val => val % 256));
            const sARhotrixK = cASgU8.map(row => 
                row.map(val => val & ((1 << k) - 1))
            );
            
            // Debug: Check LSB extraction
            const flatLSB = sARhotrixK.flat();
            const nonZeroLSB = flatLSB.filter(v => v !== 0).length;
            console.log(`Channel ${ch}: Non-zero LSB values: ${nonZeroLSB}/${flatLSB.length}`);
            
            // Create Rhotrix exactly like in Colab (same channel_index)
            const RFull = this.steganography.constructRhotrix2d(sARhotrixK.map(row => row.length), ch);
            
            // Reverse Rhotrix in k-bit domain (exactly like Colab)
            const sAK = this.steganography.rhotrixSubModK(sARhotrixK, RFull, k);
            
            // Map back to original scale - use a reasonable range like in Colab
            // Since we don't have the original min/max, we'll use a full 0-255 range
            const sARecovered = sAK.map(row => 
                row.map(val => {
                    const scaled = Math.round((val / ((1 << k) - 1)) * 255);
                    return Math.max(0, Math.min(255, scaled));
                })
            );
            
            // Debug: Check if sARecovered has any non-zero values
            const flatValues = sARecovered.flat();
            const nonZeroCount = flatValues.filter(v => v !== 0).length;
            console.log(`Channel ${ch}: Non-zero values in sARecovered: ${nonZeroCount}/${flatValues.length}`);
            
            // Reconstruct secret channel from approx only (zero details) - exactly like Colab
            const zeros = sARecovered.map(row => row.map(() => 0));
            const secretChInt = this.steganography.ihaar2dInverse(sARecovered, zeros, zeros, zeros, [h, w]);
            const secretCh = secretChInt.map(row => 
                row.map(val => Math.max(0, Math.min(255, val)))
            );
            
            // Debug: Check final channel values
            const flatSecret = secretCh.flat();
            const nonZeroSecret = flatSecret.filter(v => v !== 0).length;
            const avgValue = flatSecret.reduce((a, b) => a + b, 0) / flatSecret.length;
            console.log(`Channel ${ch}: Final secret - Non-zero: ${nonZeroSecret}/${flatSecret.length}, Avg: ${avgValue.toFixed(2)}`);
            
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

    displayResult(canvas, canvasId) {
        const targetCanvas = document.getElementById(canvasId);
        const ctx = targetCanvas.getContext('2d');
        
        // Calculate dimensions to fit in container
        const maxWidth = 300;
        const maxHeight = 300;
        let { width, height } = canvas;
        
        if (width > height) {
            if (width > maxWidth) {
                height = (height * maxWidth) / width;
                width = maxWidth;
            }
        } else {
            if (height > maxHeight) {
                width = (width * maxHeight) / height;
                height = maxHeight;
            }
        }
        
        targetCanvas.width = width;
        targetCanvas.height = height;
        ctx.drawImage(canvas, 0, 0, width, height);
    }

    downloadImage(type) {
        let canvas, filename;
        
        if (type === 'stego') {
            canvas = this.stegoCanvasFull || document.getElementById('stegoCanvas');
            filename = 'stego_image.png';
        } else if (type === 'recovered') {
            canvas = this.recoveredCanvasFull || document.getElementById('recoveredCanvas');
            filename = 'recovered_secret.png';
        } else {
            return;
        }

        const link = document.createElement('a');
        link.download = filename;
        link.href = canvas.toDataURL();
        link.click();
    }

    downloadMetadata() {
        if (!this.meta) {
            this.showError('No metadata available to download.');
            return;
        }

        const metaData = {
            metadata: this.meta,
            timestamp: new Date().toISOString(),
            k: parseInt(document.getElementById('kBits').value)
        };

        const blob = new Blob([JSON.stringify(metaData, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'steganography_metadata.json';
        link.click();
        URL.revokeObjectURL(url);
    }

    uploadMetadata(event) {
        const file = event.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const metaData = JSON.parse(e.target.result);
                if (metaData.metadata) {
                    this.meta = metaData.metadata;
                    if (metaData.k) {
                        document.getElementById('kBits').value = metaData.k;
                        this.updateSliderDisplay();
                    }
                    this.updateMetadataStatus();
                    this.showSuccess('Metadata loaded successfully!');
                } else {
                    this.showError('Invalid metadata file format.');
                }
            } catch (error) {
                this.showError('Error reading metadata file: ' + error.message);
            }
        };
        reader.readAsText(file);
    }

    clearMetadata() {
        this.meta = null;
        document.getElementById('metaInput').value = '';
        this.updateMetadataStatus();
        this.showSuccess('Metadata cleared!');
    }

    updateMetadataStatus() {
        const statusElement = document.getElementById('metadataStatus');
        const clearBtn = document.getElementById('clearMetaBtn');
        
        if (this.meta) {
            statusElement.innerHTML = '<i class="fas fa-check-circle"></i><span>Metadata loaded! Decoding will use exact extraction for better results.</span>';
            statusElement.className = 'metadata-status success';
            clearBtn.style.display = 'block';
        } else {
            statusElement.innerHTML = '<i class="fas fa-info-circle"></i><span>No metadata uploaded. Decoding will use simplified extraction.</span>';
            statusElement.className = 'metadata-status';
            clearBtn.style.display = 'none';
        }
    }

    clearAll() {
        // Reset all images and data
        this.coverImage = null;
        this.secretImage = null;
        this.stegoImage = null;
        this.recoveredImage = null;
        this.meta = null;

        // Clear all previews
        const previews = ['coverPreview', 'secretPreview', 'stegoPreview'];
        previews.forEach(id => {
            const preview = document.getElementById(id);
            if (preview) {
                preview.innerHTML = '';
                preview.classList.remove('show');
            }
        });

        // Clear file inputs
        const inputs = ['coverInput', 'secretInput', 'stegoInput'];
        inputs.forEach(id => {
            const input = document.getElementById(id);
            if (input) input.value = '';
        });

        // Clear results
        document.getElementById('resultsSection').style.display = 'none';
        document.getElementById('stegoCanvas').getContext('2d').clearRect(0, 0, 
            document.getElementById('stegoCanvas').width, 
            document.getElementById('stegoCanvas').height);
        document.getElementById('recoveredCanvas').getContext('2d').clearRect(0, 0, 
            document.getElementById('recoveredCanvas').width, 
            document.getElementById('recoveredCanvas').height);

        // Reset metrics
        document.getElementById('coverPSNR').textContent = '-';
        document.getElementById('processingTime').textContent = '-';

        // Reset slider
        document.getElementById('kBits').value = 4;
        this.updateSliderDisplay();

        // Hide controls section
        document.getElementById('controlsSection').style.display = 'none';

        // Update button states
        this.updateButtonStates();
        this.updateMetadataStatus();

        this.showSuccess('All data cleared successfully!');
    }

    showLoading(show) {
        document.getElementById('loadingOverlay').style.display = show ? 'flex' : 'none';
    }

    showError(message) {
        // Simple alert for now - could be enhanced with a proper notification system
        alert('Error: ' + message);
    }

    showSuccess(message) {
        // Simple alert for now - could be enhanced with a proper notification system
        console.log('Success: ' + message);
    }

    // ---------------------------
    // Client-server transfer flow
    // ---------------------------
    async sendToServer() {
        if (!this.stegoCanvasFull || !this.meta) {
            this.showError('Please generate a stego image first (Encode -> Process).');
            return;
        }

        try {
            this.setReceiveStatus('Uploading stego image...', 'info');

            const k = parseInt(document.getElementById('kBits').value);
            const metaPayload = {
                metadata: this.meta,
                timestamp: new Date().toISOString(),
                k
            };

            const stegoDataUrl = this.stegoCanvasFull.toDataURL('image/png');
            const resp = await fetch('/api/messages', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ stegoDataUrl, metaPayload })
            });
            if (!resp.ok) {
                const err = await resp.json().catch(() => ({}));
                throw new Error(err.error || `Upload failed (${resp.status})`);
            }

            const data = await resp.json();
            const shareResult = document.getElementById('shareResult');
            const shareCode = document.getElementById('shareCode');
            const shareLink = document.getElementById('shareLink');

            shareCode.textContent = data.id;
            const absoluteLink = new URL(data.receiveUrl, window.location.origin).toString();
            shareLink.value = absoluteLink;
            shareResult.style.display = 'block';

            this.setReceiveStatus('Upload complete. Share the code/link with the receiver.', 'success');
            this.updateButtonStates();
        } catch (e) {
            this.setReceiveStatus(`Upload failed: ${e.message}`, 'error');
            this.showError(e.message);
        }
    }

    async receiveFromServer(code) {
        if (!code) {
            this.setReceiveStatus('Please enter a share code.', 'error');
            return;
        }

        try {
            this.setReceiveStatus('Fetching stego image...', 'info');

            // Always switch to decode mode for receiving
            if (this.currentMode !== 'decode') this.setMode('decode');

            const stegoResp = await fetch(`/api/messages/${encodeURIComponent(code)}/stego`);
            if (!stegoResp.ok) {
                const err = await stegoResp.json().catch(() => ({}));
                throw new Error(err.error || `Not found (${stegoResp.status})`);
            }
            const stegoBlob = await stegoResp.blob();

            const img = await this.blobToImage(stegoBlob);
            this.stegoImage = img;
            this.displayImagePreview(img, 'stegoPreview');
            this.showImageType(img, 'stego');

            // Try metadata (optional)
            let metaLoaded = false;
            const metaResp = await fetch(`/api/messages/${encodeURIComponent(code)}/meta`);
            if (metaResp.ok) {
                const metaData = await metaResp.json();
                if (metaData?.metadata) {
                    this.meta = metaData.metadata;
                    if (metaData.k) {
                        document.getElementById('kBits').value = metaData.k;
                        this.updateSliderDisplay();
                    }
                    metaLoaded = true;
                    this.updateMetadataStatus();
                }
            }

            this.setReceiveStatus(
                metaLoaded
                    ? 'Downloaded stego + metadata. Click Process to extract.'
                    : 'Downloaded stego. No metadata available; extraction will use simplified mode.',
                'success'
            );

            document.getElementById('receiveCodeInput').value = code;
            this.updateButtonStates();
        } catch (e) {
            this.setReceiveStatus(`Fetch failed: ${e.message}`, 'error');
        }
    }

    async initFromUrl() {
        const params = new URLSearchParams(window.location.search);
        const mode = params.get('mode');
        const id = params.get('id');
        if (mode === 'decode') {
            this.setMode('decode');
        }
        if (id) {
            document.getElementById('receiveCodeInput').value = id;
            await this.receiveFromServer(id);
        }
    }

    setReceiveStatus(message, kind) {
        const el = document.getElementById('receiveStatus');
        el.textContent = message || '';
        el.className = 'receive-status';
        if (kind === 'success') el.classList.add('success');
        if (kind === 'error') el.classList.add('error');
    }

    async copyShareLink() {
        const link = document.getElementById('shareLink').value;
        if (!link) return;
        try {
            await navigator.clipboard.writeText(link);
            this.setReceiveStatus('Share link copied to clipboard.', 'success');
        } catch {
            // Fallback
            const input = document.getElementById('shareLink');
            input.focus();
            input.select();
            document.execCommand('copy');
            this.setReceiveStatus('Share link copied.', 'success');
        }
    }

    blobToImage(blob) {
        return new Promise((resolve, reject) => {
            const url = URL.createObjectURL(blob);
            const img = new Image();
            img.onload = () => {
                URL.revokeObjectURL(url);
                resolve(img);
            };
            img.onerror = () => {
                URL.revokeObjectURL(url);
                reject(new Error('Failed to load image.'));
            };
            img.src = url;
        });
    }
}

// Initialize the application when the page loads
document.addEventListener('DOMContentLoaded', () => {
    const app = new SteganographyApp();
    app.initFromUrl();
});
