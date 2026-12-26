// 本番の部屋接続（Realtime Broadcast）が生きているかの監視：
// 使い捨ての部屋名で参加し、自分宛てに 1 通送って戻ってくるかを見る。
// 環境変数：SUPABASE_URL, SUPABASE_ANON_KEY。キーはログに出さない。
import { RealtimeClient } from '@supabase/supabase-js';

const base = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_ANON_KEY;
if (!base || !key) {
  console.error('::error::SUPABASE_URL / SUPABASE_ANON_KEY が設定されていません');
  process.exit(1);
}
const url = new URL('realtime/v1', base.endsWith('/') ? base : `${base}/`);
url.protocol = url.protocol.replace('http', 'ws');

const client = new RealtimeClient(url.href, { params: { apikey: key }, accessToken: async () => key });
const channel = client.channel(`sukima-monitor:${Date.now()}`, { config: { broadcast: { self: true, ack: false } } });

const result = await new Promise((resolve) => {
  const timer = setTimeout(() => resolve('タイムアウト（20 秒）'), 20000);
  channel.on('broadcast', { event: 'ping' }, () => {
    clearTimeout(timer);
    resolve('ok');
  });
  channel.subscribe((status) => {
    if (status === 'SUBSCRIBED') void channel.send({ type: 'broadcast', event: 'ping', payload: { t: 0 } });
    else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
      clearTimeout(timer);
      resolve(`参加できません (${status})`);
    }
  });
});
await client.removeChannel(channel).catch(() => {});
await client.disconnect();
if (result !== 'ok') {
  console.error(`::error::部屋接続の監視に失敗: ${result}`);
  process.exit(1);
}
console.log('realtime-check: OK');
process.exit(0);
