# LIFEWISE AI — Supabase & AI Setup Guide

This guide walks you through connecting Supabase Authentication, PostgreSQL, Storage, and secure server-side AI/News Edge Functions.

> **Security Note:** Never put `service_role`, `GEMINI_API_KEY`, or `GNEWS_API_KEY` inside your frontend `.env` file. Only public keys (`VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`) belong in `.env`.

## 1. Create a Supabase Project
1. Go to [supabase.com](https://supabase.com) and create a new project.
2. Open **Project Settings → API** and copy:
   - **Project URL** → `VITE_SUPABASE_URL`
   - **Publishable / anon public key** → `VITE_SUPABASE_ANON_KEY`

## 2. Create Database Tables, RLS & Storage
Connecting Supabase alone does **not** automatically create tables. Run the SQL script:
1. Open **SQL Editor → New Query** in the Supabase Dashboard.
2. Paste the complete contents of [`supabase/schema.sql`](./supabase/schema.sql).
3. Click **Run**.

This creates all 10 tables with strict Row Level Security (`(select auth.uid()) = user_id`), indexes, `updated_at` triggers, auto-profile trigger, and the private `user-files` Storage bucket:
- `profiles`
- `user_preferences`
- `chat_history`
- `saved_documents`
- `saved_recipes`
- `planner_tasks`
- `expense_records`
- `savings_goals`
- `plant_records`
- `saved_content`

## 3. Configure Frontend Environment
Copy `.env.example` to `.env` in the project root:

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-public-anon-key
VITE_AI_ENDPOINT=https://your-project-ref.supabase.co/functions/v1/lifewise-ai
VITE_NEWS_ENDPOINT=https://your-project-ref.supabase.co/functions/v1/lifewise-news
```

Restart `npm run dev` after editing `.env`.

## 4. Deploy Secure Edge Functions (AI & Live News)
Using the Supabase CLI:

```bash
supabase login
supabase link --project-ref <your-project-ref>

# Set server-side secrets (never committed to git or sent to browser)
supabase secrets set GEMINI_API_KEY=your-gemini-api-key
supabase secrets set GNEWS_API_KEY=your-gnews-api-key

# Deploy the functions
supabase functions deploy lifewise-ai
supabase functions deploy lifewise-news
```

## 5. Enable Email Authentication
In **Authentication → Providers → Email**, ensure Email Sign-In is enabled. You can also configure redirect URLs under **Authentication → URL Configuration** for password reset links.

## 6. Local Fallback Behavior
When Supabase or AI Edge Functions are not yet configured:
- Tasks, expenses, savings goals, plants, hydration, habits, and library items persist seamlessly in `localStorage`.
- Live weather works immediately via the free Open-Meteo API.
- AI and Live News panels honestly display a **Configuration Required** banner instead of showing fabricated AI/news responses.
