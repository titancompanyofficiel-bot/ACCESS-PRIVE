"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { Carousel } from "@/components/feed/Carousel";
import { PostCard } from "@/components/feed/PostCard";
import { PostModal } from "@/components/feed/PostModal";
import { ChartIcon, GridIcon, HeartIcon, SearchIcon, SparkIcon } from "@/components/ui/icons";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { getSessionId } from "@/lib/session";
import { publishRealtime, subscribeRealtime, TOPIC_FEED } from "@/lib/realtime";
import type { FeedData } from "@/lib/data";
import type { Post } from "@/lib/types";

interface Props {
  initial: FeedData;
}

export function FeedClient({ initial }: Props) {
  const supabase = getSupabaseBrowserClient();
  const [posts, setPosts] = useState<Post[]>(initial.posts);
  const [likeCounts, setLikeCounts] = useState<Record<string, number>>(initial.likeCounts);
  const [commentCounts, setCommentCounts] = useState<Record<string, number>>(initial.commentCounts);
  const [myLikes, setMyLikes] = useState<Set<string>>(new Set());
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  const sessionRef = useRef<string | null>(null);
  const processedLikes = useRef<Set<string>>(new Set());
  const processedComments = useRef<Set<string>>(new Set());

  // Initialise visitor session, then load which posts this session has liked.
  useEffect(() => {
    let active = true;
    getSessionId()
      .then(async (id) => {
        if (!active) return;
        sessionRef.current = id;
        setSessionId(id);
        const { data } = await supabase.from("likes").select("post_id").eq("session_id", id);
        if (active && data) setMyLikes(new Set(data.map((r) => r.post_id as string).filter(Boolean)));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [supabase]);

  // Cross-client realtime (broadcast + postgres_changes), de-duplicated by row id.
  useEffect(() => {
    const unsub = subscribeRealtime(
      TOPIC_FEED,
      ["posts", "comments", "likes"],
      (event, row) => {
        const mine = sessionRef.current;
        if (event === "likes:insert") {
          const id = row.id as string;
          if (id && processedLikes.current.has(id)) return;
          if (id) processedLikes.current.add(id);
          if (row.session_id === mine) return;
          bumpLike(row.post_id as string, 1);
        } else if (event === "likes:delete") {
          const id = row.id as string;
          if (id && processedLikes.current.has(`d:${id}`)) return;
          if (id) processedLikes.current.add(`d:${id}`);
          if (row.session_id === mine) return;
          bumpLike(row.post_id as string, -1);
        } else if (event === "comments:insert") {
          const id = row.id as string;
          if (id && processedComments.current.has(id)) return;
          if (id) processedComments.current.add(id);
          if (row.session_id === mine) return;
          if (!((row.content as string) ?? "").trim()) return;
          bumpComment(row.post_id as string, 1);
        } else if (event === "comments:delete") {
          bumpComment(row.post_id as string, -1);
        } else if (event === "posts:insert") {
          setPosts((prev) => (prev.some((p) => p.id === row.id) ? prev : [row as unknown as Post, ...prev]));
        } else if (event === "posts:update") {
          setPosts((prev) => prev.map((p) => (p.id === row.id ? { ...p, ...(row as unknown as Post) } : p)));
        } else if (event === "posts:delete") {
          setPosts((prev) => prev.filter((p) => p.id !== row.id));
        }
      },
    );
    return unsub;
  }, []);

  function bumpLike(postId: string, delta: number) {
    if (!postId) return;
    setLikeCounts((prev) => ({ ...prev, [postId]: Math.max(0, (prev[postId] ?? 0) + delta) }));
  }
  function bumpComment(postId: string, delta: number) {
    if (!postId) return;
    setCommentCounts((prev) => ({ ...prev, [postId]: Math.max(0, (prev[postId] ?? 0) + delta) }));
  }

  const onCommentCountChange = useCallback((postId: string, delta: number) => bumpComment(postId, delta), []);

  async function toggleLike(post: Post) {
    const id = sessionRef.current;
    if (!id) return;
    const already = myLikes.has(post.id);

    if (already) {
      setMyLikes((prev) => {
        const next = new Set(prev);
        next.delete(post.id);
        return next;
      });
      bumpLike(post.id, -1);
      const { data } = await supabase
        .from("likes")
        .delete()
        .eq("post_id", post.id)
        .eq("session_id", id)
        .select("id")
        .maybeSingle();
      const likeId = data?.id as string | undefined;
      if (likeId) processedLikes.current.add(`d:${likeId}`);
      void publishRealtime(TOPIC_FEED, "likes:delete", {
        id: likeId ?? `${post.id}:${id}`,
        post_id: post.id,
        session_id: id,
      });
    } else {
      setMyLikes((prev) => new Set(prev).add(post.id));
      bumpLike(post.id, 1);
      const { data, error } = await supabase
        .from("likes")
        .insert({ post_id: post.id, session_id: id })
        .select("id")
        .maybeSingle();
      if (error) {
        // Unique violation (already liked elsewhere) — reconcile silently.
        return;
      }
      const likeId = data?.id as string | undefined;
      if (likeId) processedLikes.current.add(likeId);
      void publishRealtime(TOPIC_FEED, "likes:insert", {
        id: likeId ?? `${post.id}:${id}`,
        post_id: post.id,
        session_id: id,
      });
    }
  }

  const sections = useMemo(() => buildSections(posts, likeCounts, commentCounts), [posts, likeCounts, commentCounts]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return null;
    return posts.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        (p.description ?? "").toLowerCase().includes(q),
    );
  }, [query, posts]);

  const selectedPost = posts.find((p) => p.id === selected) ?? null;

  return (
    <div className="pb-32">
      <Hero query={query} setQuery={setQuery} totalPosts={posts.length} />

      {posts.length === 0 ? (
        <EmptyState />
      ) : filtered ? (
        <div className="px-5 sm:px-8">
          <h2 className="mb-4 text-lg font-semibold text-white">
            {filtered.length} résultat{filtered.length > 1 ? "s" : ""} pour « {query} »
          </h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {filtered.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                likeCount={likeCounts[post.id] ?? 0}
                commentCount={commentCounts[post.id] ?? 0}
                liked={myLikes.has(post.id)}
                onOpen={() => setSelected(post.id)}
              />
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-10">
          {sections.map((section) => (
            <Carousel key={section.key} title={section.title} icon={section.icon}>
              {section.posts.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  likeCount={likeCounts[post.id] ?? 0}
                  commentCount={commentCounts[post.id] ?? 0}
                  liked={myLikes.has(post.id)}
                  onOpen={() => setSelected(post.id)}
                />
              ))}
            </Carousel>
          ))}
        </div>
      )}

      <AnimatePresence>
        {selectedPost ? (
          <PostModal
            key={selectedPost.id}
            post={selectedPost}
            likeCount={likeCounts[selectedPost.id] ?? 0}
            commentCount={commentCounts[selectedPost.id] ?? 0}
            liked={myLikes.has(selectedPost.id)}
            sessionId={sessionId}
            onClose={() => setSelected(null)}
            onToggleLike={() => toggleLike(selectedPost)}
            onCommentCountChange={onCommentCountChange}
          />
        ) : null}
      </AnimatePresence>
    </div>
  );
}

