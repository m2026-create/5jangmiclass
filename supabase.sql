-- 충암이 v2 : Supabase > SQL Editor 에 붙여 넣고 [Run]
-- 학생 계정(선생님이 대시보드에서 만듦)과 활동 기록
create table if not exists public.chungam_students (
  number       integer primary key check (number between 1 and 99),
  code         text    not null check (code ~ '^[0-9]{4}$'),
  progress     jsonb   not null default '{}'::jsonb,
  chat_count   integer not null default 0,
  padlet_posts integer not null default 0,
  fail_count   integer not null default 0,
  locked_until bigint  not null default 0,
  updated_at   bigint  not null default 0
);

-- 선생님 설정(패들릿 주소, 자동 올리기용 API 키·보드 ID)
create table if not exists public.chungam_config (
  key   text primary key,
  value text not null default ''
);

-- 보안: 행 수준 보안을 켜고 정책은 만들지 않습니다.
-- → 브라우저(anon 키)로는 아무것도 읽거나 쓸 수 없고,
--   Vercel 서버(service_role 키)만 접근합니다. 학생 코드와 패들릿 API 키는 선생님 화면에만 보입니다.
alter table public.chungam_students enable row level security;
alter table public.chungam_config  enable row level security;
