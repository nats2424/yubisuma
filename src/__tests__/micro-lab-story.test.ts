// 「スキマ時間あるある」（Issue #67）：命令形に戻っていないこと・結末が起きたことと合うこと・小さい画面に収まる長さであること
import { describe, expect, it } from 'vitest';
import type { LabResult } from '../games/micro/lab/hooks';
import { growWhy, pourWhy, type Why } from '../games/micro/lab/logic';
import { beats, endingOf, SCENES, tategaki, toneOf } from '../games/micro/lab/story';
import { hasPanel } from '../games/micro/lab/story-art';
import { LAB_TUNING, STORY_TUNING } from '../games/micro/lab/tuning';

const endings = SCENES.flatMap((s) => [s.ok, ...Object.values(s.ng)]);
const lines = SCENES.map((s) => s.line);
const minutes = (clock: string) => {
  const [h, m] = clock.split(':').map(Number);
  return h * 60 + m;
};

describe('場面の一覧', () => {
  it('同じゲームは 1 回だけ使い、どの場面にも絵がある', () => {
    const ids = SCENES.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) {
      expect(LAB_TUNING[id], id).toBeDefined();
      expect(hasPanel(id), id).toBe(true);
    }
  });

  it('朝から夜へ時刻の順に並び、コマの色もその順に変わる', () => {
    const at = SCENES.map((s) => minutes(s.clock));
    expect(at).toEqual([...at].sort((a, b) => a - b));
    expect(new Set(at).size).toBe(at.length);
    expect([...new Set(SCENES.map((s) => toneOf(s.clock)))]).toEqual(['morning', 'noon', 'evening', 'night']);
  });

  it('一言・遊び方・結末に、命令形と「ミス」「クリア」を使わない', () => {
    for (const text of [...lines, ...endings, ...SCENES.map((s) => s.how)]) expect(text).not.toMatch(/[ろれせけめげえ]！|ミス|クリア/);
  });

  it('一言と結末は 2 拍。縦書きの列は 7 文字、字幕の 1 行は 10 文字までに収める', () => {
    for (const text of [...lines, ...endings]) {
      const [first, second] = beats(text);
      expect(first + second).toBe(text);
      expect(text.split('、'), text).toHaveLength(2);
      expect(first.length, text).toBeGreaterThan(1);
      expect(second.length, text).toBeGreaterThan(0);
      const max = lines.includes(text) ? 7 : 10;
      expect(Math.max(first.length, second.length), text).toBeLessThanOrEqual(max);
    }
  });

  it('縦書きでは半角の数字と英字を全角にする', () => {
    expect(tategaki('いまCM中')).toBe('いまＣＭ中');
    for (const text of lines) expect(tategaki(text)).not.toMatch(/[!-~]/);
  });

  it('同じ結末は 2 度出ない', () => {
    expect(new Set(endings).size).toBe(endings.length);
  });

  it('場面の一言を読む時間は 2 秒以上、結末の間は結末の表示より短い', () => {
    expect(STORY_TUNING.introMs).toBeGreaterThanOrEqual(2000);
    expect(STORY_TUNING.beatMs).toBeLessThan(STORY_TUNING.endingMs / 2);
  });
});

describe('結末の選び方', () => {
  const flip = SCENES.find((s) => s.id === 'flip')!;
  const ng = (why?: Why): LabResult => ({ score: 0, success: false, why });

  it('成功・失敗の理由ごとに違う結末を返す', () => {
    expect(endingOf(flip, { score: 1, success: true })).toBe(flip.ok);
    expect(endingOf(flip, ng('burnt'))).toBe('料理、焦げた');
    expect(endingOf(flip, ng('raw'))).toBe('料理、中が生');
  });

  it('理由がない・その場面にない理由なら、時間切れの結末にする', () => {
    expect(endingOf(flip, ng())).toBe(flip.ng.late);
    expect(endingOf(flip, ng('sock'))).toBe(flip.ng.late);
  });

  it('注ぐ：触っていない・足りない・多い・あふれたを区別する', () => {
    expect([0, 40, 80, 101].map((level) => pourWhy(level, 60))).toEqual(['late', 'under', 'over', 'spill']);
  });

  it('証明写真：触っていない・遠い・近いを区別する', () => {
    const { startScale } = LAB_TUNING.grow.params;
    expect([startScale, 0.5, 1.1].map((scale) => growWhy(scale, 0.8))).toEqual(['late', 'under', 'over']);
  });
});
