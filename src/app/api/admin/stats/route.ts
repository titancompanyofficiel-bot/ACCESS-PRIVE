import { NextResponse } from "next/server";
import { getAdminUser } from "@/lib/admin-auth";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function countOf(table: string): Promise<number> {
  const supabase = getSupabaseAdminClient();
  const { count } = await supabase.from(table).select("*", { count: "exact", head: true });
  return count ?? 0;
}

export async function GET() {
  const admin = await getAdminUser();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [posts, comments, likes, messages, sessions] = await Promise.all([
    countOf("posts"),
    countOf("comments"),
    countOf("likes"),
    countOf("chat_messages"),
    countOf("sessions"),
  ]);

  return NextResponse.json({ posts, comments, likes, messages, sessions });
}
