# CLAUDE.md

Guidance for working in this repo. Keep this file in sync as the project evolves — update it when a phase in the migration plan lands, don't let it go stale.

## Stack

- Next.js 16 (App Router), React 19, TypeScript.
- Package manager: **pnpm** — always use `pnpm`, not `npm`/`yarn` (there's a committed `pnpm-lock.yaml`).
- Tailwind CSS v4, configured **CSS-first** (`@import 'tailwindcss'` in `app/global.css`) — there is intentionally no `tailwind.config.js`.
- shadcn/ui installed with the Radix base + Nova (Lucide/Geist) preset. Components live in `components/ui/`. Note the generated `cn()` helper (`lib/utils.ts`) re-exports from the `cn` npm package, not a hand-rolled `clsx`+`tailwind-merge` combo — that's this shadcn CLI generation's convention, not a mistake.
- ESLint uses **flat config** (`eslint.config.mjs`), importing `eslint-config-next/core-web-vitals` and `eslint-config-next/typescript` directly as native flat-config arrays. Do not route this through `@eslint/eslintrc`'s `FlatCompat` — on this ESLint 10 + eslint-config-next 16 combination that throws `Converting circular structure to JSON` because `eslint-plugin-react`'s flat config object is self-referential and the legacy validator can't serialize it for an error message. Import the flat exports directly instead.
- `next lint` **does not exist** in Next.js 16 (removed from the CLI) — the `lint` script runs `eslint .` directly.
- The `middleware.ts` convention was renamed to **`proxy.ts`** in Next.js 16 (same behavior, export a function named `proxy` instead of `middleware`). The root `proxy.ts` here protects `/admin/*` via Supabase session + `ADMIN_EMAIL` allow-list (see `lib/supabase/middleware.ts`).
- `lucide-react`'s current major version dropped brand/logo icons (no `Github`, `Twitter`, etc.) — only generic icons remain. Use a generic icon (e.g. `LogIn`) instead.
- **Node version: 24.x (see `.nvmrc`), not 20.** Vitest 5's worker pool imports `undici` internally, which crashes (`Cannot read properties of undefined (reading 'bind')` in its decompress interceptor) on Node 20 — confirmed fixed by switching to Node 24. Supabase's client libraries also warn Node ≤20 support is being dropped. If `pnpm test` fails with that exact undici error, you're on the wrong Node version — check `node --version` against `.nvmrc`.
- **Never put layout-critical auto-margin centering (`mx-auto`, `max-w-*`) directly on `<body>`.** Radix's dropdown/popover scroll-lock (`data-scroll-locked`) manipulates `<body>`'s `overflow`/`padding` directly when any Radix popover opens. On this codebase, `<body className="max-w-xl mx-4 lg:mx-auto">` had its 424.5px auto-margins converted into 424px of `padding` by the scroll-lock, which combined with `max-width: 576px` left zero space for content — collapsing `<main>` to `width: 0` and wrapping all text to one word per line, for as long as any dropdown/popover was open. Root-caused via a live Playwright reproduction (`npx playwright install chromium` + a throwaway driver script — no browser tool was available in-session), not guesswork; confirmed first with computed-style diffing, then visually. Fixed by moving the centering onto a wrapper `<div>` _inside_ `<body>` (see `app/layout.tsx`), so `<body>` itself has no app-specific width/margin styling for Radix to collide with. If you see content reflow/collapse specifically while a Radix popover is open, check this first before anything else.
- **`ExperienceFlow.tsx`'s description text needs an explicit `dark:` pair, not a single fixed shade.** It previously used `text-neutral-300` unconditionally, which is fine on a dark background but fails WCAG AA (was ~1.4:1) on the light-mode white background. Any text color in this codebase that isn't already a shadcn semantic token (`text-foreground`, `text-muted-foreground`, etc.) needs both a light and `dark:` value — don't assume a single neutral-N shade works in both themes without checking contrast.

## Commands

- `pnpm dev` — dev server.
- `pnpm build` — production build (also runs typecheck).
- `pnpm lint` — ESLint.
- `pnpm format` / `pnpm format:check` — Prettier.
- `pnpm typecheck` — `tsc --noEmit`.
- `pnpm db:generate` — generate a Drizzle migration from `lib/db/schema.ts`.
- `pnpm db:migrate` — apply pending migrations (uses `DIRECT_URL`).
- `pnpm db:studio` — Drizzle Studio.

## Conventions

- Prettier config (`.prettierrc`): single quotes, semicolons, trailing commas (es5), 80-char width. Whole repo was reformatted to this baseline — keep new code matching it rather than reformatting unrelated files in unrelated PRs.
- `tsconfig.json`'s `moduleResolution` is `bundler` (Next.js 16 enforces/auto-corrects this on build if it drifts).

## Blog / CMS architecture

Posts live in Supabase Postgres (`posts` table, `lib/db/schema.ts`), not as files. Data access goes through `lib/posts.ts` (`getPublishedPosts`, `getPostBySlug`, `getAllPostsForAdmin`, `createPost`, `updatePost`, `deletePost`), which Drizzle queries directly via a pooled `postgres.js` connection (`lib/db/index.ts`, using `DATABASE_URL` — the Supabase **transaction pooler**, port 6543). Migrations run against `DIRECT_URL` (port 5432) via `drizzle-kit`.

**Admin auth** (`/admin/*`): Supabase Auth + GitHub OAuth, restricted server-side to one email (`ADMIN_EMAIL` env var). `proxy.ts` gates routes at the edge; `lib/admin.ts`'s `requireAdmin()` re-checks inside every server action in `app/admin/(dashboard)/actions.ts` (defense in depth — never trust the proxy alone). Login flow: `app/admin/login` → `signInWithOAuth` → `app/auth/callback/route.ts` exchanges the code for a session.

The GitHub OAuth App's callback URL must point at **Supabase**, not this app: `https://<project-ref>.supabase.co/auth/v1/callback`. Supabase exchanges the code with GitHub itself, then redirects to this app's `redirectTo` (`/auth/callback`) with its own code for `exchangeCodeForSession`. Also: the GitHub provider has to be explicitly toggled on in Supabase dashboard → Authentication → Providers — it's not on by default, and signing in without it fails with `Unsupported provider: provider is not enabled`.

**Route structure**: dashboard pages (`page.tsx`, `new/`, `[id]/edit/`, `actions.ts`, `post-editor.tsx`, etc.) live under `app/admin/(dashboard)/` — a route group, so the URLs are still `/admin`, `/admin/new`, etc. `app/admin/login/` is deliberately **outside** that group so it does _not_ inherit `(dashboard)/layout.tsx`'s "Admin / Sign out" header shell. `app/admin/login/page.tsx` also checks the session itself and redirects to `/admin` if you're already authenticated as the admin — without that, visiting `/admin/login` while already logged in just shows the login form forever with no way back into the dashboard (this was a real bug, not hypothetical).

**Writing posts**: `/admin` (list) → `/admin/new` or `/admin/[id]/edit`, using the shared `app/admin/(dashboard)/post-editor.tsx` (Markdown textarea + toolbar in `markdown-editor.tsx`, no WYSIWYG — intentional, single-author minimalist CMS). Preview calls `previewPostAction`, which uses the same `renderMarkdown` as the published page. The page passes that action down as a prop: imported from a client component instead, production builds fail with "Could not find the module … in the React Client Manifest".

**Images** (cover and inline) go to the public Supabase Storage `post-covers` bucket. The bucket has no write policies, so `lib/post-images.ts` uses `SUPABASE_SERVICE_ROLE_KEY` behind `requireAdmin()`. The browser uploads straight to storage with a one-time signed URL (Vercel rejects request bodies over 4.5 MB), then the server checks the stored file's size and bytes and deletes it if it isn't allowed. Limits live in `lib/image-rules.ts`.

**Public pages are static (ISR); keep `max_pipeline: 1`.** `/`, `/blog`, `/blog/[slug]`, `/blog/category/[category]`, `/rss` and `/sitemap.xml` are prerendered at build and refreshed by the `posts` cache tag on every admin write (60s ceiling, from `unstable_cache` in `lib/posts.ts`). They used to be `force-dynamic` because `next build` hung for 60s+ per page. The cause was `postgres.js` pipelining a second query onto a busy connection, which Supabase's transaction pooler never answers; it reproduces in a plain Node script with two concurrent queries and `max: 1`. `max_pipeline: 1` in `lib/db/index.ts` fixes it. Raising `max` only hides it. If builds hang again, check that first.

- Bump the `-vN` suffix on the `unstable_cache` keys whenever `BlogPostMeta` changes shape, because Vercel's data cache outlives deploys.
- Don't add `loading.tsx` above the blog routes: it makes Next stream a 200 before `notFound()` runs, so missing posts stop returning 404.

**Post rendering**: `lib/markdown.tsx` renders Markdown (GFM, not MDX) plus a safe set of HTML tags on the server with `react-markdown`, and returns the body plus the headings for the table of contents. Styles are in `app/post.css` (`.post-body`, shared with the admin preview). Code and tables break out to 900px (`.post-wide`) only when their content needs it. Images never do: they stay within the text column and under `--image-max-height`, and `splitParagraph` gives each one its own figure even when typed right next to text. An image's Markdown title becomes its caption: `![alt](src "caption")`. next/image is used for `/public` and `*.supabase.co` images; other hosts fall back to a plain `<img>`. HTML is parsed by `rehype-raw` and must go through `rehype-sanitize` with the allowlist in `lib/markdown-sanitize.ts` before any other rehype plugin. Single line breaks are kept (`remark-breaks`).

**Categories**: a post's first tag is its category (`getCategory` in `app/blog/utils.ts`). There is no category column. Related posts are ranked by shared tags.

**Layout**: `.site-shell` in `app/global.css` sets the 680px column for the whole site and is a size container, so post CSS can use `100cqw`. Its direct children get `margin-inline: auto`, so put horizontal offsets on an inner element.

Env vars (see `.env.example`): `DATABASE_URL`, `DIRECT_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_EMAIL`, `NEXT_PUBLIC_SITE_URL`.

## Migration status

All 9 phases (0–8) of the 2026 portfolio migration plan are code-complete: tooling, Tailwind v4 + shadcn/ui, theme toggle, DB-backed blog CMS, SEO/perf/UX hardening, Vitest tests, and GitHub Actions CI (`.github/workflows/ci.yml`).

Outstanding manual steps (not something a future session can do from the repo alone):

- Register the GitHub OAuth app in the Supabase dashboard (callback URL must match `app/auth/callback/route.ts`'s deployed path) — admin login won't work until this is done.
- Add the Supabase secrets (`DATABASE_URL`, `DIRECT_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_EMAIL`) to the GitHub repo's Actions secrets, or CI's build step will fail.
- First production deploy to Vercel, with the same env vars set there too.
