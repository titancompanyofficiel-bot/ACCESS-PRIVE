"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { motion } from "framer-motion";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { LockIcon } from "@/components/ui/icons";

function LoginForm() {
  const supabase = getSupabaseBrowserClient();
  const router = useRouter();
  const params = useSearchParams();
  const redirect = params.get("redirect") || "/admin";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const { error: authError } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (authError) {
      setError("Identifiants invalides.");
      return;
    }
    router.replace(redirect);
    router.refresh();
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-6">
      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: "spring", stiffness: 280, damping: 26 }}
        className="glass-strong w-full max-w-sm rounded-[32px] p-8 shadow-glass"
      >
        <div className="mb-6 text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-accent to-accent-violet text-white">
            <LockIcon className="h-6 w-6" />
          </span>
          <h1 className="mt-4 text-xl font-semibold text-white">Espace administrateur</h1>
          <p className="mt-1 text-sm text-white/55">Connexion réservée à l&apos;administrateur</p>
        </div>

        <form onSubmit={onSubmit} className="space-y-3">
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email"
            className="w-full rounded-2xl bg-white/[0.07] px-4 py-3 text-sm text-white placeholder:text-white/40 focus-ring"
          />
          <input
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Mot de passe"
            className="w-full rounded-2xl bg-white/[0.07] px-4 py-3 text-sm text-white placeholder:text-white/40 focus-ring"
          />
          {error ? <p className="text-sm text-accent-pink">{error}</p> : null}
          <motion.button
            type="submit"
            disabled={loading}
            whileTap={{ scale: 0.97 }}
            className="w-full rounded-2xl bg-accent py-3 text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-50 focus-ring"
          >
            {loading ? "Connexion…" : "Se connecter"}
          </motion.button>
        </form>

        <Link href="/" className="mt-5 block text-center text-xs text-white/50 hover:text-white/80">
          ← Retour au site
        </Link>
      </motion.div>
    </main>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}
