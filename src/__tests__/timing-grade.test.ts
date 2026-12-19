import { describe, expect, it } from 'vitest';
import { gradeTiming } from '../games/micro/core';
import { TUNING, validateTuning } from '../games/micro/tuning';

// 3秒ぴったりの判定表示（PO 判断：ぴったりは表示が 0.00秒 になる範囲だけ。クリア幅 ±0.25秒 は変えない）
describe('gradeTiming', () => {
  it('ぴったりは ±0.005秒未満だけ（誤差表示が 0.00秒 になる範囲）', () => {
    expect(gradeTiming(0)).toBe('perfect');
    expect(gradeTiming(4.9)).toBe('perfect');
    expect(gradeTiming(-4.9)).toBe('perfect');
    expect(gradeTiming(5)).toBe('close');
    expect(gradeTiming(-5)).toBe('close');
    // ぴったりと判定された誤差は、画面では必ず 0.00秒 と出る
    for (const d of [0, 1.2, 4.99, -4.99]) expect((Math.abs(d) / 1000).toFixed(2)).toBe('0.00');
  });

  it('±0.15秒 はおしい、±0.25秒 はクリア、それより外はミス', () => {
    expect(gradeTiming(150)).toBe('close');
    expect(gradeTiming(-150)).toBe('close');
    expect(gradeTiming(151)).toBe('clear');
    expect(gradeTiming(250)).toBe('clear');
    expect(gradeTiming(-250)).toBe('clear');
    expect(gradeTiming(251)).toBe('miss');
  });

  it('クリア幅は変えていない（250ms）。ぴったり・おしいはクリアの内側', () => {
    const p = TUNING.micro.timing.params;
    expect(p.toleranceMs).toBe(250);
    expect(p.perfectMs).toBeLessThan(p.closeMs);
    expect(p.closeMs).toBeLessThan(p.toleranceMs);
    expect(validateTuning(TUNING)).toEqual([]);
  });
});
