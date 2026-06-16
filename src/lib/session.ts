"use client";

const STORAGE_KEY = "ap_session_id";

let inflight: Promise<string> | null = null;

function readStored(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeStored(id: string) {
  try {
    localStorage.setItem(STORAGE_KEY, id);
  } catch {
    /* ignore */
  }
}

/**
 * Returns the visitor session_id, creating one server-side (with IP + user agent)
 * if needed. The id is persisted in localStorage. A session row MUST exist in the
 * `sessions` table because comments/likes/chat reference it via a foreign key.
 */
export async function getSessionId(): Promise<string> {
  if (inflight) return inflight;

  inflight = (async () => {
    const existing = readStored();
    const res = await fetch("/api/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ session_id: existing }),
    });
    if (!res.ok) {
      // Fallback: keep any existing id so the UI still works for reads.
      if (existing) return existing;
      throw new Error("Could not initialise session");
    }
    const data = (await res.json()) as { session_id: string };
    writeStored(data.session_id);
    return data.session_id;
  })();

  try {
    return await inflight;
  } finally {
    inflight = null;
  }
}
