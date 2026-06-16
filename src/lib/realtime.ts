"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export type RealtimeEvent = string; // e.g. "comments:insert", "likes:delete"
export type RealtimeListener = (event: RealtimeEvent, row: Record<string, unknown>) => void;

interface Topic {
  channel: RealtimeChannel;
  listeners: Set<RealtimeListener>;
}

const topics = new Map<string, Topic>();

/**
 * A resilient realtime layer combining two transports:
 *  1. Supabase **Broadcast** — works out of the box with the anon key (no DB config).
 *  2. Postgres **CDC** (`postgres_changes`) — activates once the tables are added to
 *     the `supabase_realtime` publication (see supabase/setup.sql).
 *
 * Both feed the same listener set; components de-duplicate rows by `id`.
 */
function ensureTopic(name: string, tables: string[]): Topic {
  const existing = topics.get(name);
  if (existing) return existing;

  const supabase = getSupabaseBrowserClient();
  const listeners = new Set<RealtimeListener>();
  const channel = supabase.channel(`room:${name}`, {
    config: { broadcast: { self: false } },
  });

  for (const table of tables) {
    channel.on(
      "postgres_changes",
      { event: "*", schema: "public", table },
      (payload) => {
        const type = payload.eventType.toLowerCase(); // insert | update | delete
        const row = (type === "delete" ? payload.old : payload.new) as Record<string, unknown>;
        listeners.forEach((l) => l(`${table}:${type}`, row));
      },
    );
  }

  channel.on("broadcast", { event: "change" }, (payload) => {
    const { event, row } = payload.payload as { event: RealtimeEvent; row: Record<string, unknown> };
    listeners.forEach((l) => l(event, row));
  });

  channel.subscribe();

  const topic: Topic = { channel, listeners };
  topics.set(name, topic);
  return topic;
}

export function subscribeRealtime(
  name: string,
  tables: string[],
  listener: RealtimeListener,
): () => void {
  const topic = ensureTopic(name, tables);
  topic.listeners.add(listener);
  return () => {
    topic.listeners.delete(listener);
  };
}

/** Broadcast a change so other connected clients update instantly. */
export async function publishRealtime(
  name: string,
  event: RealtimeEvent,
  row: Record<string, unknown>,
) {
  const topic = ensureTopic(name, []);
  await topic.channel.send({ type: "broadcast", event: "change", payload: { event, row } });
}

export const TOPIC_FEED = "feed";
export const TOPIC_CHAT = "chat";
