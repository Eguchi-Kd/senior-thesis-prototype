"use client";

import dynamic from "next/dynamic";

// 研究2の本実験（/study?g=1〜4）。/desk と同じく SSR を無効にして描画する
const StudyClient = dynamic(() => import("./StudyClient"), { ssr: false });

export default function StudyPage() {
  return <StudyClient />;
}
