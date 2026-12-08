# Pace repository instructions

Work in this repository in small, complete checkpoints. After each checkpoint:

1. Run the relevant tests and `npm run build`. Fix failures before committing.
2. Update the README when setup, behavior, or deployment steps change.
3. Commit the checkpoint with a descriptive message.
4. Push the commit to `origin/main` immediately, then verify the remote branch contains it.
5. Tell the user what changed, how to test it, and whether the push succeeded.

Keep Supabase credentials in `.env.local` locally and in Vercel environment variables for deployment. Never commit credentials or generated build output. Preserve the existing Vite, React, TypeScript, Tailwind, Supabase, and PWA architecture. Ask the user before a major product decision outside the agreed Pace specification.
