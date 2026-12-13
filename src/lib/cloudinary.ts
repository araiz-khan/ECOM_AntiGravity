export interface CloudinaryTransformOptions {
  width?: number;
  height?: number;
  crop?: "fill" | "fit" | "limit" | "thumb" | "scale";
  quality?: "auto" | number;
  format?: "auto" | "webp" | "avif" | "jpg" | "png";
  gravity?: "auto" | "center" | "face";
}

/**
 * Generates an optimized Cloudinary delivery URL with automatic format (f_auto)
 * and quality (q_auto) transformations. Falls back to the raw URL if non-Cloudinary.
 */
export function getOptimizedImageUrl(
  url: string,
  options: CloudinaryTransformOptions = {}
): string {
  if (!url) return "";
  if (!url.includes("res.cloudinary.com") || !url.includes("/upload/")) {
    return url;
  }

  const transforms: string[] = [];
  transforms.push(`f_${options.format ?? "auto"}`);
  transforms.push(`q_${options.quality ?? "auto"}`);
  if (options.width) transforms.push(`w_${options.width}`);
  if (options.height) transforms.push(`h_${options.height}`);
  if (options.crop) transforms.push(`c_${options.crop}`);
  if (options.gravity) transforms.push(`g_${options.gravity}`);

  const transformString = transforms.join(",");
  return url.replace("/upload/", `/upload/${transformString}/`);
}

export function getThumbnailUrl(url: string, size = 240): string {
  return getOptimizedImageUrl(url, {
    width: size,
    height: size,
    crop: "fill",
    gravity: "auto",
    quality: "auto",
    format: "auto",
  });
}

export function isCloudinaryConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET &&
      !process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME.includes("your_")
  );
}
