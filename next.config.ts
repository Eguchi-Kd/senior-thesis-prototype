import type { NextConfig } from "next";
import { BASE_PATH } from "./lib/basePath";

const nextConfig: NextConfig = {
  output: "export",
  basePath: BASE_PATH,
  trailingSlash: true,
  images: { unoptimized: true },
  // 作業フォルダ（既定 .next）。開発サーバーと確認用のビルドを同時に動かすときに別のフォルダを指定し、
  // 互いのファイルが混ざって「missing bootstrap script」になるのを防ぐ（例：NEXT_DIST_DIR=.next-claude）
  distDir: process.env.NEXT_DIST_DIR || ".next",
};

export default nextConfig;
