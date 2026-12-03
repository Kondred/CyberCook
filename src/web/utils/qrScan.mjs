/**
 * Reads QR codes from photos and screenshots.
 *
 * @author Kondred
 * @license Apache-2.0
 */

// Phone cameras take 12+ megapixel photos, which jsQR needs seconds for; a code
// that fills even a quarter of the frame still decodes at this size.
// ponytail: one pass at this size; add a full-resolution retry if small codes in
// big photos go unread.
const MAX_SIDE = 1280;

/**
 * Decodes the first QR code found in an image.
 *
 * @param {Blob} file - The image, e.g. from a file input
 * @returns {Promise<string|null>} The code's text, or null if the image has no readable code
 * @throws if the image can't be opened
 */
export async function readQRCode(file) {
    // Only loaded when needed: most visits never scan anything
    const { default: jsQR } = await import(/* webpackChunkName: "jsqr" */ "jsqr");

    const url = URL.createObjectURL(file);
    try {
        const img = new Image();
        img.src = url;
        await img.decode();

        const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.naturalWidth * scale);
        canvas.height = Math.round(img.naturalHeight * scale);

        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        // jsQR reads transparent pixels as black
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
        return jsQR(data, canvas.width, canvas.height)?.data ?? null;
    } finally {
        URL.revokeObjectURL(url);
    }
}
