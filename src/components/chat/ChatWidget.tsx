"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChatIcon, CloseIcon, ImageIcon, PdfIcon, SendIcon } from "@/components/ui/icons";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { getSessionId } from "@/lib/session";
import { publishRealtime, subscribeRealtime, TOPIC_CHAT } from "@/lib/realtime";
import { avatarGradient, clockTime, initials } from "@/lib/format";
import type { ChatMessage } from "@/lib/types";

const SEND_COOLDOWN_MS = 1200;

export function ChatWidget() {
  const supabase = getSupabaseBrowserClient();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sessionRef = useRef<string | null>(null);
  const lastSentRef = useRef(0);
  const endRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    getSessionId()
      .then((id) => {
        sessionRef.current = id;
        setSessionId(id);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    supabase
      .from("chat_messages")
      .select("*")
      .order("created_at", { ascending: true })
      .limit(80)
      .then(({ data }) => {
        if (active && data) setMessages((data as ChatMessage[]).filter(isVisible));
      });
    return () => {
      active = false;
    };
  }, [supabase]);

  useEffect(() => {
    const unsub = subscribeRealtime(TOPIC_CHAT, ["chat_messages"], (event, row) => {
      if (event === "chat_messages:insert") {
        const m = row as unknown as ChatMessage;
        if (!isVisible(m)) return;
        setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
      } else if (event === "chat_messages:delete") {
        setMessages((prev) => prev.filter((x) => x.id !== row.id));
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, open]);

  async function persist(payload: { message?: string | null; file_url?: string | null; file_type?: string | null }) {
    const id = sessionRef.current;
    if (!id) return;
    const { data, error: insErr } = await supabase
      .from("chat_messages")
      .insert({ session_id: id, message: payload.message ?? null, file_url: payload.file_url ?? null, file_type: payload.file_type ?? null })
      .select("*")
      .single();
    if (insErr || !data) {
      setError("Échec de l'envoi.");
      return;
    }
    const m = data as ChatMessage;
    setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
    void publishRealtime(TOPIC_CHAT, "chat_messages:insert", m as unknown as Record<string, unknown>);
  }

  async function sendText(e: React.FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    if (!sessionRef.current) {
      setError("Session en cours…");
      return;
    }
    if (Date.now() - lastSentRef.current < SEND_COOLDOWN_MS) return;
    if (text.length > 1000) {
      setError("Message trop long.");
      return;
    }
    lastSentRef.current = Date.now();
    setDraft("");
    setError(null);
    await persist({ message: text });
  }

  async function sendFile(file: File) {
    const id = sessionRef.current;
    if (!id) return;
    setUploading(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("session_id", id);
      const res = await fetch("/api/chat/upload", { method: "POST", body: form });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Échec de l'upload.");
        return;
      }
      await persist({ file_url: json.url, file_type: json.file_type });
    } catch {
      setError("Échec de l'upload.");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <>
      <motion.button
        type="button"
        onClick={() => setOpen((v) => !v)}
        whileTap={{ scale: 0.9 }}
        whileHover={{ scale: 1.05 }}
        className="fixed bottom-6 right-6 z-40 grid h-14 w-14 place-items-center rounded-full bg-accent text-white shadow-glow focus-ring"
        aria-label="Ouvrir le chat"
      >
        <AnimatePresence mode="wait" initial={false}>
          {open ? (
            <motion.span key="x" initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: 90, opacity: 0 }}>
              <CloseIcon className="h-6 w-6" />
            </motion.span>
          ) : (
            <motion.span key="c" initial={{ rotate: 90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: -90, opacity: 0 }}>
              <ChatIcon className="h-6 w-6" />
            </motion.span>
          )}
        </AnimatePresence>
      </motion.button>

      <AnimatePresence>
        {open ? (
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 320, damping: 30 }}
            className="glass-strong fixed bottom-24 right-4 z-40 flex h-[72vh] max-h-[620px] w-[calc(100vw-2rem)] max-w-[400px] flex-col overflow-hidden rounded-[28px] shadow-glass"
          >
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
              <div>
                <h3 className="text-base font-semibold text-white">Chat live</h3>
                <p className="flex items-center gap-1.5 text-xs text-white/50">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#30d158]" /> en temps réel · anonyme
                </p>
              </div>
              <button type="button" onClick={() => setOpen(false)} aria-label="Fermer" className="grid h-8 w-8 place-items-center rounded-full glass text-white/70 hover:bg-white/15 focus-ring">
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>

            <div className="no-scrollbar flex-1 space-y-3 overflow-y-auto p-4">
              {messages.length === 0 ? (
                <p className="py-10 text-center text-sm text-white/40">Démarrez la conversation 💬</p>
              ) : (
                messages.map((m) => <Bubble key={m.id} m={m} mine={m.session_id === sessionId} />)
              )}
              <div ref={endRef} />
            </div>

            <div className="border-t border-white/10 p-3">
              {error ? <p className="mb-2 px-1 text-xs text-accent-pink">{error}</p> : null}
              <form onSubmit={sendText} className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  disabled={uploading}
                  aria-label="Joindre un fichier"
                  className="grid h-10 w-10 shrink-0 place-items-center rounded-full glass text-white/70 transition hover:bg-white/15 disabled:opacity-50 focus-ring"
                >
                  {uploading ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" /> : <ImageIcon className="h-5 w-5" />}
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*,video/*,application/pdf"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void sendFile(f);
                  }}
                />
                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Votre message…"
                  maxLength={1000}
                  className="min-w-0 flex-1 rounded-full bg-white/[0.07] px-4 py-2.5 text-sm text-white placeholder:text-white/40 focus-ring"
                />
                <motion.button
                  type="submit"
                  whileTap={{ scale: 0.9 }}
                  disabled={!draft.trim()}
                  aria-label="Envoyer"
                  className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent text-white transition hover:brightness-110 disabled:opacity-40 focus-ring"
                >
                  <SendIcon className="h-4 w-4" />
                </motion.button>
              </form>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}

function isVisible(m: ChatMessage): boolean {
  return Boolean((m.message ?? "").trim() || m.file_url);
}

function Bubble({ m, mine }: { m: ChatMessage; mine: boolean }) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className={`flex items-end gap-2 ${mine ? "flex-row-reverse" : ""}`}
    >
      {!mine ? (
        <div className={`grid h-7 w-7 shrink-0 place-items-center rounded-full bg-gradient-to-br ${avatarGradient(m.session_id)} text-[10px] font-bold text-white`}>
          {initials(m.session_id)}
        </div>
      ) : null}
      <div className={`max-w-[75%] rounded-2xl px-3.5 py-2 text-sm ${mine ? "rounded-br-md bg-accent text-white" : "rounded-bl-md bg-white/[0.08] text-white/90"}`}>
        {m.file_url ? <ChatFile url={m.file_url} type={m.file_type} /> : null}
        {m.message ? <p className="break-words">{m.message}</p> : null}
        <span className={`mt-1 block text-[10px] ${mine ? "text-white/70" : "text-white/40"}`}>{clockTime(m.created_at)}</span>
      </div>
    </motion.div>
  );
}

function ChatFile({ url, type }: { url: string; type: string | null }) {
  const t = type ?? "";
  if (t.startsWith("image/")) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt="pièce jointe" className="mb-1 max-h-52 w-full rounded-xl object-cover" />;
  }
  if (t.startsWith("video/")) {
    return <video src={url} controls className="mb-1 max-h-52 w-full rounded-xl" />;
  }
  return (
    <a href={url} target="_blank" rel="noreferrer" className="mb-1 flex items-center gap-2 rounded-xl bg-black/20 px-3 py-2 text-xs underline">
      <PdfIcon className="h-4 w-4" /> Ouvrir le document
    </a>
  );
}
