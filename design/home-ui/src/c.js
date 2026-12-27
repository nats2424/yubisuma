const NAMES = (f) => Object.values(GAMES).filter(f).map((g) => g.name).join('・');
// 文言も min/maxPlayers から作り、ゲームの人数が変わっても食い違わないようにする
const WHO = {
  1: { label: 'ひとりで試せる', fits: (g) => g.min <= 1 || g.cpu, note: () => 'どれも CPU と遊べます', order: ['solo', 'create', 'join'], sub: 'URL を送って、友達を呼ぶ' },
  2: { label: '2人で遊べる', fits: (g) => g.min <= 2 && g.max >= 2, note: () => `${NAMES((g) => g.min > 2)}は3人から`, order: ['create', 'join', 'solo'], sub: 'URL を送って、友達を呼ぶ' },
  3: { label: '3人以上で遊べる', fits: (g) => g.max >= 3, note: () => `${NAMES((g) => g.max < 10)}は6人まで、ほかは10人まで`, order: ['create', 'join', 'solo'], sub: 'URL を送って、みんなを呼ぶ' },
};
let who = '3';
function applyWho() {
  const w = WHO[who];
  let count = 0;
  for (const b of $$('.tile')) {
    const ok = w.fits(GAMES[b.dataset.game]);
    b.closest('li').hidden = !ok;
    if (ok) count++;
  }
  $('#c-h').textContent = `${w.label} ${count}つ`;
  $('#c-note').textContent = `押して選べます。${w.note()}`;
  $('#c-empty').hidden = count > 0;
  $('#c-practice').hidden = who !== '1';
  $('#c-create-sub').textContent = w.sub;
  const act = $('#c-act');
  act.append(...w.order.map((d) => $(`[data-dest="${d}"]`, act)));
}
for (const r of $$('input[name="who"]'))
  r.addEventListener('change', () => {
    who = r.value;
    applyWho();
  });
// 戻る操作でブラウザがラジオの選択を復元することがあるので、表示を実際の選択に合わせてから始める
who = $('input[name="who"]:checked').value;
applyWho();
ACTIONS.card = (b) => openGame(b.dataset.game, who === '1');
