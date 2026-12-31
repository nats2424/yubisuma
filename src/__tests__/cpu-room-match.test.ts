import { describe, expect, it } from 'vitest';
import { supportsCpu } from '../games/cpu/members';
import type { MatchState } from '../games/match/logic';
import type { RoomState } from '../room/logic';
import { createSimRoom } from './sim/harness';

// 一致ゲームも「CPU を入れて始める」に対応する（ほかの CPU 対応ゲームとそろえる）。
// 最少 2 人なので、ホスト 1 人の部屋に CPU が 1 人入る。CPU は書くだけで、まとめる・こうげき！は人間とタイマーに任せる

const matchOf = (s: RoomState | null) => s?.game?.state as MatchState | undefined;

describe('一致ゲーム：オンラインの部屋で CPU を入れて始める', () => {
  it('対応ゲームに入っている', () => {
    expect(supportsCpu('match')).toBe(true);
  });

  it('ホスト 1 人 + CPU 1 人で始まり、CPU が毎問書いて、最後まで進む', () => {
    const r = createSimRoom({ ids: ['p_a'], seed: 11 });
    r.settle(3000);
    const host = r.peers.p_a.engine;
    host.dispatch({ type: 'selectGame', gameId: 'match' });
    r.settle(300);
    host.dispatch({ type: 'startGame', online: [...host.getSnapshot().online], cpu: 1 });
    r.settle(300);
    expect(host.getSnapshot().state?.game?.cpus?.map((c) => c.id)).toEqual(['cpu-1']);

    // 人間は CPU と同じ答えを書く（そろえばダメージが入る）。CPU が書くまで待ってから書く
    let over = false;
    for (let i = 0; i < 600 && !over; i++) {
      r.settle(500);
      const s = matchOf(host.getSnapshot().state);
      if (!s) continue;
      over = s.phase === 'over';
      const cpuAnswer = s.answers['cpu-1'];
      if (s.phase === 'write' && cpuAnswer && !Object.hasOwn(s.answers, 'p_a')) {
        host.dispatch({ type: 'game', action: { type: 'write', round: s.round, text: cpuAnswer } });
      }
    }
    expect(over).toBe(true);
    const s = matchOf(host.getSnapshot().state)!;
    expect(s.log.length).toBeGreaterThan(0);
    for (const l of s.log) expect(l.answers['cpu-1']).toBeTruthy();
    // 2 人そろった問ではダメージが入っている
    expect(s.log.some((l) => l.damage > 0)).toBe(true);
  });
});
