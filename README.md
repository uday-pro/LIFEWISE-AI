# LIFEWISE AI

**One Platform. Every Need. Every Generation.**

A cinematic, animated, multilingual AI life assistant built with React, TypeScript, Vite, Tailwind CSS, Framer Motion, Lucide Icons, and Supabase.

## Features
- **Cinematic 2-Stage Mascot Intro**: Jumping robot hopping across all 4 glowing hub cards with cyan arc trail and ripple rings, followed by a holographic title reveal with **Skip Intro**, **Enter App**, and **Replay Intro** in Accessibility Settings.
- **4 Distinct Futuristic Hubs**:
  1. **Scan & Safety** — Smart Camera, AI Translator, Document AI, Scam Check (heuristic + optional AI)
  2. **Home & Life** — AI Cooking, Gardening Assistant (watering reminders), Money Management (`₹` tracker, donut chart, budgets, savings goals), Wellness Assistant (hydration ring, sleep planner, habit streaks)
  3. **Today & Learn** — Daily Information Center (live weather via Open-Meteo), Live News Center (server-side news API), AI Travel Assistant, AI Learning Assistant (flashcards + AI tutor)
  4. **Plan & Save** — Daily Planner (list + 2-week calendar view), My Library (searchable personal vault + Supabase Storage ready)
- **Global AI Assistant (Tools 15–17)**: Floating voice/chat orb with Web Speech API voice input, text-to-speech playback, image attachment, and **Smart AI Routing** to jump directly to the right hub & tool.
- **Multilingual**: English, Telugu (`తెలుగు`), and Hindi (`हिन्दी`) switcher.
- **Accessibility**: High contrast mode, large text toggle, reduced motion toggle, keyboard shortcuts (`ArrowLeft`/`ArrowRight` hub switching, `Esc` closes modals).

## Getting Started

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
```

## Connecting Supabase & AI APIs
See [SUPABASE_SETUP.md](./SUPABASE_SETUP.md) for configuring `.env`, running [`supabase/schema.sql`](./supabase/schema.sql), and deploying the secure Edge Functions (`lifewise-ai` and `lifewise-news`).
