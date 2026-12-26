-- Supabase 無料プロジェクトの一時停止を避けるための keepalive 用テーブル（docs/dev/12-keepalive.md）。
-- SQL Editor で 1 回だけ実行する。anon には「読むだけ」を許す（書き込みは許さない）。
-- ゲームのデータは入れない。1 行だけの固定の行で、個人情報・秘密は入れないこと。
create table if not exists public.keepalive (
  id int primary key,
  note text not null default 'sukima keepalive'
);
insert into public.keepalive (id) values (1) on conflict (id) do nothing;

alter table public.keepalive enable row level security;
drop policy if exists "keepalive_read" on public.keepalive;
create policy "keepalive_read" on public.keepalive for select to anon using (true);
grant select on public.keepalive to anon;
