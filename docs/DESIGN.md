# Design and code conventions

## The idea

A class roll-call register meets a school ID card. Calm paper-blue surfaces, ink-navy text, one strong brand blue
(`--brand`), the amber of the graduation tassel (`--accent`) used sparingly, green only for "verified", rose only for
problems. Structure is information: a serial number in a rose-ruled margin (`.register`), a date stub with a dashed tear
line (`.ticket`), a pinned slip (`.slip`), an ID card with a status stamp (`.id-card`, `.stamp`). Nothing is decorative.

- Font: Anek Bangla (variable, weights only). Bengali needs air: body `line-height 1.75`, no letter-spacing on Bengali,
  no all-caps, no eyebrow labels above headings, no "→" in button text.
- Numbers shown to people are Bengali digits: `toBn()`, `sl()` (serial `০৩`), `num()`, dates with `dhaka()`.
- One orchestrated motion moment (the home page roll-call card filling in). Everything else only moves in answer to a
  tap or click (modal opens, toast appears, tab changes). No scroll-triggered fade-ups, no hover lifts on everything.
- Light and dark both work: use the tokens (`bg-surface`, `text-muted`, `border-line`, `text-brand`…), never hex values.

## Building blocks (`src/components/ui`)

`Button` (variants `primary | soft | outline | ghost | danger | success`, sizes `sm | md | lg`, `loading`, `icon`,
`iconRight`, `full`, `href` makes it a link; `buttonClass()` styles any element), `IconButton` (needs `label`),
`Field` + `Input` / `Textarea` / `Select` / `PasswordInput`, `Badge`, `Tabs`, `Avatar`, `Stat`, `Modal`,
`useToast()`, `useConfirm()`, `EmptyState`, `ErrorState`, `Skeleton`, `SkeletonList`, `PageHeader`, `Section`,
`Prose` (default export; safe mini-Markdown), `CopyButton`, `FileDrop`. CSS classes in `globals.css`: `.container-page`,
`.container-narrow`, `.card`, `.card-pad`, `.card-hover`, `.chip`, `.register`/`.register-row`/`.register-sl`, `.ruled`,
`.ticket`/`.ticket-stub`/`.ticket-past`, `.slip`/`.slip-pinned`, `.id-card`/`.id-card-band`/`.id-card-photo`, `.stamp`,
`.masonry`, `.data-table`, `.prose-bn`, `.display`, `.h1`, `.h2`, `.lead`, `.no-scrollbar`.
Tailwind utilities always win over these classes (they live in `@layer components`).

## Writing

Plain Bengali, sentence case, active voice, from the visitor's side. A button says exactly what it does ("প্রকাশ করুন", not
"সাবমিট"); the toast afterwards uses the same word ("প্রকাশিত হয়েছে"). Errors say what happened and what to do, without
apologising. Empty screens say what the screen is for and offer the next step. Never show a raw error code to a student:
`explain(e).message` for everyone, `explain(e).hint` only on admin screens (`<ErrorState hint />`).

## Every data screen has four states

Loading (`Skeleton`/`SkeletonList`, shaped like the final content), empty (`EmptyState` with an action), error
(`ErrorState` with retry), data. Public server pages never crash when Firestore is unreachable: loaders return
`{ data, failed }`; show an inline notice when `failed`.

## Forms

Labels always visible (`Field`), errors under the field, first invalid field focused, submit button shows `loading`,
never two submits in flight. Validate with `src/lib/validators.ts` (same limits as the Firestore rules). Save → `toast.success`
→ update local state; failure → `toast.error(explain(e).message)`. Destructive actions go through `useConfirm()` with a named
confirm button ("ছবিটি মুছুন"), never `window.confirm`.

## Firebase on the client

- `import { authClient, dbClient } from "@/lib/firebase"`; read lists with `listDocs()` from `@/lib/db`; single documents
  with `getDoc` + `plain()`.
- Writes use `serverTimestamp()` for times and obey `docs/DATA-MODEL.md` exactly (the rules reject anything else).
  Use `writeBatch` when two documents must change together.
- After an admin action: `await logAudit("action-name", "what it touched")`. After a change visitors can see:
  `await refreshPublic("/gallery", "/")`.
- Auth state: `useAuth()` from `@/lib/auth-context` (`loading`, `signedIn`, `user`, `role`, `account`, `profile`,
  `isMember`, `can("gallery")`, `refresh`, `signOut`). Wait for `loading` to be false before deciding anything.
- Photos: `useUpload()` from `@/lib/use-upload`.

## Public pages

Server components, data from `src/lib/server-data.ts`, `export const metadata` / `generateMetadata`, one `<h1>`, content
inside `.container-page`. They are statically generated and refreshed every 1–5 minutes (ISR); do not use `cookies()`,
`headers()` or `searchParams` in them (that would make them dynamic) — filtering happens in a small client component.

## Accessibility floor

Visible focus (already global), 44px touch targets, labels for every control, `aria-live` for async results, `aria-current`
for the current page, images have `alt` (decorative ones `alt=""`), no information by colour alone, reduced motion respected.
