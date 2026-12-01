"use client";

import { INTRO, type Line } from "@/lib/desk/story";
import { Dialogue } from "./Dialogue";

interface Props {
  onDone: (skipped: boolean) => void;
  /** 研究モードでは「3日間」と言わない導入を渡す */
  lines?: Line[];
  doneLabel?: string;
}

// 導入：主任の挨拶3コマ（スキップ可）
export function IntroScreen({ onDone, lines = INTRO, doneLabel = "1日目へ" }: Props) {
  return (
    <main className="night-screen h-dvh p-3">
      <Dialogue lines={lines} onDone={onDone} doneLabel={doneLabel} />
    </main>
  );
}
