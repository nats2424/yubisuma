-- 多数派ゲームの「みんなの傾向」用の匿名集計（Issue #41）。
-- Supabase の SQL Editor で 1 回だけ実行する。実行するのは PO の承認後（docs/dev/12-majority-community-stats.md）。
--
-- 保存するのは「お題の文面ごとの A の票数・B の票数・報告回数」だけ。
-- 部屋コード・プレイヤー ID・名前・端末の情報・時刻は一切持たない（個人を特定できる列がそもそもない）。

create table if not exists public.majority_tally (
  topic   text primary key check (char_length(topic) between 1 and 60),
  a       integer not null default 0 check (a >= 0),
  b       integer not null default 0 check (b >= 0),
  -- 何部屋分の報告か。同じ友達グループの回答はそろいやすいので、票数だけでなく部屋数も条件に使う
  reports integer not null default 0 check (reports >= 0)
);

-- テーブルは直接読み書きさせない。anon キーが触れるのは下の 2 つの関数だけ
alter table public.majority_tally enable row level security;
revoke all on public.majority_tally from anon, authenticated;

-- 1 部屋・1 ラウンド分の票数を足す。ホスト端末が結果発表のときに 1 回だけ呼ぶ
create or replace function public.majority_record(p_topic text, p_a integer, p_b integer)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  -- 不正な形は何もせずに捨てる（例外は返さない）。1 部屋の人数の上限は 10 人
  if p_topic is null or char_length(p_topic) not between 1 and 60 then return; end if;
  if p_a is null or p_b is null or p_a < 0 or p_b < 0 or p_a > 10 or p_b > 10 then return; end if;
  if p_a + p_b < 3 or p_a + p_b > 10 then return; end if;
  -- お題の数の上限（荒らしでテーブルを膨らませない）。既存のお題への加算は常に通す
  if not exists (select 1 from public.majority_tally where topic = p_topic)
     and (select count(*) from public.majority_tally) >= 500 then return; end if;

  insert into public.majority_tally as t (topic, a, b, reports)
  values (p_topic, p_a, p_b, 1)
  on conflict (topic) do update
    set a = t.a + excluded.a, b = t.b + excluded.b, reports = t.reports + 1;
end;
$$;

-- 回答数と部屋数が基準に届いたお題だけを返す。基準未満の数字はサーバーから出さない
-- （基準はクライアントの src/games/majority/community.ts の MIN_ANSWERS / MIN_REPORTS と同じ値にする）
create or replace function public.majority_stats(p_topics text[])
returns table (topic text, a integer, b integer, reports integer)
language sql
stable
security definer
set search_path = public
as $$
  select t.topic, t.a, t.b, t.reports
  from public.majority_tally t
  where t.topic = any (p_topics[1:20])
    and t.a + t.b >= 100
    and t.reports >= 20;
$$;

revoke all on function public.majority_record(text, integer, integer) from public;
revoke all on function public.majority_stats(text[]) from public;
grant execute on function public.majority_record(text, integer, integer) to anon;
grant execute on function public.majority_stats(text[]) to anon;
