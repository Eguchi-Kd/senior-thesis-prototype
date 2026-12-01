"use client";

import dynamic from "next/dynamic";

// 研究2の遅延テスト（本実験の1週間後）。参加者コードを入力して受ける
const DelayedClient = dynamic(() => import("./DelayedClient"), { ssr: false });

export default function DelayedPage() {
  return <DelayedClient />;
}
