import { NextResponse } from "next/server";
import { getSupabaseAdminClient, hasServiceRole } from "@/lib/supabase/admin";
import { MEDIA_BUCKET } from "@/lib/env";
import { detectFileType } from "@/lib/format";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BYTES = 20 * 1024 * 1024; // 20 MB
const ALLOWED = ["image/", "video/"];
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function safeName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-80);
}

/**
 * Public chat file upload (visitors have no account). The bucket itself stays
 * admin-only at the RLS layer; this trusted endpoint validates the request and
 * uploads via service_role. Requires a known visitor session_id.
 */
export async function POST(req: Request) {
  if (!hasServiceRole()) {
    return NextResponse.json({ error: "Storage non configuré côté serveur." }, { status: 500 });
  }

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  const sessionId = String(form?.get("session_id") ?? "");

  if (!UUID_RE.test(sessionId)) {
    return NextResponse.json({ error: "Session invalide." }, { status: 400 });
  }
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Aucun fichier." }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "Fichier trop volumineux (20 Mo max)." }, { status: 413 });
  }
  const isPdf = file.type === "application/pdf";
  if (!isPdf && !ALLOWED.some((p) => file.type.startsWith(p))) {
    return NextResponse.json({ error: "Type de fichier non autorisé." }, { status: 415 });
  }

  const supabase = getSupabaseAdminClient();
  const { data: sess } = await supabase.from("sessions").select("id").eq("id", sessionId).maybeSingle();
  if (!sess) return NextResponse.json({ error: "Session inconnue." }, { status: 403 });

  const kind = detectFileType(file.type);
  const folder = kind === "image" ? "images" : kind === "video" ? "videos" : "pdf";
  const path = `chat/${folder}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}-${safeName(file.name)}`;

  const buffer = Buffer.from(await file.arrayBuffer());
  const { error } = await supabase.storage.from(MEDIA_BUCKET).upload(path, buffer, {
    contentType: file.type || "application/octet-stream",
    upsert: false,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const { data } = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(path);
  return NextResponse.json({ url: data.publicUrl, file_type: file.type });
}
