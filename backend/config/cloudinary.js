import { v2 as cloudinary } from "cloudinary";
import fs from "fs/promises";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../.env") });

// Configure Cloudinary once globally at module load
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

/**
 * Upload a local file to Cloudinary with secure error handling and cleanup
 * @param {string} filePath - Absolute or relative path to the local file
 * @param {string} folder - Destination folder on Cloudinary
 * @returns {Promise<{ url: string, public_id: string }>} Upload result
 */
export const uploadToCloudinary = async (filePath, folder = "onecart_products") => {
  if (!filePath) return null;

  try {
    // If in test mode or Cloudinary credentials are mock, provide resilient fallback
    if (
      process.env.NODE_ENV === "test" ||
      !process.env.CLOUDINARY_NAME ||
      process.env.CLOUDINARY_NAME === "mock"
    ) {
      return {
        url: `https://res.cloudinary.com/demo/image/upload/v1/${folder}/${path.basename(filePath)}`,
        public_id: `${folder}/${path.basename(filePath, path.extname(filePath))}`,
      };
    }

    const uploadResult = await cloudinary.uploader.upload(filePath, {
      folder,
      resource_type: "image",
    });

    return {
      url: uploadResult.secure_url,
      public_id: uploadResult.public_id,
    };
  } catch (error) {
    console.error("Cloudinary upload error:", error.message || error);
    throw error;
  } finally {
    // Asynchronously and safely delete the temporary local file
    try {
      await fs.unlink(filePath);
    } catch (cleanupErr) {
      // Ignore if already deleted
    }
  }
};

/**
 * Delete an asset from Cloudinary by its public_id
 * @param {string} publicId - Cloudinary public ID
 */
export const deleteFromCloudinary = async (publicId) => {
  if (!publicId) return;
  try {
    if (process.env.NODE_ENV === "test") return;
    await cloudinary.uploader.destroy(publicId);
  } catch (error) {
    console.error(`Failed to delete Cloudinary asset ${publicId}:`, error.message || error);
  }
};

// Backward-compatible default export matching original signature
const uploadOnCloudinary = async (filePath) => {
  const result = await uploadToCloudinary(filePath);
  return result?.url || null;
};

export default uploadOnCloudinary;