interface Section {
  key: string;
  title: string;
  icon: React.ReactNode;
  posts: Post[];
}

function buildSections(
  posts: Post[],
  likeCounts: Record<string, number>,
  commentCounts: Record<string, number>,
): Section[] {
  if (posts.length === 0) return [];
  const sections: Section[] = [];

  sections.push({ key: "new", title: "Nouveautés", icon: <SparkIcon className="h-5 w-5" />, posts: posts.slice(0, 18) });

  const popular = [...posts].sort((a, b) => (likeCounts[b.id] ?? 0) - (likeCounts[a.id] ?? 0));
  if (popular.some((p) => (likeCounts[p.id] ?? 0) > 0)) {
    sections.push({ key: "popular", title: "Populaires", icon: <HeartIcon className="h-5 w-5" />, posts: popular.slice(0, 18) });
  }

  const media = posts.filter((p) => p.media_url);
  if (media.length > 0) {
    sections.push({ key: "media", title: "Médias", icon: <GridIcon className="h-5 w-5" />, posts: media.slice(0, 18) });
  }

  const discussed = [...posts]
    .sort((a, b) => (commentCounts[b.id] ?? 0) - (commentCounts[a.id] ?? 0))
    .filter((_, i) => i < 18);
  sections.push({ key: "reco", title: "Recommandés", icon: <ChartIcon className="h-5 w-5" />, posts: discussed });

  return sections;
}

function Hero({ query, setQuery, totalPosts }: { query: string; setQuery: (v: string) => void; totalPosts: number }) {
  return (
    <header className="px-5 pb-8 pt-10 sm:px-8 sm:pt-14">
      <div className="mx-auto max-w-3xl text-center">
        <span className="inline-flex items-center gap-2 rounded-full glass px-4 py-1.5 text-xs font-medium text-white/70">
          <span className="h-1.5 w-1.5 rounded-full bg-[#30d158]" /> {totalPosts} publication{totalPosts > 1 ? "s" : ""} · espace privé
        </span>
        <h1 className="mt-5 bg-gradient-to-b from-white to-white/60 bg-clip-text text-4xl font-bold tracking-tight text-transparent sm:text-6xl">
          Accès Privé
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-balance text-sm text-white/60 sm:text-base">
          Votre feed, vos médias et le chat live — au même endroit, en temps réel.
        </p>
        <div className="mx-auto mt-6 flex max-w-md items-center gap-2 rounded-full glass px-4 py-2.5 focus-within:bg-white/10">
          <SearchIcon className="h-4 w-4 text-white/50" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher une publication…"
            className="w-full bg-transparent text-sm text-white placeholder:text-white/40 focus:outline-none"
          />
        </div>
      </div>
    </header>
  );
}

function EmptyState() {
  return (
    <div className="mx-auto mt-10 max-w-md px-6 text-center">
      <div className="glass rounded-4xl p-10">
        <SparkIcon className="mx-auto h-10 w-10 text-accent" />
        <h2 className="mt-4 text-lg font-semibold text-white">Bientôt du contenu</h2>
        <p className="mt-2 text-sm text-white/60">
          Aucune publication pour le moment. L&apos;administrateur ajoutera bientôt des médias.
        </p>
      </div>
    </div>
  );
}
