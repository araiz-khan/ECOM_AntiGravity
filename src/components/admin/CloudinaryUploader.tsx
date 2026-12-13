"use client";

import { useState } from "react";
import Image from "next/image";
import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import { useAuth, useToast } from "@/components/providers/AppProviders";
import { getThumbnailUrl } from "@/lib/cloudinary";
import type { ProductImage } from "@/types";

export function CloudinaryUploader({
  images,
  onChange,
  folder = "khaas-atelier/products",
  multiple = true,
}: {
  images: ProductImage[];
  onChange: (next: ProductImage[]) => void;
  folder?: string;
  multiple?: boolean;
}) {
  const { getIdToken } = useAuth();
  const { showToast } = useToast();
  const [uploading, setUploading] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploading(true);
    try {
      const token = await getIdToken();
      if (!token) {
        showToast("Authentication expired. Sign in again.", "error");
        return;
      }

      const uploaded: ProductImage[] = [];

      for (const file of Array.from(files)) {
        const signRes = await fetch("/api/cloudinary/sign", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ folder }),
        });

        const signData = await signRes.json();
        if (!signRes.ok) {
          throw new Error(signData.error || "Failed to obtain Cloudinary signature.");
        }

        const formData = new FormData();
        formData.append("file", file);
        formData.append("api_key", signData.apiKey);
        formData.append("timestamp", String(signData.timestamp));
        formData.append("signature", signData.signature);
        formData.append("folder", signData.folder);

        const uploadRes = await fetch(
          `https://api.cloudinary.com/v1_1/${signData.cloudName}/image/upload`,
          {
            method: "POST",
            body: formData,
          }
        );

        const uploadJson = await uploadRes.json();
        if (!uploadRes.ok) {
          throw new Error(uploadJson?.error?.message || "Cloudinary upload failed.");
        }

        uploaded.push({
          url: uploadJson.secure_url,
          publicId: uploadJson.public_id,
          width: uploadJson.width,
          height: uploadJson.height,
          isPrimary: images.length === 0 && uploaded.length === 0,
        });
      }

      onChange(multiple ? [...images, ...uploaded] : uploaded);
      showToast(`Uploaded ${uploaded.length} image(s) to Cloudinary.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Upload failed.", "error");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleRemove = async (idx: number) => {
    const target = images[idx];
    const next = images.filter((_, i) => i !== idx);
    if (next.length > 0 && !next.some((i) => i.isPrimary)) {
      next[0] = { ...next[0], isPrimary: true };
    }
    onChange(next);

    if (target?.publicId) {
      try {
        const token = await getIdToken();
        if (token) {
          await fetch("/api/cloudinary/delete", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ publicId: target.publicId }),
          });
        }
      } catch {
        // non-fatal if external asset already gone
      }
    }
  };

  const handleSetPrimary = (idx: number) => {
    onChange(images.map((img, i) => ({ ...img, isPrimary: i === idx })));
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-3">
        {images.map((img, idx) => (
          <div
            key={`${img.publicId}_${idx}`}
            className={`group relative h-24 w-24 overflow-hidden rounded-lg border-2 ${
              img.isPrimary ? "border-zinc-900" : "border-zinc-200"
            } bg-zinc-100`}
          >
            <Image
              src={getThumbnailUrl(img.url, 180)}
              alt={img.alt || "Uploaded"}
              fill
              sizes="96px"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 flex flex-col justify-between bg-black/45 p-1.5 opacity-0 transition-opacity group-hover:opacity-100">
              <button
                type="button"
                onClick={() => handleRemove(idx)}
                className="self-end rounded bg-rose-600 p-1 text-white"
                title="Delete from Cloudinary"
              >
                <Trash2 className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => handleSetPrimary(idx)}
                className="rounded bg-white/90 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-900"
              >
                {img.isPrimary ? "Primary" : "Set Main"}
              </button>
            </div>
          </div>
        ))}

        <label className="flex h-24 w-24 cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-zinc-300 bg-zinc-50 text-xs text-zinc-600 hover:bg-zinc-100">
          {uploading ? (
            <Loader2 className="h-5 w-5 animate-spin text-zinc-700" />
          ) : (
            <>
              <ImagePlus className="h-5 w-5 text-zinc-600" />
              <span className="mt-1 text-[11px] font-medium">Upload</span>
            </>
          )}
          <input
            type="file"
            accept="image/*"
            multiple={multiple}
            disabled={uploading}
            onChange={handleFileChange}
            className="hidden"
          />
        </label>
      </div>
      <p className="text-[11px] text-zinc-500">
        Signed direct upload to Cloudinary (auto WebP/AVIF & quality optimization).
      </p>
    </div>
  );
}
