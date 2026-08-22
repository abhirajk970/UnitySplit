const cloudinary = require('cloudinary').v2;

/**
 * Cloudinary service for receipt image/PDF storage.
 *
 * Files are uploaded to the 'unitysplit/receipts' folder.
 * Signed uploads are used — the API secret never leaves the server.
 */

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key:    process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure:     true,
});

/**
 * Upload a file buffer to Cloudinary.
 *
 * @param {Buffer} buffer - File content buffer
 * @param {object} options
 * @param {string} options.filename - Original filename
 * @param {string} options.mimeType - e.g. 'image/jpeg', 'application/pdf'
 * @param {string} options.groupId - Used as subfolder
 * @returns {Promise<{ url: string, publicId: string }>}
 */
async function uploadReceipt(buffer, { filename, mimeType, groupId }) {
  const resourceType = mimeType === 'application/pdf' ? 'raw' : 'image';

  const result = await new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder:        `unitysplit/receipts/${groupId}`,
        public_id:     `${Date.now()}_${filename.replace(/[^a-zA-Z0-9.]/g, '_')}`,
        resource_type: resourceType,
        // Keep original for OCR quality
        quality:       'auto',
        // Tag for lifecycle management
        tags:          ['receipt', 'unitysplit'],
      },
      (error, result) => {
        if (error) reject(error);
        else resolve(result);
      },
    );
    uploadStream.end(buffer);
  });

  return {
    url:      result.secure_url,
    publicId: result.public_id,
  };
}

/**
 * Delete a receipt from Cloudinary (e.g. when user cancels import).
 *
 * @param {string} publicId - Cloudinary public_id
 * @param {'image'|'raw'} resourceType
 */
async function deleteReceipt(publicId, resourceType = 'image') {
  await cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
}

/**
 * Generate a signed upload URL for direct browser uploads (avoids server relay).
 * Use this for the frontend to upload directly to Cloudinary without exposing secrets.
 *
 * @param {string} groupId
 * @returns {{ signature: string, timestamp: number, apiKey: string, cloudName: string, folder: string }}
 */
function generateSignedUploadParams(groupId) {
  const timestamp = Math.round(Date.now() / 1000);
  const folder    = `unitysplit/receipts/${groupId}`;

  const params = { timestamp, folder, tags: 'receipt,unitysplit' };
  const signature = cloudinary.utils.api_sign_request(params, process.env.CLOUDINARY_API_SECRET);

  return {
    signature,
    timestamp,
    apiKey:    process.env.CLOUDINARY_API_KEY,
    cloudName: process.env.CLOUDINARY_CLOUD_NAME,
    folder,
  };
}

/**
 * Upload a user avatar image to Cloudinary.
 * Images are auto-cropped to a square face-fill and resized to 400x400.
 *
 * @param {Buffer} buffer - Image buffer
 * @param {string} userId - Used as the stable public_id so re-uploads overwrite
 * @returns {Promise<{ url: string, publicId: string }>}
 */
async function uploadAvatar(buffer, userId) {
  const result = await new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder:         'unitysplit/avatars',
        public_id:      `user_${userId}`,
        overwrite:      true,  // replace existing avatar for same user
        resource_type:  'image',
        // Smart crop: face-detection crop to 400x400 circle-friendly square
        transformation: [
          { width: 400, height: 400, crop: 'fill', gravity: 'face', quality: 'auto:good' },
          { fetch_format: 'auto' },
        ],
        tags: ['avatar', 'unitysplit'],
      },
      (error, result) => {
        if (error) reject(error);
        else resolve(result);
      },
    );
    uploadStream.end(buffer);
  });

  return {
    url:      result.secure_url,
    publicId: result.public_id,
  };
}

/**
 * Delete a user avatar from Cloudinary.
 * @param {string} publicId
 */
async function deleteAvatar(publicId) {
  if (!publicId) return;
  await cloudinary.uploader.destroy(publicId, { resource_type: 'image' }).catch(() => {});
}

module.exports = { uploadReceipt, deleteReceipt, generateSignedUploadParams, uploadAvatar, deleteAvatar };

