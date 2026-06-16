"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { TrashIcon } from "@/components/ui/icons";
import { avatarGradient, initials, timeAgo } from "@/lib/format";
import { publishRealtime, TOPIC_FEED } from "@/lib/realtime";
import type { Comment, Post } from "@/lib/types";

export function CommentsModerator({ posts }: { posts: Post[] }) {
  const supabase = getSupabaseBrowserClient();
  const [comments, setComments] = useState<Comment[]>([]);
  const [loading, setLoading] = useState(true);

  const titleById = useMemo(() => {
    const m = new Map<string, string>();
    posts.forEach((p) => m.set(p.id, p.title));
    return m;
  }, [posts]);

  useEffect(() => {
    let active = true;
    supabase
      .from("comments")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200)
      .then(({ data }) => {
        if (!active) return;
        setComments(((data as Comment[]) ?? []).filter((c) => (c.content ?? "").trim()));
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [supabase]);

  async function remove(c: Comment) {
    const res = await fetch(`/api/admin/comments/${c.id}`, { method: "DELETE" });
    if (res.ok) {
      setComments((prev) => prev.filter((x) => x.id !== c.id));
      void publishRealtime(TOPIC_FEED, "comments:delete", { id: c.id, post_id: c.post_id });
    }
  }

  if (loading) return <div className="glass rounded-3xl p-10 text-center text-sm text-white/50">Chargement…</div>;
  if (comments.length === 0) return <div className="glass rounded-3xl p-10 text-center text-sm text-white/55">Aucun commentaire.</div>;

  return (
    <div className="grid gap-3">
      <AnimatePresence initial={false}>
        {comments.map((c) => (
          <motion.div key={c.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -20 }} className="glass flex items-start gap-3 rounded-3xl p-4">
            <div className={`grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br ${avatarGradient(c.session_id)} text-[11px] font-bold text-white`}>
              {initials(c.session_id)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-xs text-white/45">
                <span className="truncate font-medium text-white/70">{c.post_id ? titleById.get(c.post_id) ?? "Publication" : "—"}</span>
                <span>· {timeAgo(c.created_at)}</span>
              </div>
              <p className="mt-1 break-words text-sm text-white/90">{c.content}</p>
            </div>
            <button onClick={() => remove(c)} aria-label="Supprimer" className="grid h-8 w-8 shrink-0 place-items-center rounded-full glass text-accent-pink hover:bg-white/15 focus-ring">
              <TrashIcon className="h-4 w-4" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
