-- Run this in the Supabase SQL editor.
-- Auth is handled by Supabase's built-in auth.users table.

create table documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users not null,
  filename text not null,
  storage_path text not null,
  page_count int,
  char_count int,
  pages jsonb,              -- [{page_number, text}, ...]
  status text default 'uploaded',  -- uploaded | extracted | generating | course_ready | failed
  error text,
  created_at timestamptz default now()
);

create table courses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users not null,
  document_id uuid references documents not null,
  title text not null,
  description text,
  estimated_learning_time_minutes int,
  difficulty_level text,
  learning_objectives jsonb default '[]',
  prerequisites jsonb default '[]',
  status text default 'ready',
  created_at timestamptz default now()
);

create table chapters (
  id uuid primary key default gen_random_uuid(),
  course_id uuid references courses on delete cascade not null,
  title text not null,
  order_index int not null
);

create table topics (
  id uuid primary key default gen_random_uuid(),
  chapter_id uuid references chapters on delete cascade not null,
  title text not null,
  order_index int not null
);

create table lessons (
  id uuid primary key default gen_random_uuid(),
  topic_id uuid references topics on delete cascade not null,
  title text not null,
  explanation text,
  key_takeaways jsonb default '[]',
  important_notes jsonb default '[]',
  real_world_example text,
  summary text,
  order_index int not null
);

create table lesson_progress (
  user_id uuid references auth.users not null,
  lesson_id uuid references lessons on delete cascade not null,
  completed boolean default false,
  updated_at timestamptz default now(),
  primary key (user_id, lesson_id)
);

create table chat_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users not null,
  course_id uuid references courses on delete cascade not null,
  role text not null,        -- user | assistant
  content text not null,
  created_at timestamptz default now()
);

create table quizzes (
  id uuid primary key default gen_random_uuid(),
  chapter_id uuid references chapters on delete cascade not null,
  user_id uuid references auth.users not null,
  questions jsonb not null,  -- includes correct_answer/explanation server-side only
  created_at timestamptz default now()
);

create table quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid references quizzes on delete cascade not null,
  user_id uuid references auth.users not null,
  answers jsonb not null,
  score numeric,
  created_at timestamptz default now()
);

-- Storage bucket for raw PDFs
insert into storage.buckets (id, name, public) values ('pdfs', 'pdfs', false)
  on conflict do nothing;

-- Row Level Security: users can only see their own rows.
-- (The backend uses the service-role key and enforces user_id itself, but RLS
-- is enabled too as defense-in-depth in case the anon key is ever used directly.)
alter table documents enable row level security;
alter table courses enable row level security;
alter table lesson_progress enable row level security;
alter table chat_history enable row level security;
alter table quizzes enable row level security;
alter table quiz_attempts enable row level security;

create policy "own documents" on documents for all using (auth.uid() = user_id);
create policy "own courses" on courses for all using (auth.uid() = user_id);
create policy "own progress" on lesson_progress for all using (auth.uid() = user_id);
create policy "own chat" on chat_history for all using (auth.uid() = user_id);
create policy "own quizzes" on quizzes for all using (auth.uid() = user_id);
create policy "own attempts" on quiz_attempts for all using (auth.uid() = user_id);

create policy "own pdfs" on storage.objects for all
  using (bucket_id = 'pdfs' and auth.uid()::text = (storage.foldername(name))[1]);
