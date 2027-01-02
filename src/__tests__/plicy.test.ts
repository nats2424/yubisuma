// PLiCy 版（おためし部屋だけのビルド。npm run build:plicy）のテスト。
// 道の読み取り、本家への案内の印（?s=plicy）、PLiCy 版の入口が通信・計測・App を読み込まないこと（静的）を見る
import { describe, expect, it } from 'vitest';
import { isAllowedUrl } from '../lib/analytics';
import { pageUrl, parseSrc } from '../lib/metrics';
import { IS_PLICY, PLICY_TO_MAIN_URL } from '../lib/platform';
import { parsePlicyHash } from '../plicy/route';
import trialSource from '../components/Trial.tsx?raw';

describe('PLiCy 版の道', () => {
  it('#/trial/<id> は対応ゲームだけ、それ以外は選ぶ画面（undefined）', () => {
    expect(parsePlicyHash('#/trial/quiz')).toBe('quiz');
    expect(parsePlicyHash('#/trial/bluff/')).toBe('bluff');
    expect(parsePlicyHash('#/trial/match?x=1')).toBe('match');
    expect(parsePlicyHash('#/trial/majority')).toBeUndefined();
    expect(parsePlicyHash('#/trial/__proto__')).toBeUndefined();
    expect(parsePlicyHash('#/trial')).toBeUndefined();
    expect(parsePlicyHash('#/')).toBeUndefined();
    expect(parsePlicyHash('')).toBeUndefined();
    expect(parsePlicyHash('#/r/ABCD')).toBeUndefined();
  });
});

describe('本家への案内の印', () => {
  it('テストでは PLiCy 版ではない（本番の画面は変わらない）', () => {
    expect(IS_PLICY).toBe(false);
  });
  it('案内の URL は本家のトップに ?s=plicy を付けたもの。Trial.tsx の固定の href も同じ値', () => {
    expect(PLICY_TO_MAIN_URL).toBe('https://sukima-ee3.pages.dev/?s=plicy');
    expect(trialSource).toContain(`href="${PLICY_TO_MAIN_URL}"`);
  });
  it('?s=plicy を入口の印として数え、送ってよい URL になる', () => {
    expect(parseSrc('?s=plicy')).toBe('plicy');
    expect(isAllowedUrl(pageUrl('/', 'plicy'))).toBe(true);
    expect(isAllowedUrl(pageUrl('/practice', 'plicy'))).toBe(true);
  });
});

// PLiCy 版に入るソース（入口・道・差し替えの nav）。Trial.tsx 以下は trial.test.ts の AC-T9 が見ている
const plicySources = Object.entries(
  import.meta.glob<string>(['../plicy/*.ts', '../plicy/*.tsx'], { query: '?raw', import: 'default', eager: true }),
);
// import / export from / 動的 import の読み込み先（trial.test.ts と同じ取り出し方）
const specifiers = (code: string): string[] =>
  [...code.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)['"]([^'"]+)['"]/g)].map((m) => m[1]);
const FORBIDDEN = /(?:^|\/)(?:App|transport|engine|useRoom|useRoomMetrics|roomMetrics|metrics|metricsStore|analytics|recording|Room|Home|Practice)(?:\.tsx?)?$|^@supabase\//;

describe('PLiCy 版の入口は通信・計測・App を読み込まない（静的）', () => {
  it('ソースを読み込めている', () => {
    const paths = plicySources.map(([p]) => p);
    for (const p of ['../plicy/main.tsx', '../plicy/nav.ts', '../plicy/route.ts']) expect(paths).toContain(p);
  });
  it('禁じた部品を import しない', () => {
    const bad = plicySources.flatMap(([p, code]) => specifiers(code).filter((s) => FORBIDDEN.test(s)).map((s) => `${p} → ${s}`));
    expect(bad).toEqual([]);
    expect(specifiers("import { goHome } from '../App';").some((s) => FORBIDDEN.test(s))).toBe(true);
  });
});
