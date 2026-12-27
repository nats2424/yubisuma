/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react';
import { configDefaults } from 'vitest/config';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  // Cloudflare Pages がビルドのときに入れる枝の名前。main 以外（プレビュー）だと分かったときだけ、試作のページ（lab.html）も作る。
  // 名前が取れないときは作らない：承認前の試作が本番に出ないように、分からなければ含めない側に倒す
  const branch = env.CF_PAGES_BRANCH;
  const withLab = Boolean(branch) && branch !== 'main';
  return {
    plugins: [react()],
    // GitHub Pages などサブパスに置く場合は VITE_BASE=/yubisuma/ のように指定する
    base: env.VITE_BASE || '/',
    build: { rolldownOptions: { input: withLab ? ['index.html', 'lab.html'] : ['index.html'] } },
    // エージェント用の git worktree（.claude/worktrees）内のテストを拾わない
    test: { exclude: [...configDefaults.exclude, '.claude/**'] },
  };
});
