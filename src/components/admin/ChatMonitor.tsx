"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { PdfIcon, TrashIcon } from "@/components/ui/icons";
import { avatarGradient, clockTime, initials } from "@/lib/format";
import { publishRealtime, subscribeRealtime, TOPIC_CHAT } from "@/lib/realtime";
import type { ChatMessage } from "@/lib/types";

export function ChatMonitor() {
  const supabase = getSupabaseBrowserClient();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    supabase
      .from("chat_messages")
      .select("*")
      .order("created_at", { ascending: true })
      .limit(200)
      .then(({ data }) => {
        if (!active) return;
        setMessages((data as ChatMessage[]) ?? []);
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [supabase]);

  useEffect(() => {
    const unsub = subscribeRealtime(TOPIC_CHAT, ["chat_messages"], (event, row) => {
      if (event === "chat_messages:insert") {
        const m = row as unknown as ChatMessage;
        setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
      } else if (event === "chat_messages:delete") {
        setMessages((prev) => prev.filter((x) => x.id !== row.id));
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  async function remove(m: ChatMessage) {
    const res = await fetch(`/api/admin/chat/${m.id}`, { method: "DELETE" });
    if (res.ok) {
      setMessages((prev) => prev.filter((x) => x.id !== m.id));
      void publishRealtime(TOPIC_CHAT, "chat_messages:delete", { id: m.id });
    }
  }

  if (loading) return <div className="glass rounded-3xl p-10 text-center text-sm text-white/50">Chargement…</div>;

  return (
    <div className="glass flex h-[68vh] flex-col rounded-3xl p-4">
      <div className="mb-3 flex items-center gap-2 px-1 text-sm text-white/60">
        <span className="h-1.5 w-1.5 rounded-full bg-[#30d158]" /> Flux en temps réel · {messages.length} messages
      </div>
      <div className="no-scrollbar flex-1 space-y-2 overflow-y-auto">
        {messages.length === 0 ? (
          <p className="py-10 text-center text-sm text-white/40">Aucun message.</p>
        ) : (
          <AnimatePresence initial={false}>
            {messages.map((m) => (
              <motion.div key={m.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -16 }} className="flex items-start gap-3 rounded-2xl bg-white/[0.04] p-3">
                <div className={`grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gradient-to-br ${avatarGradient(m.session_id)} text-[10px] font-bold text-white`}>
                  {initials(m.session_id)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-[11px] text-white/40">
                    <span className="font-mono">{(m.session_id ?? "anon").slice(0, 8)}</span>
                    <span>· {clockTime(m.created_at)}</span>
                  </div>
                  {m.message ? <p className="break-words text-sm text-white/90">{m.message}</p> : null}
                  {m.file_url ? (
                    <a href={m.file_url} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1.5 text-xs text-accent underline">
                      <PdfIcon className="h-3.5 w-3.5" /> Pièce jointe
                    </a>
                  ) : null}
                </div>
                <button onClick={() => remove(m)} aria-label="Supprimer" className="grid h-7 w-7 shrink-0 place-items-center rounded-full glass text-accent-pink hover:bg-white/15 focus-ring">
                  <TrashIcon className="h-3.5 w-3.5" />
                </button>
              </motion.div>
            ))}
          </AnimatePresence>
        )}
        <div ref={endRef} />
      </div>
    </div>
  );
}
