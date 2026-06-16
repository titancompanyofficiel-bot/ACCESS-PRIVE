import Link from "next/link";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { loadFeed } from "@/lib/data";
import { FeedClient } from "@/components/feed/FeedClient";
import { ChatWidget } from "@/components/chat/ChatWidget";
import { LockIcon } from "@/components/ui/icons";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const supabase = getSupabaseServerClient();
  const feed = await loadFeed(supabase);

  return (
    <main className="min-h-screen">
      <nav className="sticky top-0 z-30 flex items-center justify-between px-5 py-3 sm:px-8">
        <Link href="/" className="flex items-center gap-2 text-sm font-semibold tracking-tight text-white">
          <span className="grid h-7 w-7 place-items-center rounded-xl bg-gradient-to-br from-accent to-accent-violet text-xs font-bold">AP</span>
          Accès Privé
        </Link>
        <Link
          href="/admin"
          className="flex items-center gap-1.5 rounded-full glass px-3.5 py-1.5 text-xs font-medium text-white/70 transition hover:bg-white/15 focus-ring"
        >
          <LockIcon className="h-3.5 w-3.5" /> Admin
        </Link>
      </nav>

      <FeedClient initial={feed} />
      <ChatWidget />
    </main>
  );
}
