"use client";

import dynamic from "next/dynamic";

// 照合型ゲーム本編（/desk）。app/game/page.tsx と同じく SSR を無効にして描画する。
const DeskClient = dynamic(() => import("./DeskClient"), { ssr: false });

export default function DeskPage() {
  return <DeskClient />;
}
