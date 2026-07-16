# Lumen — PDF to E-Course Learning Platform

Upload a PDF → get a structured, AI-generated course with chapters/topics/lessons,
progress tracking, an AI learning-companion chatbot, and auto-generated quizzes.

## Stack

- **Frontend:** Next.js 14 (App Router) + Tailwind → deploy on Vercel
- **Backend:** FastAPI (Python) → deploy on Render/Railway/Fly.io/Koyeb
- **Auth + DB + Storage:** Supabase (Postgres + Auth + file storage)
- **LLM:** Groq (`llama-3.3-70b-versatile`, free tier) — swap for OpenRouter/NIM/HF by
  editing `backend/app/services/llm_service.py`

## What's built (maps to the assignment requirements)

- [x] Auth (email/password + Google OAuth via Supabase)
- [x] PDF upload + text extraction (PyMuPDF), large-PDF page limit
- [x] AI course generation: title, description, objectives, prerequisites,
      difficulty, chapters → topics → lessons, each lesson with explanation,
      key takeaways, notes, real-world example, summary
      - Small docs: single LLM call. Large docs: chunked outline → per-lesson
        expansion, so nothing gets truncated or blows the context window.
- [x] Progress tracking: mark complete, resume, % completion (persisted)
- [x] AI chatbot: context-aware, grounded in course/lesson content, persisted history
- [x] Quiz generation: MCQ / True-False / short answer, scored, with explanations
- [x] Dashboard: course list, difficulty, chapter count
- [x] Search across lesson titles (swap for Postgres full-text search if you want ranking)
- [x] Responsive UI (Tailwind, mobile-friendly layout)
- [ ] Bonus: RAG/vector search, flashcards, mind maps, certificates, TTS, streaming
      chat, multi-language — not built, listed as optional in the brief. Good
      next additions if you have spare time before the deadline.

## 1. Set up Supabase (10 min)

1. Create a project at https://supabase.com
2. In the SQL editor, run `backend/supabase_schema.sql` — this creates all tables,
   the `pdfs` storage bucket, and row-level security policies.
3. In **Authentication → Providers**, enable Email and (optionally) Google.
4. Grab these from **Project Settings → API**:
   - `Project URL` → `SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_URL`
   - `anon public` key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` key → `SUPABASE_SERVICE_ROLE_KEY` (backend only, never expose to frontend)
   - `JWT Secret` (Settings → API → JWT Settings) → `SUPABASE_JWT_SECRET`

## 2. Get a free Groq API key

https://console.groq.com → API Keys → create one → `GROQ_API_KEY`

## 3. Run the backend

```bash
cd backend
python -m venv venv && source venv/bin/activate   # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env   # fill in the values from steps 1-2
uvicorn app.main:app --reload --port 8000
```

Check it's alive: http://localhost:8000/health

## 4. Run the frontend

```bash
cd frontend
npm install
cp .env.local.example .env.local   # fill in Supabase URL/anon key + API URL
npm run dev
```

Open http://localhost:3000

## 5. Deploy

- **Frontend → Vercel:** import the `frontend` folder as the project root, add the
  three env vars from `.env.local.example` (point `NEXT_PUBLIC_API_URL` at your
  deployed backend URL).
- **Backend → Render (or Railway/Fly.io/Koyeb):** deploy `backend` using the included
  `Dockerfile`, add the env vars from `.env.example`, set `FRONTEND_ORIGIN` to your
  Vercel URL so CORS allows it.

## Project structure

```
backend/
  app/
    routers/        upload, courses, progress, chat, quiz, search
    services/        pdf_service.py (extraction), llm_service.py (all LLM calls)
    models/schemas.py
    database.py       Supabase client + JWT verification
    config.py
  supabase_schema.sql
frontend/
  app/
    login/  dashboard/  upload/  course/[id]/
  components/       CourseSidebar, ChatWidget, QuizWidget, ProgressBar
  lib/               supabaseClient.ts, api.ts
```

## Notes for the demo/write-up

- Large PDFs (long books) go through a two-pass generation: a cheap outline pass
  per text chunk, then a focused lesson-content pass per lesson — this avoids
  truncated output and keeps each LLM call within context limits.
- Quiz correct answers/explanations are stripped before being sent to the client
  and only revealed after submission, so answers can't be read from the network tab.
- RLS is enabled on every table as defense-in-depth, even though the backend uses
  the service-role key and enforces `user_id` checks itself.
