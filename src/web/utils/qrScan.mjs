/**
 * Reads QR codes from the camera or from photos.
 *
 * @author Kondred
 * @license Apache-2.0
 */

// Phone cameras take 12+ megapixel photos, which jsQR needs seconds for; a code
// that fills even a quarter of the frame still decodes at this size.
// ponytail: one pass at this size; add a full-resolution retry if small codes in
// big photos go unread.
const PHOTO_SIDE = 1280;
// Live frames are scanned smaller and only a few times a second, to spare the battery
const LIVE_SIDE = 640;
const LIVE_INTERVAL = 150;

/**
 * jsQR is only loaded when needed: most visits never scan anything.
 *
 * @returns {Promise<Function>}
 */
async function loadJsQR() {
    return (await import(/* webpackChunkName: "jsqr" */ "jsqr")).default;
}

/**
 * Looks for a QR code in an image or video frame.
 *
 * @param {Function} jsQR
 * @param {HTMLImageElement|HTMLVideoElement} source
 * @param {number} width - The source's width
 * @param {number} height - The source's height
 * @param {number} maxSide - Scale the source down to at most this many pixels a side
 * @param {Object} [options] - jsQR options
 * @returns {string|null} The code's text
 */
function decode(jsQR, source, width, height, maxSide, options) {
    const scale = Math.min(1, maxSide / Math.max(width, height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);

    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    // jsQR reads transparent pixels as black
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);

    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    return jsQR(data, canvas.width, canvas.height, options)?.data ?? null;
}

/**
 * Decodes the first QR code found in an image.
 *
 * @param {Blob} file - The image, e.g. from a file input
 * @returns {Promise<string|null>} The code's text, or null if the image has no readable code
 * @throws if the image can't be opened
 */
export async function readQRCode(file) {
    const jsQR = await loadJsQR();
    const url = URL.createObjectURL(file);
    try {
        const img = new Image();
        img.src = url;
        await img.decode();
        return decode(jsQR, img, img.naturalWidth, img.naturalHeight, PHOTO_SIDE);
    } finally {
        URL.revokeObjectURL(url);
    }
}

/**
 * Shows the back camera in a video element and scans its frames until a QR code
 * turns up or the returned stop function is called. The camera is released either way.
 *
 * @param {HTMLVideoElement} video
 * @param {function(string)} onCode - Called once, with the first code's text
 * @returns {Promise<Function>} Stops scanning and releases the camera
 * @throws if the camera can't be used (no camera, permission refused, not a secure context)
 */
export async function startQRScanner(video, onCode) {
    const jsQR = await loadJsQR();
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });

    let stopped = false, timer;
    const stop = () => {
        if (stopped) return;
        stopped = true;
        clearTimeout(timer);
        stream.getTracks().forEach(track => track.stop());
        video.srcObject = null;
    };

    video.srcObject = stream;
    try {
        await video.play();
    } catch (err) {
        stop();
        throw err;
    }

    const tick = () => {
        if (stopped) return;
        if (video.readyState >= video.HAVE_CURRENT_DATA) {
            // Inverted (light-on-dark) codes are rare, and checking for them doubles the work
            const text = decode(jsQR, video, video.videoWidth, video.videoHeight, LIVE_SIDE, { inversionAttempts: "dontInvert" });
            if (text !== null) {
                stop();
                onCode(text);
                return;
            }
        }
        timer = setTimeout(tick, LIVE_INTERVAL);
    };
    tick();
    return stop;
}
