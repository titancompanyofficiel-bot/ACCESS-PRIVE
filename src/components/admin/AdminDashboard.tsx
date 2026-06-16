"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { motion } from "framer-motion";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { ChartIcon, ChatIcon, CommentIcon, GridIcon, HeartIcon, LogoutIcon } from "@/components/ui/icons";
import { PostsManager } from "@/components/admin/PostsManager";
import { CommentsModerator } from "@/components/admin/CommentsModerator";
import { ChatMonitor } from "@/components/admin/ChatMonitor";
import type { Post } from "@/lib/types";

type Tab = "stats" | "posts" | "comments" | "chat";

interface Stats {
  posts: number;
  comments: number;
  likes: number;
  messages: number;
  sessions: number;
}

interface Props {
  email: string;
  initialPosts: Post[];
  likeCounts: Record<string, number>;
  commentCounts: Record<string, number>;
}

const TABS: { id: Tab; label: string; icon: React.ReactNode }[] = [
  { id: "stats", label: "Statistiques", icon: <ChartIcon className="h-4 w-4" /> },
  { id: "posts", label: "Publications", icon: <GridIcon className="h-4 w-4" /> },
  { id: "comments", label: "Commentaires", icon: <CommentIcon className="h-4 w-4" /> },
  { id: "chat", label: "Chat live", icon: <ChatIcon className="h-4 w-4" /> },
];

export function AdminDashboard({ email, initialPosts, likeCounts, commentCounts }: Props) {
  const supabase = getSupabaseBrowserClient();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("stats");

  async function logout() {
    await supabase.auth.signOut();
    router.replace("/admin/login");
    router.refresh();
  }

  return (
    <main className="mx-auto min-h-screen max-w-6xl px-5 py-6 sm:px-8">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Tableau de bord</h1>
          <p className="text-sm text-white/55">Connecté · {email}</p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/" className="rounded-full glass px-4 py-2 text-sm text-white/75 transition hover:bg-white/15 focus-ring">
            Voir le site
          </Link>
          <button onClick={logout} className="flex items-center gap-1.5 rounded-full glass px-4 py-2 text-sm text-white/75 transition hover:bg-white/15 focus-ring">
            <LogoutIcon className="h-4 w-4" /> Déconnexion
          </button>
        </div>
      </header>

      <div className="no-scrollbar mb-6 flex gap-2 overflow-x-auto">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition focus-ring ${
              tab === t.id ? "bg-accent text-white" : "glass text-white/70 hover:bg-white/15"
            }`}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>

      {tab === "stats" ? <StatsPanel /> : null}
      {tab === "posts" ? <PostsManager initialPosts={initialPosts} likeCounts={likeCounts} commentCounts={commentCounts} /> : null}
      {tab === "comments" ? <CommentsModerator posts={initialPosts} /> : null}
      {tab === "chat" ? <ChatMonitor /> : null}
    </main>
  );
}

function StatsPanel() {
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    fetch("/api/admin/stats")
      .then((r) => r.json())
      .then((d) => setStats(d))
      .catch(() => {});
  }, []);

  const cards = [
    { label: "Publications", value: stats?.posts, icon: <GridIcon className="h-5 w-5" />, tint: "from-[#0a84ff]/30" },
    { label: "Likes", value: stats?.likes, icon: <HeartIcon className="h-5 w-5" />, tint: "from-[#ff2d55]/30" },
    { label: "Commentaires", value: stats?.comments, icon: <CommentIcon className="h-5 w-5" />, tint: "from-[#bf5af2]/30" },
    { label: "Messages chat", value: stats?.messages, icon: <ChatIcon className="h-5 w-5" />, tint: "from-[#30d158]/30" },
    { label: "Visiteurs (sessions)", value: stats?.sessions, icon: <ChartIcon className="h-5 w-5" />, tint: "from-[#ff9f0a]/30" },
  ];

  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
      {cards.map((c, i) => (
        <motion.div
          key={c.label}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: i * 0.05 }}
          className={`glass overflow-hidden rounded-3xl bg-gradient-to-br ${c.tint} to-transparent p-5`}
        >
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/10 text-white">{c.icon}</span>
          <p className="mt-4 text-3xl font-bold text-white">{c.value ?? "—"}</p>
          <p className="text-xs text-white/60">{c.label}</p>
        </motion.div>
      ))}
    </div>
  );
}
