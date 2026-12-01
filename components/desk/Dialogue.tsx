"use client";

import { useEffect, useState } from "react";
import { SPEAKER_NAME, type Line } from "@/lib/desk/story";
import { Portrait } from "./Portrait";
import { playSound } from "@/lib/desk/sfx";

interface Props {
  lines: Line[];
  /** 全部読み終えた／スキップしたときに呼ぶ */
  onDone: (skipped: boolean) => void;
  /** 進むボタンの文言（最後の行） */
  doneLabel?: string;
}

const CHARS_PER_TICK = 2;
const TICK_MS = 28;

// 会話（タイプライタ表示）。会話の枠のどこをクリックしても進む（打ち途中なら全文表示→次の行）。
// 「次へ」ボタンは置かず、打ち終えたら右下で ▼ が点滅して「クリックで進む」ことを示す。Enter・スペースでも進む。
// 「スキップ」でいつでも終えられる
export function Dialogue({ lines, onDone, doneLabel = "はじめる" }: Props) {
  const [index, setIndex] = useState(0);
  const [shown, setShown] = useState(0);
  const line = lines[index];
  const full = line ? line.text.length : 0;
  const finished = shown >= full;

  useEffect(() => {
    setShown(0);
  }, [index]);

  useEffect(() => {
    if (finished) return;
    const t = setTimeout(() => setShown((n) => Math.min(full, n + CHARS_PER_TICK)), TICK_MS);
    return () => clearTimeout(t);
  }, [shown, finished, full]);

  const last = index === lines.length - 1;
  const advance = () => {
    if (!finished) return setShown(full);
    if (last) onDone(false);
    else {
      playSound("dialogue");
      setIndex(index + 1);
    }
  };

  if (!line) return null;

  // 黒地に白い文字（原作の控えめな語り口）。下に話し手の顔と名前、右下に進むボタン
  return (
    <div
      className="night-screen flex h-full cursor-pointer flex-col justify-end rounded-sm p-3 select-none"
      role="button"
      tabIndex={0}
      aria-label={last && finished ? `${doneLabel}（クリック）` : "クリックで会話を進める"}
      onClick={advance}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          advance();
        }
      }}
    >
      <div className="flex gap-3">
        <Portrait id={line.speaker} fallback={SPEAKER_NAME[line.speaker][0]} size={72} />
        <div className="min-w-0 flex-1">
          <p className="font-pixel text-sm font-bold tracking-widest text-[var(--desk-ash)]">{SPEAKER_NAME[line.speaker]}</p>
          <p className="font-pixel min-h-[3.2em] text-lg leading-relaxed" aria-live="polite">
            {line.text.slice(0, shown)}
            {!finished && <span className="animate-pulse">▌</span>}
          </p>
        </div>
      </div>
      <div className="mt-2 flex items-center justify-between border-t border-[var(--desk-shadow)] pt-1">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation(); // 枠のクリック（会話を進める）にしない
            onDone(true);
          }}
          className="font-pixel min-h-11 px-3 text-base text-[var(--desk-ash)]"
        >
          スキップ ≫
        </button>
        <span className="font-pixel text-sm text-[var(--desk-slate)]">
          {index + 1} / {lines.length}
        </span>
        {/* 打ち終えたら ▼ が点滅（クリックで進める合図）。最後の行では行き先も小さく添える */}
        <span className="font-pixel flex min-h-11 items-center gap-2 px-2 text-base text-[var(--desk-paper)]" aria-hidden>
          {finished && last && <span className="text-sm text-[var(--desk-ash)]">{doneLabel}</span>}
          <span className={finished ? "dialogue-next-dot" : "invisible"}>▼</span>
        </span>
      </div>
    </div>
  );
}
