import { NextRequest, NextResponse } from "next/server";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { AuthError, requireAuthenticatedUser } from "@/lib/server/auth";
import type { Order, Review } from "@/types";

export async function POST(req: NextRequest) {
  try {
    if (!isFirebaseAdminConfigured()) {
      return NextResponse.json({ error: "Database not configured." }, { status: 503 });
    }

    const actor = await requireAuthenticatedUser(req);
    const body = await req.json();

    const productId = String(body?.productId || "");
    const rating = Math.round(Number(body?.rating || 0));
    const title = String(body?.title || "").trim();
    const comment = String(body?.comment || "").trim();

    if (!productId || rating < 1 || rating > 5 || comment.length < 5) {
      return NextResponse.json(
        { error: "Product ID, rating (1-5), and review comment are required." },
        { status: 400 }
      );
    }

    const db = getAdminDb();

    // Check whether user has purchased this product
    const ordersSnap = await db
      .collection("orders")
      .where("userId", "==", actor.uid)
      .limit(50)
      .get();
    const verifiedPurchase = ordersSnap.docs.some((doc) => {
      const o = doc.data() as Order;
      return (
        o.status !== "Cancelled" &&
        o.items.some((item) => item.productId === productId)
      );
    });

    const userSnap = await db.collection("users").doc(actor.uid).get();
    const userName =
      (userSnap.exists ? userSnap.data()?.fullName : undefined) ||
      actor.email.split("@")[0] ||
      "Verified Customer";

    const reviewRef = db.collection("reviews").doc();
    const review: Review = {
      id: reviewRef.id,
      productId,
      userId: actor.uid,
      userName,
      rating,
      title: title || "Customer Review",
      comment,
      verifiedPurchase,
      createdAt: new Date().toISOString(),
    };

    await db.runTransaction(async (tx) => {
      const pRef = db.collection("products").doc(productId);
      const pSnap = await tx.get(pRef);
      if (!pSnap.exists) {
        throw new Error("Product not found.");
      }
      const pData = pSnap.data() || {};
      const prevCount = Number(pData.ratingCount || 0);
      const prevAvg = Number(pData.ratingAvg || 0);
      const nextCount = prevCount + 1;
      const nextAvg = Number(((prevAvg * prevCount + rating) / nextCount).toFixed(2));

      tx.set(reviewRef, review);
      tx.update(pRef, {
        ratingCount: nextCount,
        ratingAvg: nextAvg,
      });
    });

    return NextResponse.json({ review }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to post review." },
      { status: 500 }
    );
  }
}
