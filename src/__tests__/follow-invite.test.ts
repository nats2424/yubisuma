// 結果の画面の「公式 SNS への誘い」：リンク先が公式アカウント（@patto_works）だけであることを確かめる。
// 個人のアカウントや別のハンドルへつながると、PATTO を実名と結びつけない方針が崩れるため
import { describe, expect, it } from 'vitest';
import followInvite from '../components/FollowInvite.tsx?raw';
import indexHtml from '../../index.html?raw';

const links = [...followInvite.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);

describe('FollowInvite（公式 SNS への誘い）', () => {
  it('X・YouTube・Instagram の公式アカウントだけにつながる', () => {
    expect(links).toEqual(['https://x.com/patto_works', 'https://www.youtube.com/@patto_works', 'https://www.instagram.com/patto_works/']);
  });

  it('どのリンクも index.html の公式 SNS（sameAs）と同じ', () => {
    for (const url of links) expect(indexHtml).toContain(`"${url}"`);
  });

  it('新しいタブで開くリンクは、開いた先から元の画面を触れないようにしている', () => {
    const tags = [...followInvite.matchAll(/<a\b[^>]*>/g)].map((m) => m[0]);
    expect(tags.length).toBe(3);
    for (const t of tags) expect(t).toContain('rel="noopener"');
  });

  it('録画モードでは出さない（SNS 用の動画に宣伝が映らないように）', () => {
    expect(followInvite).toContain('if (isRecordingMode()) return null;');
  });
});
