import type { SupabaseClient } from "@supabase/supabase-js";
import type { Comment, Post } from "@/lib/types";

export interface FeedData {
  posts: Post[];
  likeCounts: Record<string, number>;
  commentCounts: Record<string, number>;
}

/** Public read of the feed: posts + aggregated like / comment counts. */
export async function loadFeed(supabase: SupabaseClient): Promise<FeedData> {
  const [{ data: posts }, { data: likes }, { data: comments }] = await Promise.all([
    supabase.from("posts").select("*").order("created_at", { ascending: false }),
    supabase.from("likes").select("post_id"),
    supabase.from("comments").select("post_id"),
  ]);

  const likeCounts: Record<string, number> = {};
  for (const l of likes ?? []) {
    if (l.post_id) likeCounts[l.post_id] = (likeCounts[l.post_id] ?? 0) + 1;
  }
  const commentCounts: Record<string, number> = {};
  for (const c of comments ?? []) {
    if (c.post_id) commentCounts[c.post_id] = (commentCounts[c.post_id] ?? 0) + 1;
  }

  return { posts: (posts as Post[]) ?? [], likeCounts, commentCounts };
}

/** Comments for a single post, oldest first. Filters out empty rows. */
export async function loadComments(supabase: SupabaseClient, postId: string): Promise<Comment[]> {
  const { data } = await supabase
    .from("comments")
    .select("*")
    .eq("post_id", postId)
    .order("created_at", { ascending: true });
  return ((data as Comment[]) ?? []).filter((c) => (c.content ?? "").trim().length > 0);
}
