-- database.sql

-- 1) profiles
create table profiles (
  id uuid primary key references auth.users(id),
  full_name text,
  created_at timestamp default now()
);

-- 2) resumes
create table resumes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id),
  file_url text,
  uploaded_at timestamp default now()
);

-- 3) interviews
create table interviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id),
  score integer,
  feedback text,
  created_at timestamp default now()
);

-- 4) chats
create table chats (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id),
  message text,
  response text,
  created_at timestamp default now()
);
