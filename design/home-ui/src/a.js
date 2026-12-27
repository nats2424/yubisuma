const filter = { n: null, cat: null, scene: null };
// 人数は registry の min/maxPlayers で判定する。「ひとり」だけは CPU と遊べるゲームも含める（クイズ大会は 2 人からだが CPU となら遊べる）
const fitsN = (g, n) => !n || (n === '1' ? g.min <= 1 || g.cpu : n === '2' ? g.min <= 2 && g.max >= 2 : n === '3-6' ? g.min <= 3 && g.max >= 6 : g.max >= 10);
function applyFilter() {
  let count = 0;
  for (const b of $$('.catalog-item')) {
    const g = GAMES[b.dataset.game];
    const ok = fitsN(g, filter.n) && (!filter.cat || g.cat === filter.cat) && (!filter.scene || g.scenes.includes(filter.scene));
    b.closest('li').hidden = !ok;
    if (ok) count++;
  }
  for (const c of $$('.chip')) c.setAttribute('aria-pressed', String(filter[c.dataset.f] === c.dataset.v));
  $('#a-count').textContent = count ? `${count}つのゲーム` : '0件';
  $('#a-empty').hidden = count > 0;
  // 0 件のときは案内の中のボタンだけにして、同じボタンを 2 つ並べない
  $('#a-reset').hidden = !count || !Object.values(filter).some(Boolean);
  $('#a-hint').textContent = filter.n === '1' ? '押すと、CPU と試せます' : '押すと、そのゲームで部屋を作れます';
}
for (const c of $$('.chip'))
  c.addEventListener('click', () => {
    const { f, v } = c.dataset;
    filter[f] = filter[f] === v ? null : v;
    applyFilter();
  });
for (const id of ['#a-reset', '#a-reset2'])
  $(id).addEventListener('click', () => {
    filter.n = filter.cat = filter.scene = null;
    applyFilter();
    // 押したボタンが消えるので、フォーカスを迷子にしない
    $('.chip').focus();
  });
ACTIONS.card = (b) => (filter.n === '1' ? playCpu(b.dataset.game) : openCreate(b.dataset.game));
