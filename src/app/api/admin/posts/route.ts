import { NextResponse } from "next/server";
import { getAdminUser } from "@/lib/admin-auth";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import type { MediaType } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MEDIA_TYPES: MediaType[] = ["image", "video", "pdf"];

export async function POST(req: Request) {
  const admin = await getAdminUser();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as {
    title?: string;
    description?: string;
    media_url?: string;
    media_type?: string;
  };

  const title = body.title?.trim();
  if (!title) return NextResponse.json({ error: "Le titre est requis." }, { status: 400 });

  const media_type =
    body.media_type && MEDIA_TYPES.includes(body.media_type as MediaType)
      ? (body.media_type as MediaType)
      : null;

  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase
    .from("posts")
    .insert({
      title,
      description: body.description?.trim() || null,
      media_url: body.media_url?.trim() || null,
      media_type,
    })
    .select("*")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ post: data });
}
