# IWT Rhotrix Steganography Web Application

A modern web application for image steganography using Integer Wavelet Transform (IWT) and Rhotrix-based LSB embedding. This application allows users to hide secret images within cover images and extract them with high fidelity.

## Features

- **Modern Web Interface**: Beautiful, responsive design with drag-and-drop functionality
- **IWT Steganography**: Advanced steganography using Integer Wavelet Transform
- **Rhotrix Integration**: Enhanced security through Rhotrix-based LSB embedding
- **Real-time Processing**: Client-side image processing with progress indicators
- **Quality Metrics**: PSNR calculations for both cover and secret images
- **Image Management**: Upload, preview, and download functionality
- **Configurable Parameters**: Adjustable LSB bits (k) for quality vs. capacity trade-off

## How It Works

### Encoding Process
1. **Image Upload**: Upload both cover and secret images
2. **IWT Transform**: Apply Integer Wavelet Transform to both images
3. **Rhotrix Processing**: Apply Rhotrix-based transformation to secret image coefficients
4. **LSB Embedding**: Replace k LSBs of cover image's approximation coefficients
5. **Inverse Transform**: Reconstruct the stego image

### Decoding Process
1. **IWT Transform**: Apply IWT to stego and cover images
2. **LSB Extraction**: Extract k LSBs from stego image's approximation coefficients
3. **Rhotrix Reversal**: Reverse the Rhotrix transformation
4. **Secret Reconstruction**: Reconstruct the original secret image

## Technical Details

### Integer Wavelet Transform (IWT)
- Uses Haar wavelets for integer-based transformation
- Preserves exact reconstruction capability
- Operates on approximation coefficients (cA) for embedding

### Rhotrix Integration
- Channel-specific Rhotrix matrices for enhanced security
- Modular arithmetic operations for coefficient transformation
- Reversible transformation maintaining data integrity

### LSB Embedding
- Configurable k-bit LSB replacement
- Higher k values: more capacity, more visible changes
- Lower k values: less capacity, more imperceptible changes

## Usage

### Option A: Client-only (no server)

1. **Open the Application**: Open `index.html` in a modern web browser
2. **Upload Images**: 
   - Upload a cover image (the image that will hide the secret)
   - Upload a secret image (the image to be hidden)
3. **Configure Parameters**: Adjust the LSB bits (k) using the slider
4. **Encode**: Click "Encode" to hide the secret image in the cover
5. **Decode**: Click "Decode" to extract the secret image
6. **Download Results**: Download the stego image and recovered secret

### Option B: Client–Server workflow (Send / Receive)

This adds a simple server that **stores and relays** the generated stego image + metadata. The **Rhotrix-based IWT** embedding/extraction still runs in the browser.

1. Install Node.js (18+ recommended)
2. Start the server (no extra dependencies required):

```bash
node server.js
```

3. Open the site at `http://localhost:3000`
5. **Sender** (Encode mode):
   - Upload cover + secret, click **Process**
   - Click **Send to Server** to get a **share code** + **link**
6. **Receiver** (Decode mode):
   - Open the shared link (auto-loads), or paste the share code and click **Fetch**
   - Click **Process** to extract and view the recovered secret image

## File Structure

```
├── index.html              # Main HTML file
├── styles.css              # CSS styling and responsive design
├── app.js                  # Main application logic and UI handling
├── iwt-steganography.js    # IWT and Rhotrix steganography implementation
├── server.js               # Express server (relay for stego + metadata)
├── package.json            # Node dependencies/scripts
└── uploads/                # Stored stego images + metadata (created at runtime)
└── README.md              # This documentation file
```

## Browser Compatibility

- Chrome 60+
- Firefox 55+
- Safari 12+
- Edge 79+

## Performance Notes

- Processing time depends on image size and complexity
- Larger images require more memory and processing time
- Recommended maximum image size: 1024x1024 pixels for optimal performance
- The application processes images entirely in the browser (no server required)

## Quality Metrics

- **Cover PSNR**: Measures the similarity between original cover and stego image
- **Processing Time**: Time taken for encoding/decoding operations

## Security Features

- Client-side processing ensures no data leaves the user's device
- Rhotrix-based transformation adds an extra layer of security
- Configurable embedding parameters for different security levels

## Limitations

- Maximum image size limited by browser memory
- Processing time increases with image size
- Quality degradation increases with higher k values
- Requires both cover and stego images for decoding

## Future Enhancements

- Batch processing capabilities
- Advanced encryption options
- Multiple steganography algorithms
- Cloud storage integration
- Mobile app version

## License

This project is open source and available under the MIT License.

## Contributing

Contributions are welcome! Please feel free to submit pull requests or open issues for bugs and feature requests.

## Support

For technical support or questions, please open an issue in the project repository.



