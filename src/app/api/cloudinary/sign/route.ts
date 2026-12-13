import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireStaffPermission } from "@/lib/server/auth";
import { createSignedUploadParams } from "@/lib/server/cloudinary";

export async function POST(req: NextRequest) {
  try {
    const actor = await requireStaffPermission(req, "products:write").catch(async (err) => {
      if (err instanceof AuthError) {
        return requireStaffPermission(req, "marketing:write");
      }
      throw err;
    });

    const body = await req.json().catch(() => ({}));
    const folder =
      typeof body.folder === "string" && body.folder.startsWith("khaas-atelier/")
        ? body.folder
        : undefined;

    const signed = createSignedUploadParams(folder);
    return NextResponse.json({
      ...signed,
      uploadedBy: actor.email,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    const message = err instanceof Error ? err.message : "Failed to sign Cloudinary upload.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
