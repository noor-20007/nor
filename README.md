# Life System

A private, single-user habit and goal tracker (Arabic, RTL).

## Develop

```bash
npm install
npm run dev     # without .env.local the data stays in the browser (development only)
npm test        # scoring rules and database security
npm run build
```

## Set up Supabase

1. Create a project at supabase.com.
2. In the SQL editor, run the files in `supabase/migrations/` in order, each once.
3. In Authentication, add your user (email and password), then turn off new sign-ups.
4. Copy `.env.example` to `.env.local` and fill in the project URL and the **anon** key.
   Never use the service role key here.

## Deploy to Cloudflare Pages

Connect this repository, then set:

- Build command: `npm run build`
- Output directory: `dist`
- Environment variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`
