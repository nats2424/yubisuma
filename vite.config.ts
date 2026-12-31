/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react';
import { configDefaults } from 'vitest/config';
import { defineConfig, loadEnv } from 'vite';

// node の型（@types/node）を足さずに済むよう、URL（DOM の型）で絶対パスにする
const here = (p: string) => decodeURIComponent(new URL(p, import.meta.url).pathname);

export default defineConfig(({ mode }) => {
  // PLiCy 版（npm run build:plicy）：おためし部屋だけを dist-plicy/ に出す。本番のビルド（dist/）には影響しない。
  // - 入口は plicy/index.html。PLiCy は zip を自分のサーバーの下の階層に置くので、base は相対（'./'）
  // - public/（_redirects・Search Console の確認ファイル・sitemap など本家用のファイル）は入れない
  // - Trial.tsx の '../App' を src/plicy/nav.ts に差し替え、部屋（Supabase の通信）と計測を束ねない
  if (mode === 'plicy') {
    return {
      plugins: [react()],
      root: here('./plicy'),
      envDir: here('.'),
      base: './',
      publicDir: false,
      resolve: { alias: [{ find: /^\.\.\/App$/, replacement: here('./src/plicy/nav.ts') }] },
      build: { outDir: here('./dist-plicy'), emptyOutDir: true },
      server: { fs: { allow: [here('.')] } },
    };
  }
  return {
    plugins: [react()],
    // GitHub Pages などサブパスに置く場合は VITE_BASE=/yubisuma/ のように指定する
    base: loadEnv(mode, '.', '').VITE_BASE || '/',
    // エージェント用の git worktree（.claude/worktrees）内のテストを拾わない
    test: { exclude: [...configDefaults.exclude, '.claude/**'] },
  };
});
