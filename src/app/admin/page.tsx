import { redirect } from "next/navigation";
import { getAdminUser } from "@/lib/admin-auth";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { loadFeed } from "@/lib/data";
import { AdminDashboard } from "@/components/admin/AdminDashboard";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await getAdminUser();
  if (!user) redirect("/admin/login");

  const supabase = getSupabaseServerClient();
  const feed = await loadFeed(supabase);

  return <AdminDashboard email={user.email ?? "admin"} initialPosts={feed.posts} likeCounts={feed.likeCounts} commentCounts={feed.commentCounts} />;
}
