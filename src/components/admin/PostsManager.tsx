"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { MediaPreview } from "@/components/ui/MediaPreview";
import { CloseIcon, CommentIcon, HeartIcon, PlusIcon, TrashIcon } from "@/components/ui/icons";
import { publishRealtime, TOPIC_FEED } from "@/lib/realtime";
import type { MediaType, Post } from "@/lib/types";

interface Props {
  initialPosts: Post[];
  likeCounts: Record<string, number>;
  commentCounts: Record<string, number>;
}

export function PostsManager({ initialPosts, likeCounts, commentCounts }: Props) {
  const [posts, setPosts] = useState<Post[]>(initialPosts);
  const [editing, setEditing] = useState<Post | null>(null);
  const [creating, setCreating] = useState(false);

  function upsert(post: Post) {
    setPosts((prev) => {
      const exists = prev.some((p) => p.id === post.id);
      return exists ? prev.map((p) => (p.id === post.id ? post : p)) : [post, ...prev];
    });
  }

  async function remove(post: Post) {
    if (!confirm(`Supprimer « ${post.title} » ?`)) return;
    const res = await fetch(`/api/admin/posts/${post.id}`, { method: "DELETE" });
    if (res.ok) {
      setPosts((prev) => prev.filter((p) => p.id !== post.id));
      void publishRealtime(TOPIC_FEED, "posts:delete", { id: post.id });
    }
  }

  return (
    <div>
      <div className="mb-4 flex justify-end">
        <button
          onClick={() => setCreating(true)}
          className="flex items-center gap-2 rounded-full bg-accent px-4 py-2 text-sm font-semibold text-white transition hover:brightness-110 focus-ring"
        >
          <PlusIcon className="h-4 w-4" /> Nouvelle publication
        </button>
      </div>

      {posts.length === 0 ? (
        <div className="glass rounded-3xl p-10 text-center text-sm text-white/55">Aucune publication. Créez la première.</div>
      ) : (
        <div className="grid gap-3">
          {posts.map((post) => (
            <motion.div key={post.id} layout className="glass flex items-center gap-4 rounded-3xl p-3">
              <div className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl">
                <MediaPreview url={post.media_url} type={post.media_type} title={post.title} variant="card" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-white">{post.title}</p>
                <p className="truncate text-xs text-white/50">{post.description || "Sans description"}</p>
                <div className="mt-1 flex gap-3 text-[11px] text-white/45">
                  <span className="flex items-center gap-1"><HeartIcon className="h-3 w-3" />{likeCounts[post.id] ?? 0}</span>
                  <span className="flex items-center gap-1"><CommentIcon className="h-3 w-3" />{commentCounts[post.id] ?? 0}</span>
                </div>
              </div>
              <div className="flex shrink-0 gap-2">
                <button onClick={() => setEditing(post)} className="rounded-full glass px-3 py-1.5 text-xs text-white/75 hover:bg-white/15 focus-ring">
                  Modifier
                </button>
                <button onClick={() => remove(post)} aria-label="Supprimer" className="grid h-8 w-8 place-items-center rounded-full glass text-accent-pink hover:bg-white/15 focus-ring">
                  <TrashIcon className="h-4 w-4" />
                </button>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      <AnimatePresence>
        {creating || editing ? (
          <PostForm
            post={editing}
            onClose={() => {
              setCreating(false);
              setEditing(null);
            }}
            onSaved={(post, isNew) => {
              upsert(post);
              void publishRealtime(TOPIC_FEED, isNew ? "posts:insert" : "posts:update", post as unknown as Record<string, unknown>);
              setCreating(false);
              setEditing(null);
            }}
          />
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function PostForm({ post, onClose, onSaved }: { post: Post | null; onClose: () => void; onSaved: (post: Post, isNew: boolean) => void }) {
  const [title, setTitle] = useState(post?.title ?? "");
  const [description, setDescription] = useState(post?.description ?? "");
  const [mediaUrl, setMediaUrl] = useState(post?.media_url ?? "");
  const [mediaType, setMediaType] = useState<MediaType | "">(post?.media_type ?? "");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload(file: File) {
    setUploading(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/admin/upload", { method: "POST", body: form });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Échec de l'upload.");
        return;
      }
      setMediaUrl(json.url);
      setMediaType(json.media_type);
    } finally {
      setUploading(false);
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setError("Le titre est requis.");
      return;
    }
    setSaving(true);
    setError(null);
    const body = { title, description, media_url: mediaUrl, media_type: mediaType || null };
    const res = post
      ? await fetch(`/api/admin/posts/${post.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      : await fetch("/api/admin/posts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const json = await res.json();
    setSaving(false);
    if (!res.ok) {
      setError(json.error ?? "Échec de l'enregistrement.");
      return;
    }
    onSaved(json.post as Post, !post);
  }

  return (
    <motion.div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <button type="button" aria-label="Fermer" onClick={onClose} className="absolute inset-0 bg-black/60 backdrop-blur-xl" />
      <motion.form
        onSubmit={save}
        initial={{ y: 50, scale: 0.97, opacity: 0 }}
        animate={{ y: 0, scale: 1, opacity: 1 }}
        exit={{ y: 40, opacity: 0 }}
        transition={{ type: "spring", stiffness: 320, damping: 30 }}
        className="glass-strong relative z-10 max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-[32px] p-6 shadow-glass sm:rounded-[32px]"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">{post ? "Modifier" : "Nouvelle"} publication</h2>
          <button type="button" onClick={onClose} aria-label="Fermer" className="grid h-8 w-8 place-items-center rounded-full glass text-white/70 hover:bg-white/15 focus-ring">
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3">
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Titre" className="w-full rounded-2xl bg-white/[0.07] px-4 py-3 text-sm text-white placeholder:text-white/40 focus-ring" />
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description" rows={3} className="w-full resize-none rounded-2xl bg-white/[0.07] px-4 py-3 text-sm text-white placeholder:text-white/40 focus-ring" />

          <div className="rounded-2xl border border-dashed border-white/15 p-4">
            {mediaUrl ? (
              <div className="mb-3 h-40 overflow-hidden rounded-xl">
                <MediaPreview url={mediaUrl} type={(mediaType || null) as MediaType | null} title={title} variant="full" />
              </div>
            ) : null}
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-white/[0.07] px-4 py-3 text-sm text-white/80 transition hover:bg-white/12">
              {uploading ? "Téléversement…" : mediaUrl ? "Remplacer le média" : "Téléverser image / vidéo / PDF"}
              <input
                type="file"
                accept="image/*,video/*,application/pdf"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void upload(f);
                }}
              />
            </label>
            <input value={mediaUrl} onChange={(e) => setMediaUrl(e.target.value)} placeholder="… ou collez une URL de média" className="mt-2 w-full rounded-xl bg-white/[0.05] px-3 py-2 text-xs text-white placeholder:text-white/35 focus-ring" />
            {mediaUrl ? (
              <div className="mt-2 flex gap-2">
                {(["image", "video", "pdf"] as MediaType[]).map((t) => (
                  <button key={t} type="button" onClick={() => setMediaType(t)} className={`rounded-full px-3 py-1 text-xs capitalize transition ${mediaType === t ? "bg-accent text-white" : "glass text-white/60"}`}>
                    {t}
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          {error ? <p className="text-sm text-accent-pink">{error}</p> : null}
        </div>

        <div className="mt-5 flex gap-3">
          <button type="button" onClick={onClose} className="flex-1 rounded-2xl glass py-3 text-sm font-medium text-white/75 hover:bg-white/15 focus-ring">
            Annuler
          </button>
          <button type="submit" disabled={saving || uploading} className="flex-1 rounded-2xl bg-accent py-3 text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-50 focus-ring">
            {saving ? "Enregistrement…" : post ? "Enregistrer" : "Publier"}
          </button>
        </div>
      </motion.form>
    </motion.div>
  );
}
