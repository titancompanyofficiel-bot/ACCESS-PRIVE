import { NextResponse } from "next/server";
import { getAdminUser } from "@/lib/admin-auth";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import type { MediaType } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MEDIA_TYPES: MediaType[] = ["image", "video", "pdf"];

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const admin = await getAdminUser();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const patch: Record<string, unknown> = {};

  if (typeof body.title === "string") patch.title = body.title.trim();
  if ("description" in body) patch.description = (body.description as string)?.trim() || null;
  if ("media_url" in body) patch.media_url = (body.media_url as string)?.trim() || null;
  if ("media_type" in body) {
    const mt = body.media_type as string;
    patch.media_type = MEDIA_TYPES.includes(mt as MediaType) ? mt : null;
  }

  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase
    .from("posts")
    .update(patch)
    .eq("id", params.id)
    .select("*")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ post: data });
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const admin = await getAdminUser();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const supabase = getSupabaseAdminClient();
  const { error } = await supabase.from("posts").delete().eq("id", params.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
