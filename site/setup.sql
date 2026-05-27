-- =========================================================
-- みどりむし コーポレートサイト：お問い合わせテーブル
-- Supabase SQL Editor でこのファイルを実行してください
-- =========================================================

-- テーブル作成
create table if not exists contact_submissions (
  id         uuid        primary key default gen_random_uuid(),
  name       text        not null,
  company    text,
  email      text        not null,
  message    text        not null,
  created_at timestamptz not null default now()
);

-- Row Level Security を有効化
alter table contact_submissions enable row level security;

-- 匿名ユーザーからの INSERT のみ許可（SELECT/UPDATE/DELETE は不可）
create policy "Allow anonymous insert"
  on contact_submissions
  for insert
  to anon
  with check (true);

-- 管理者（authenticated ユーザー）は全件閲覧可
create policy "Allow authenticated select"
  on contact_submissions
  for select
  to authenticated
  using (true);
