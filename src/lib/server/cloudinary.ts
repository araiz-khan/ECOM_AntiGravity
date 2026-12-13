import { v2 as cloudinary } from "cloudinary";

function ensureCloudinaryConfigured() {
  const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (
    !cloudName ||
    !apiKey ||
    !apiSecret ||
    cloudName.includes("your_") ||
    apiKey.includes("your_") ||
    apiSecret.includes("your_")
  ) {
    throw new Error(
      "Cloudinary is not configured. Set NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET."
    );
  }

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
  });

  return { cloudName, apiKey, apiSecret };
}

export function createSignedUploadParams(folder?: string) {
  const { cloudName, apiKey, apiSecret } = ensureCloudinaryConfigured();
  const timestamp = Math.round(Date.now() / 1000);
  const targetFolder =
    folder || process.env.CLOUDINARY_UPLOAD_FOLDER || "khaas-atelier/products";

  const paramsToSign: Record<string, string | number> = {
    folder: targetFolder,
    timestamp,
  };

  const signature = cloudinary.utils.api_sign_request(paramsToSign, apiSecret);

  return {
    cloudName,
    apiKey,
    timestamp,
    folder: targetFolder,
    signature,
  };
}

export async function deleteCloudinaryAsset(publicId: string): Promise<{ result: string }> {
  ensureCloudinaryConfigured();
  if (!publicId || !publicId.trim()) {
    throw new Error("publicId is required to delete a Cloudinary asset.");
  }
  const res = await cloudinary.uploader.destroy(publicId, { invalidate: true });
  return { result: res?.result || "unknown" };
}
