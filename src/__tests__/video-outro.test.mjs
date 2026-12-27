// 動画の締め（チャンネル名 → リンク → 部屋を作る → QR）が、次の動画から必ず入ることを守るテスト（PO、2026-12-27・28）
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadOutro, outroPath, STANDARD_OUTRO } from '../../marketing/sns/video/outro.mjs';

const voice = { lines: [{ id: 'a', at: 0, text: '声' }] };

describe('動画の締め', () => {
  it('設定に何も書かなければ、標準の締めが入る', () => {
    expect(outroPath({}, '/x')).toBe(STANDARD_OUTRO);
  });
  it('別の締めは、設定 json からの相対で選べる', () => {
    expect(outroPath({ outro: '../b/outro.json' }, '/x/a')).toBe(path.resolve('/x/b/outro.json'));
  });
  it('外すには理由が要る', () => {
    expect(outroPath({ outro: { skip: '横長のまとめ動画' } }, '/x')).toBeNull();
    for (const outro of [false, null, '', {}, { skip: '' }, { skip: ' ' }, { skip: true }]) expect(() => outroPath({ outro }, '/x')).toThrow('理由');
  });
  it('テロップ・声・効果音を、本編の終わりの後ろへずらす', () => {
    const o = loadOutro({ voice }, '/x', 10);
    for (const x of [...o.captions, ...o.lines, ...o.sfx]) {
      expect(x.at).toBeGreaterThanOrEqual(10);
      expect(x.at).toBeLessThan(10 + o.clip.dur);
    }
    for (const c of o.captions) expect(c.at + c.dur).toBeLessThanOrEqual(10 + o.clip.dur + 0.001);
  });
  it('本編に声がなければ、締めもテロップだけにする', () => {
    expect(loadOutro({}, '/x', 0).lines).toEqual([]);
    expect(loadOutro({}, '/x', 0).captions).toHaveLength(2);
  });
  it('標準の締めは素材がそろっていて、声とテロップが同じ言葉', () => {
    const o = loadOutro({ voice }, '/x', 0);
    for (const f of [o.clip.src, ...o.lines.map((l) => l.file)]) expect(fs.existsSync(f)).toBe(true);
    const plain = (s) => s.replace(/[*|\n。]/g, '');
    expect(o.captions.map((c) => plain(c.text))).toEqual(o.lines.map((l) => plain(l.text)));
  });
  it('標準の締めは「プロフィール」ではなく「チャンネル名」を押す案内で、エンドカードも合わせた版を使う', () => {
    const o = loadOutro({ voice }, '/x', 0);
    const text = o.captions.map((c) => c.text).join('');
    expect(text).toContain('チャンネル名');
    expect(text).not.toContain('プロフィール');
    expect(path.basename(o.endcard)).toBe('video-endcard-channel-1080x1920.png');
    expect(fs.existsSync(o.endcard)).toBe(true);
  });
});
