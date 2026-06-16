"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { MediaPreview } from "@/components/ui/MediaPreview";
import { CloseIcon, CommentIcon, HeartIcon, SendIcon } from "@/components/ui/icons";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { loadComments } from "@/lib/data";
import { avatarGradient, initials, timeAgo } from "@/lib/format";
import { publishRealtime, subscribeRealtime, TOPIC_FEED } from "@/lib/realtime";
import type { Comment, Post } from "@/lib/types";

interface Props {
  post: Post;
  likeCount: number;
  commentCount: number;
  liked: boolean;
  sessionId: string | null;
  onClose: () => void;
  onToggleLike: () => void;
  onCommentCountChange: (postId: string, delta: number) => void;
}

const COMMENT_COOLDOWN_MS = 4000;

export function PostModal({
  post,
  likeCount,
  commentCount,
  liked,
  sessionId,
  onClose,
  onToggleLike,
  onCommentCountChange,
}: Props) {
  const supabase = getSupabaseBrowserClient();
  const [comments, setComments] = useState<Comment[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lastSentRef = useRef(0);
  const listEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    loadComments(supabase, post.id).then((rows) => {
      if (active) setComments(rows);
    });
    return () => {
      active = false;
    };
  }, [supabase, post.id]);

  useEffect(() => {
    const unsub = subscribeRealtime(TOPIC_FEED, ["comments"], (event, row) => {
      if (row.post_id !== post.id) return;
      if (event === "comments:insert") {
        const c = row as unknown as Comment;
        if (!(c.content ?? "").trim()) return;
        setComments((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
      } else if (event === "comments:delete") {
        setComments((prev) => prev.filter((x) => x.id !== row.id));
      }
    });
    return unsub;
  }, [post.id]);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [comments.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function submitComment(e: React.FormEvent) {
    e.preventDefault();
    const content = draft.trim();
    if (!content || sending) return;
    if (!sessionId) {
      setError("Session en cours d'initialisation, réessayez.");
      return;
    }
    if (Date.now() - lastSentRef.current < COMMENT_COOLDOWN_MS) {
      setError("Doucement — patientez quelques secondes.");
      return;
    }
    if (content.length > 600) {
      setError("Commentaire trop long (600 caractères max).");
      return;
    }

    setSending(true);
    setError(null);
    const { data, error: insErr } = await supabase
      .from("comments")
      .insert({ post_id: post.id, session_id: sessionId, content })
      .select("*")
      .single();
    setSending(false);

    if (insErr || !data) {
      setError("Échec de l'envoi. Réessayez.");
      return;
    }
    lastSentRef.current = Date.now();
    setDraft("");
    const c = data as Comment;
    setComments((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
    onCommentCountChange(post.id, 1);
    void publishRealtime(TOPIC_FEED, "comments:insert", c as unknown as Record<string, unknown>);
  }

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <button
        type="button"
        aria-label="Fermer"
        onClick={onClose}
        className="absolute inset-0 bg-black/60 backdrop-blur-xl"
      />
      <motion.div
        role="dialog"
        aria-modal="true"
        initial={{ y: 60, scale: 0.96, opacity: 0 }}
        animate={{ y: 0, scale: 1, opacity: 1 }}
        exit={{ y: 40, scale: 0.97, opacity: 0 }}
        transition={{ type: "spring", stiffness: 320, damping: 30 }}
        className="glass-strong relative z-10 flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-t-[34px] shadow-glass sm:max-h-[88vh] sm:flex-row sm:rounded-[34px]"
      >
        <div className="relative w-full bg-black/40 sm:w-[58%]">
          <div className="aspect-video h-full max-h-[44vh] w-full sm:max-h-none sm:aspect-auto sm:h-full">
            <MediaPreview url={post.media_url} type={post.media_type} title={post.title} variant="full" className="h-full w-full" />
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="absolute right-4 top-4 grid h-9 w-9 place-items-center rounded-full bg-black/40 text-white backdrop-blur-md transition hover:bg-black/60 focus-ring sm:hidden"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>

        <div className="flex min-h-0 w-full flex-col sm:w-[42%]">
          <div className="flex items-start justify-between gap-3 border-b border-white/10 p-5">
            <div>
              <h2 className="text-xl font-semibold leading-tight text-white">{post.title}</h2>
              {post.description ? (
                <p className="mt-1.5 text-sm leading-relaxed text-white/70">{post.description}</p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer"
              className="hidden h-9 w-9 shrink-0 place-items-center rounded-full glass text-white/80 transition hover:bg-white/15 focus-ring sm:grid"
            >
              <CloseIcon className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center gap-3 border-b border-white/10 px-5 py-3">
            <motion.button
              type="button"
              onClick={onToggleLike}
              whileTap={{ scale: 0.85 }}
              className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition focus-ring ${
                liked ? "bg-accent-pink/20 text-accent-pink" : "glass text-white/85 hover:bg-white/15"
              }`}
            >
              <HeartIcon filled={liked} className="h-4 w-4" />
              {likeCount}
            </motion.button>
            <span className="flex items-center gap-2 rounded-full glass px-4 py-2 text-sm text-white/85">
              <CommentIcon className="h-4 w-4" />
              {commentCount}
            </span>
          </div>

          <div className="no-scrollbar flex-1 space-y-3 overflow-y-auto p-5">
            {comments.length === 0 ? (
              <p className="py-8 text-center text-sm text-white/45">
                Aucun commentaire. Soyez le premier ✨
              </p>
            ) : (
              <AnimatePresence initial={false}>
                {comments.map((c) => (
                  <motion.div
                    key={c.id}
                    layout
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="flex gap-3"
                  >
                    <div className={`grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gradient-to-br ${avatarGradient(c.session_id)} text-[11px] font-bold text-white`}>
                      {initials(c.session_id)}
                    </div>
                    <div className="min-w-0 flex-1 rounded-2xl rounded-tl-md bg-white/[0.06] px-3.5 py-2">
                      <div className="mb-0.5 flex items-center gap-2">
                        <span className="text-xs font-semibold text-white/80">Visiteur</span>
                        <span className="text-[10px] text-white/40">{timeAgo(c.created_at)}</span>
                      </div>
                      <p className="break-words text-sm text-white/90">{c.content}</p>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            )}
            <div ref={listEndRef} />
          </div>

          <form onSubmit={submitComment} className="border-t border-white/10 p-4">
            {error ? <p className="mb-2 text-xs text-accent-pink">{error}</p> : null}
            <div className="flex items-center gap-2">
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Ajouter un commentaire…"
                maxLength={600}
                className="min-w-0 flex-1 rounded-full bg-white/[0.07] px-4 py-2.5 text-sm text-white placeholder:text-white/40 focus-ring"
              />
              <motion.button
                type="submit"
                disabled={sending || !draft.trim()}
                whileTap={{ scale: 0.9 }}
                className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent text-white transition hover:brightness-110 disabled:opacity-40 focus-ring"
                aria-label="Envoyer"
              >
                <SendIcon className="h-4 w-4" />
              </motion.button>
            </div>
          </form>
        </div>
      </motion.div>
    </motion.div>
  );
}
