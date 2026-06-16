# Accès Privé

Plateforme privée hybride — feed **style Netflix** (carrousels horizontaux), **chat live** temps réel (style WhatsApp/iMessage), **likes + commentaires** (style Facebook), upload **images / vidéos / PDF**, et un **dashboard admin** sécurisé. UI premium « Apple Vision Pro » : glassmorphism, dark mode, animations spring.

- **Aucun compte visiteur** — chaque visiteur est suivi par un `session_id` auto‑généré.
- **Un seul admin** se connecte (Supabase Auth) pour publier, modérer et voir les stats.

## Stack

- **Next.js 14** (App Router, TypeScript)
- **Supabase** (PostgREST, Realtime, Storage, Auth) — seul backend
- **Tailwind CSS** + **Framer Motion**

## Démarrage

```bash
npm install
cp .env.local.example .env.local   # renseigner les valeurs
npm run dev                        # http://localhost:3000
```

### Variables d'environnement

| Variable | Description |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | URL du projet Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Clé anon (publique) |
| `NEXT_PUBLIC_SUPABASE_MEDIA_BUCKET` | Nom du bucket Storage (`media`) |
| `SUPABASE_SERVICE_ROLE_KEY` | Clé service_role — **serveur uniquement**, jamais exposée au client |

La clé `service_role` est utilisée exclusivement côté serveur (Route Handlers) pour : créer la ligne `sessions` du visiteur, les opérations admin (CRUD posts, upload, modération) et l'upload de fichiers du chat.

## Base de données

Le schéma (`sessions`, `posts`, `comments`, `likes`, `chat_messages`), les politiques RLS, le trigger de comptage des likes, la publication Realtime et le bucket Storage sont décrits dans [`supabase/setup.sql`](supabase/setup.sql) — script **idempotent** à exécuter dans le SQL Editor de Supabase.

### Realtime

L'app fonctionne en temps réel **sans configuration** grâce à Supabase **Broadcast** (chat, likes, commentaires, posts). Exécuter `supabase/setup.sql` active en plus le `postgres_changes` natif (les deux transports sont fusionnés et dédupliqués côté client).

## Rôles & sécurité

| | Visiteur (anon) | Admin (authentifié) |
| --- | --- | --- |
| Voir le feed | ✅ | ✅ |
| Liker / commenter / chatter | ✅ | ✅ |
| Publier / modifier / supprimer un post | ❌ | ✅ |
| Upload média | ❌ | ✅ |
| Modérer commentaires & chat | ❌ | ✅ |
| Statistiques | ❌ | ✅ |

L'espace admin (`/admin`) est protégé par un middleware. Toute écriture privilégiée passe par des Route Handlers qui vérifient l'authentification avant d'utiliser la clé `service_role`.

## Scripts

```bash
npm run dev        # serveur de développement
npm run build      # build de production
npm run start      # serveur de production
npm run lint       # ESLint
npm run typecheck  # tsc --noEmit
```
