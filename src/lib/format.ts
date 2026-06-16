export function timeAgo(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "";
  const diff = Math.max(0, Date.now() - then);
  const s = Math.floor(diff / 1000);
  if (s < 60) return "à l'instant";
  const m = Math.floor(s / 60);
  if (m < 60) return `il y a ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `il y a ${h} h`;
  const d = Math.floor(h / 24);
  if (d < 7) return `il y a ${d} j`;
  return new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
}

export function clockTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}

export function detectFileType(mime: string): "image" | "video" | "pdf" | "file" {
  if (mime.startsWith("image/")) return "image";
  if (mime.startsWith("video/")) return "video";
  if (mime === "application/pdf") return "pdf";
  return "file";
}

export function initials(seed: string | null | undefined): string {
  if (!seed) return "•";
  const clean = seed.replace(/[^a-zA-Z0-9]/g, "");
  return (clean.slice(0, 2) || "•").toUpperCase();
}

/** Deterministic gradient per session id for chat/comment avatars. */
export function avatarGradient(seed: string | null | undefined): string {
  const palettes = [
    "from-[#0a84ff] to-[#5e5ce6]",
    "from-[#ff2d55] to-[#ff9f0a]",
    "from-[#bf5af2] to-[#0a84ff]",
    "from-[#30d158] to-[#0a84ff]",
    "from-[#ff9f0a] to-[#ff2d55]",
    "from-[#64d2ff] to-[#bf5af2]",
  ];
  if (!seed) return palettes[0];
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return palettes[h % palettes.length];
}
