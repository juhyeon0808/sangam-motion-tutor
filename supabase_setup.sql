-- ============================================================
--  Sangam Motion Tutor — Supabase 초기 설정
--  Supabase 대시보드 → SQL Editor에 통째로 붙여넣고 RUN
-- ============================================================

-- ─── 1. 프로필 테이블 (이름/학년) ───
create table if not exists public.profiles (
  id uuid references auth.users(id) on delete cascade primary key,
  display_name text,
  grade text,
  avatar_url text,
  is_admin boolean default false,
  updated_at timestamptz default now()
);

-- ─── 2. 학습 세션 (실시간 랭킹용) ───
create table if not exists public.study_sessions (
  user_id uuid references auth.users(id) on delete cascade primary key,
  display_name text,
  grade text,
  total_seconds int default 0,
  is_studying boolean default false,
  current_subject text,
  updated_at timestamptz default now()
);

-- ─── 3. 게시판 ───
create table if not exists public.posts (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  author_name text not null,
  content text not null,
  created_at timestamptz default now()
);

-- ============================================================
--  RLS 정책
-- ============================================================

-- profiles: 누구나 읽기, 본인만 수정
alter table public.profiles enable row level security;
create policy "프로필 읽기 공개" on public.profiles for select using (true);
create policy "본인 프로필 생성" on public.profiles for insert with check (auth.uid() = id);
create policy "본인 프로필 수정" on public.profiles for update using (auth.uid() = id);

-- study_sessions: 누구나 읽기(랭킹), 본인만 갱신
alter table public.study_sessions enable row level security;
create policy "세션 읽기 공개" on public.study_sessions for select using (true);
create policy "본인 세션 생성" on public.study_sessions for insert with check (auth.uid() = user_id);
create policy "본인 세션 수정" on public.study_sessions for update using (auth.uid() = user_id);

-- posts: 누구나 읽기, 로그인 유저 작성, 작성자 or 관리자만 수정/삭제
alter table public.posts enable row level security;
create policy "게시글 읽기 공개" on public.posts for select using (true);
create policy "로그인 유저 작성" on public.posts for insert with check (auth.uid() = user_id);
create policy "작성자 또는 관리자 수정" on public.posts for update using (
  auth.uid() = user_id
  or exists (select 1 from public.profiles where id = auth.uid() and is_admin = true)
);
create policy "작성자 또는 관리자 삭제" on public.posts for delete using (
  auth.uid() = user_id
  or exists (select 1 from public.profiles where id = auth.uid() and is_admin = true)
);

-- ============================================================
--  Realtime 활성화 (실시간 랭킹 + 게시판)
-- ============================================================
alter publication supabase_realtime add table public.study_sessions;
alter publication supabase_realtime add table public.posts;

-- ============================================================
--  관리자 지정 (본인 계정을 관리자로)
--  먼저 앱에 한 번 로그인한 뒤, 아래 주석(-- )을 풀고
--  'your-github-email' 을 본인 GitHub 이메일로 바꿔서 실행하세요
-- ============================================================
-- update public.profiles set is_admin = true
-- where id = (select id from auth.users where email = 'your-github-email');
