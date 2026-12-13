import { NextResponse } from "next/server";
import { isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { isCloudinaryConfigured } from "@/lib/cloudinary";
import { listCourierStatuses } from "@/lib/shipping/couriers";

export async function GET() {
  return NextResponse.json({
    ok: true,
    timestamp: new Date().toISOString(),
    integrations: {
      firebaseAdmin: isFirebaseAdminConfigured(),
      cloudinary: isCloudinaryConfigured(),
      metaCapiEnv: Boolean(process.env.META_CONVERSIONS_API_TOKEN),
      couriers: listCourierStatuses(),
    },
  });
}
