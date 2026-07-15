import fs from 'fs';
import path from 'path';
import { v2 as cloudinary } from 'cloudinary';
import sharp from 'sharp';

// Configure Cloudinary if credentials exist
const isCloudinaryConfigured =
  process.env.CLOUDINARY_CLOUD_NAME &&
  process.env.CLOUDINARY_API_KEY &&
  process.env.CLOUDINARY_API_SECRET;

if (isCloudinaryConfigured) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });
}

const UPLOAD_DIR = path.join(__dirname, '..', '..', process.env.UPLOAD_DIR || 'uploads');

// Ensure upload directory exists
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

export const processAndStoreImage = async (
  file: Express.Multer.File,
  userId: string
): Promise<{ imageUrl: string; size: number }> => {
  const filename = `${Date.now()}-${Math.round(Math.random() * 1e9)}${path.extname(file.originalname)}`;
  const outputPath = path.join(UPLOAD_DIR, filename);

  // Use Sharp to optimize the image (limit width to 1920px for web display, compress format)
  const optimizer = sharp(file.buffer);
  const metadata = await optimizer.metadata();

  let optimizedBuffer: Buffer;
  if (metadata.width && metadata.width > 1920) {
    optimizedBuffer = await optimizer.resize(1920).jpeg({ quality: 80 }).toBuffer();
  } else {
    optimizedBuffer = await optimizer.jpeg({ quality: 80 }).toBuffer();
  }

  const optimizedSize = optimizedBuffer.length;

  if (isCloudinaryConfigured) {
    // Upload buffer to Cloudinary
    return new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder: `photovault/user_${userId}`,
          resource_type: 'image',
        },
        (error, result) => {
          if (error) return reject(error);
          if (!result) return reject(new Error('Cloudinary upload returned empty result'));
          resolve({
            imageUrl: result.secure_url,
            size: result.bytes || optimizedSize,
          });
        }
      );
      uploadStream.end(optimizedBuffer);
    });
  } else {
    // Save to local file system
    await fs.promises.writeFile(outputPath, optimizedBuffer);
    // Return relative URL that Express will serve
    return {
      imageUrl: `/uploads/${filename}`,
      size: optimizedSize,
    };
  }
};

export const deleteStoredImage = async (imageUrl: string) => {
  if (isCloudinaryConfigured && imageUrl.includes('cloudinary.com')) {
    // Extract public ID from Cloudinary URL
    // Format: https://res.cloudinary.com/cloud_name/image/upload/v1234567/photovault/user_id/filename.jpg
    const parts = imageUrl.split('/');
    const folderIndex = parts.indexOf('photovault');
    if (folderIndex !== -1) {
      const publicIdWithExt = parts.slice(folderIndex).join('/');
      const publicId = publicIdWithExt.substring(0, publicIdWithExt.lastIndexOf('.'));
      await cloudinary.uploader.destroy(publicId);
    }
  } else if (imageUrl.startsWith('/uploads/')) {
    // Delete local file
    const filename = imageUrl.replace('/uploads/', '');
    const filePath = path.join(UPLOAD_DIR, filename);
    if (fs.existsSync(filePath)) {
      await fs.promises.unlink(filePath);
    }
  }
};
