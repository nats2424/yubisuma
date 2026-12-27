// 3 案の共通の動き。本物の部屋・通信・保存・計測は持たない（試作で本番のデータや統計に触らないため）
const GAMES = __GAMES__;
const DEFAULT_GAME = '__DEFAULT__';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const sheet = $('#sheet');
const ctx = { game: null, name: '' };
let opener = null;

function step(name) {
  for (const s of $$('[data-step]', sheet)) s.hidden = s.dataset.step !== name;
  sheet.setAttribute('aria-labelledby', 't-' + name);
  if (!sheet.open) {
    // Safari は押したボタンにフォーカスが付かないので、戻り先を自分で覚えておく
    sheet.showModal();
  }
  $(`[data-step="${name}"] [data-focus]`, sheet).focus();
}
function setErr(form, text, input) {
  $('.err', form).textContent = text;
  for (const i of $$('input', form)) i.removeAttribute('aria-invalid');
  if (input) {
    input.setAttribute('aria-invalid', 'true');
    input.focus();
  }
}
// アイコンは画面にある SVG を複製する（文字列から HTML を作らない）
function putIcon(box, id) {
  const src = $(`[data-icon="${id}"] svg`);
  box.replaceChildren(...(src ? [src.cloneNode(true)] : []));
}

function openCreate(game = null) {
  ctx.game = game;
  const row = $('#create-game');
  row.hidden = !game;
  if (game) {
    putIcon($('.ico', row), game);
    $('.nm', row).textContent = GAMES[game].name;
  }
  $('#create-name').value = ctx.name;
  setErr($('#form-create'), '');
  step('create');
}
function openJoin() {
  $('#join-code').value = '';
  $('#join-name').value = ctx.name;
  setErr($('#form-join'), '');
  step('join');
}
function openSolo() { step('solo'); }
function openGame(id, soloFirst = false) {
  const g = GAMES[id];
  ctx.game = id;
  putIcon($('#game-ico'), id);
  $('#t-game').textContent = g.name;
  $('#game-tag').textContent = g.tagline;
  $('#game-meta').textContent = `${g.min}〜${g.max}人 · ${g.minutes}`;
  const make = $('#game-create');
  const cpu = $('#game-cpu');
  cpu.hidden = !g.cpu;
  // いまの人数に合う方を主ボタンにして上に置く
  make.classList.toggle('primary', !soloFirst);
  cpu.classList.toggle('primary', soloFirst);
  make.parentNode.append(...(soloFirst ? [cpu, make] : [make, cpu]));
  step('game');
}
function done(title, big, lines) {
  $('#t-done').textContent = title;
  $('#done-big').textContent = '（試作）' + big;
  $('#done-lines').replaceChildren(
    ...lines.map((t) => {
      const p = document.createElement('p');
      p.textContent = t;
      return p;
    }),
  );
  step('done');
}
function playCpu(id) {
  done('CPU と遊ぶ', `ここで「${GAMES[id].name}」が CPU 3 人と始まります`, ['名前も登録もいりません。']);
}

$('#form-create').addEventListener('submit', (e) => {
  e.preventDefault();
  const i = $('#create-name');
  const n = i.value.trim();
  if (!n) return setErr(e.target, 'ニックネームを入力してください', i);
  ctx.name = n;
  const g = GAMES[ctx.game ?? DEFAULT_GAME].name;
  done('部屋ができました', 'ここで部屋ができて、URL を送る画面になります', [
    `あなたの名前：${n}`,
    ctx.game ? `選んだゲーム：${g}` : `最初のゲーム：${g}（部屋の中で変えられます）`,
  ]);
});
$('#form-join').addEventListener('submit', (e) => {
  e.preventDefault();
  const c = $('#join-code');
  const i = $('#join-name');
  if (c.value.length !== 4) return setErr(e.target, '4文字のルームコードを入力してください', c);
  const n = i.value.trim();
  if (!n) return setErr(e.target, 'ニックネームを入力してください', i);
  ctx.name = n;
  done('部屋に入ります', `ここで「${c.value}」の部屋に入ります`, [`あなたの名前：${n}`]);
});
const fixCode = () => {
  const c = $('#join-code');
  c.value = c.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
};
// 日本語入力の変換中に書き換えると文字が二重になる端末があるので、変換が終わってから整える
$('#join-code').addEventListener('input', (e) => { if (!e.isComposing) fixCode(); });
$('#join-code').addEventListener('compositionend', fixCode);

const ACTIONS = {
  create: () => openCreate(),
  join: openJoin,
  solo: openSolo,
  practice: () => done('ひとり用ミニゲーム', 'ここでひとり用ミニゲームが始まります', ['ライフ__LIVES__つで、どこまで行ける？']),
  cpu: (b) => playCpu(b.dataset.game),
  'game-create': () => openCreate(ctx.game),
  'game-cpu': () => playCpu(ctx.game),
  privacy: () => done('匿名の利用統計について', 'ここで利用統計の説明が開きます', ['この試作は、何も記録も送信もしません。']),
  close: () => sheet.close(),
};
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (!b) return;
  e.preventDefault();
  if (!sheet.contains(b)) opener = b;
  ACTIONS[b.dataset.act]?.(b);
});
// 余白（::backdrop）のタップは dialog 自身へのクリックとして届く。内側の余白と区別するため座標で見る
sheet.addEventListener('click', (e) => {
  if (e.target !== sheet) return;
  const r = sheet.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) sheet.close();
});
sheet.addEventListener('close', () => opener?.focus());
