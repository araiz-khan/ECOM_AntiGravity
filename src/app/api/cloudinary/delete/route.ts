import { NextRequest, NextResponse } from "next/server";
import { AuthError, requireStaffPermission } from "@/lib/server/auth";
import { deleteCloudinaryAsset } from "@/lib/server/cloudinary";
import { recordAuditLog } from "@/lib/server/audit";

export async function POST(req: NextRequest) {
  try {
    const actor = await requireStaffPermission(req, "products:write").catch(async (err) => {
      if (err instanceof AuthError) {
        return requireStaffPermission(req, "marketing:write");
      }
      throw err;
    });

    const body = await req.json();
    const publicId = typeof body?.publicId === "string" ? body.publicId.trim() : "";
    if (!publicId) {
      return NextResponse.json({ error: "publicId is required." }, { status: 400 });
    }

    const res = await deleteCloudinaryAsset(publicId);
    await recordAuditLog({
      actorId: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.staff.role,
      action: "cloudinary.asset_deleted",
      resourceType: "media",
      resourceId: publicId,
      details: { result: res.result },
    });

    return NextResponse.json({ ok: true, result: res.result });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    const message = err instanceof Error ? err.message : "Failed to delete Cloudinary asset.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
