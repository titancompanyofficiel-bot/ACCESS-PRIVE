import { NextResponse } from "next/server";
import { getSupabaseAdminClient, hasServiceRole } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function clientIp(req: Request): string | null {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0]!.trim();
  return req.headers.get("x-real-ip");
}

/**
 * Returns a valid visitor session_id. Visitors have NO account; this row is
 * required because comments/likes/chat reference sessions(id) via a FK.
 * Uses the service_role key because anon cannot insert into `sessions` (RLS).
 */
export async function POST(req: Request) {
  if (!hasServiceRole()) {
    return NextResponse.json(
      { error: "SUPABASE_SERVICE_ROLE_KEY missing on the server." },
      { status: 500 },
    );
  }

  let existing: string | null = null;
  try {
    const body = (await req.json()) as { session_id?: string | null };
    if (body?.session_id && UUID_RE.test(body.session_id)) existing = body.session_id;
  } catch {
    /* no body */
  }

  const supabase = getSupabaseAdminClient();

  if (existing) {
    const { data } = await supabase.from("sessions").select("id").eq("id", existing).maybeSingle();
    if (data?.id) return NextResponse.json({ session_id: data.id });
  }

  const { data, error } = await supabase
    .from("sessions")
    .insert({ ip: clientIp(req), user_agent: req.headers.get("user-agent") })
    .select("id")
    .single();

  if (error || !data) {
    return NextResponse.json({ error: error?.message ?? "Failed to create session" }, { status: 500 });
  }

  return NextResponse.json({ session_id: data.id });
}
