import type { NextConfig } from "next";
import { BASE_PATH } from "./lib/basePath";

const nextConfig: NextConfig = {
  output: "export",
  basePath: BASE_PATH,
  trailingSlash: true,
  images: { unoptimized: true },
  // 作業フォルダ（既定 .next）。開発サーバーを2つ同時に動かすときに別のフォルダを指定する（例：NEXT_DIST_DIR=.next-claude）。
  // 注意：output: "export" の next build では distDir は「書き出し先」になるだけで、ビルドの作業ファイルは常に .next に書かれる。
  // 開発サーバーを動かしたまま pnpm build すると .next が上書きされ、画面が真っ白・JS が 404 になる。
  // ビルドの確認は開発サーバーを止めてから行うか、別の作業ツリー（git worktree）で行う
  distDir: process.env.NEXT_DIST_DIR || ".next",
};

export default nextConfig;
