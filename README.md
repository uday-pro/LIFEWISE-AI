# LIFEWISE AI

**One Platform. Every Need. Every Generation.**

An intelligent, animated, multilingual AI-powered life assistant platform built with React, TypeScript, Vite, Tailwind CSS, Framer Motion, Three.js, Lucide Icons, Supabase, and Google Gemini.

---

## Project Overview

LIFEWISE AI brings everyday productivity, safety, cooking, travel, learning, live news, money tracking, wellness, and smart product search together inside one cinematic experience featuring a friendly 3D robot mascot, smooth robot-powered hub transitions, and full **English (`en`)**, **Telugu (`te`)**, and **Hindi (`hi`)** support.

### Opening Experience
- **Responsive Dual 10-Second Intro Videos:**
  - Desktop / Laptop (`≥768px` or landscape): plays optimized landscape H.264 video (`public/assets/intro-video.mp4`) with matching poster (`public/assets/intro-poster.jpg`).
  - Mobile portrait (`<768px` portrait): plays optimized portrait H.264 video (`public/assets/intro-video-mobile.mp4`) with matching poster (`public/assets/intro-poster-mobile.jpg`).
- Includes fast-start encoding (`moov` atom at file start, 1-second keyframes), playback progress watchdog, bounded recovery, **Sound On/Off**, **Skip Intro**, and **Replay Intro**.

---

## Main Features (4 Hubs · 17 Capabilities)

1. **Scan & Safety**
   - **Smart Camera** — Capture or upload images for AI explanation and analysis.
   - **AI Translator** — Multilingual text & speech-to-text translation with matching-language voice playback (EN / TE / HI).
   - **Document AI** — Understand uploaded documents and extract key details.
   - **Scam Check** — Analyze suspicious SMS, emails, or links using heuristic + AI safety checks.

2. **Home & Life**
   - **AI Cooking** — Dish-first recipe generator in English, Telugu, or Hindi with dynamic serving scaling, ingredient checklists, steps, tips, substitutions, nutrition estimates, follow-up Chef Q&A, and My Library saving in the original generated language.
   - **Gardening Assistant** — Plant tracking and watering reminders.
   - **Money Management** — Expense/income tracking (`₹`), budgets, and savings goals.
   - **Wellness Assistant** — Hydration tracker, sleep planner, and daily habit streaks.

3. **Today & Learn**
   - **Daily Information Center** — Live weather powered by Open-Meteo.
   - **Live News Center** — Real published news feeds retrieved server-side via Edge Function.
   - **AI Travel Assistant** — Worldwide location autocomplete, Normal/Premium/Luxury stay options, and budget-aware itineraries.
   - **AI Learning Assistant** — Simplified explanations, study help, and interactive learning.

4. **Plan & Save**
   - **Daily Planner** — Task list and calendar planning with reminders.
   - **My Library** — Searchable personal vault for saved recipes, scans, documents, and notes (local + Supabase Storage sync).
   - **Smart Price Finder** — Image-free retailer search links (Amazon India, Flipkart, Croma, Reliance Digital, Vijay Sales, Google) and real user-submitted Supabase price history observations.

### Platform Assistants
- **Global Voice Assistant (left floating button):** Multilingual speech recognition (`en-IN`, `te-IN`, `hi-IN`), natural intent routing, and strict matching-voice TTS.
- **Global Message Assistant (right floating button):** Conversational AI chat with image upload and smart tool navigation.
- **Robot Companion & Hub Transitions:** Animated 3D robot mascot, playful feature launcher, and full-workspace robot-pushed hub transitions.
- **Accessibility & Responsive Design:** High contrast, large text, reduced motion toggles, mobile scroll-vs-tap protection, and keyboard shortcuts (`ArrowLeft`/`ArrowRight`, `Esc`).

---

## Technology Stack

- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS 4, Framer Motion, Three.js, Lucide React
- **Backend:** Supabase (Authentication, PostgreSQL with Row Level Security, Storage, Edge Functions in Deno)
- **AI Integration:** Google Gemini (`gemini-3.5-flash-lite` via Interactions API inside a server-side Supabase Edge Function)

---

## Installation & Local Development

### Prerequisites
- Node.js 18+ (recommended: Node 20/22 LTS)
- npm

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` and fill in your **public** frontend values only:

```bash
cp .env.example .env
```

```env
VITE_SUPABASE_URL=https://<your-project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<your-publishable-or-anon-key>
VITE_AI_ENDPOINT=https://<your-project-ref>.supabase.co/functions/v1/lifewise-ai
VITE_NEWS_ENDPOINT=https://<your-project-ref>.supabase.co/functions/v1/lifewise-news
```

> **Security:** Never commit `.env` or put `GEMINI_API_KEY`, `service_role` keys, or database passwords in frontend code. All private API keys belong in **Supabase Edge Function Secrets**.

### 3. Run Locally
```bash
npm run dev
```

Open `http://localhost:5173` (or the URL printed by Vite).

### 4. Type-Check & Build for Production
```bash
npm run typecheck
npm run build
npm run preview
```

---

## Supabase & Gemini Setup

See [SUPABASE_SETUP.md](./SUPABASE_SETUP.md) for full details. Summary:

1. Create a Supabase project and run [`supabase/schema.sql`](./supabase/schema.sql) in the SQL Editor to create tables, indexes, triggers, strict RLS policies, and the private `user-files` Storage bucket.
2. In **Authentication → Sign In / Providers → Email**, configure email sign-in (toggle **Confirm email** OFF if you want instant signup without verification emails, or configure redirect URLs for verification/reset links).
3. Deploy the Edge Functions in `supabase/functions/` (`lifewise-ai`, `lifewise-news`, `lifewise-prices`):
   ```bash
   supabase login
   supabase link --project-ref <your-project-ref>
   supabase secrets set GEMINI_API_KEY=<your-gemini-api-key>
   supabase functions deploy lifewise-ai
   supabase functions deploy lifewise-news
   supabase functions deploy lifewise-prices
   ```
   *(Redeploy `lifewise-ai` after pulling updates to enforce the latest global language rules across all AI tasks.)*

---

## Deployment Notes

- Static video range/cache headers are preconfigured for Netlify/Cloudflare Pages in [`public/_headers`](./public/_headers) and Vercel in [`vercel.json`](./vercel.json).
- Build output is generated in `dist/`.

---

## License

Private repository — all rights reserved.
