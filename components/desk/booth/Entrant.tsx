"use client";

import { useEffect, useState } from "react";
import { Portrait, type Expression } from "../Portrait";

/** 相談者の段階：いない → 黒いシルエットで歩いてくる → 色が付く → 待つ（呼吸） → 黒くなって去る */
export type EntrantPhase = "hidden" | "walkIn" | "reveal" | "idle" | "walkOut";

/** 歩いてくる時間（参考動画：約0.8秒）と、色が付く時間（約0.2秒） */
export const WALK_MS = 800;
export const REVEAL_MS = 200;
/** 人物の最下行を窓枠の裏に隠す深さ（px） */
const SILL_HIDE_PX = 8;
/** 窓枠の高さ（ガラスの高さに対する割合） */
export const SILL_RATIO = 0.12;

interface Props {
  portraitId: string;
  expression: Expression;
  fallback: string;
  phase: EntrantPhase;
  /** ガラス部分の高さ（相談者の大きさの基準） */
  glassH: number;
  /** ガラスの下端の窓枠の高さ。人物の最下行（胸の切れ目）をこの裏に隠す */
  sillH: number;
  onShown?: () => void;
}

// ガラス越しの相談者（参考動画 docs/登場シーン.mp4 に合わせる）。枠・背景なしの透過画像を大きく置き、下端はカウンターで切れる。
// 歩く間は黒いシルエットで上下に揺れ、止まると約0.2秒で本来の色になる。待っている間はわずかに上下（呼吸）
export function Entrant({ portraitId, expression, fallback, phase, glassH, sillH, onShown }: Props) {
  // 人物が描かれている最下行（画像の高さに対する割合）。画像を読み込んだ時に測る（Portrait の onMeasure）
  const [opaqueBottom, setOpaqueBottom] = useState<number | null>(null);
  if (phase === "hidden") return null;
  // 96×96 の絵の中で人物は下寄りの約6割。ガラスの高さの約1.25倍で描き、頭が吹き出しの下に来るようにする
  const size = Math.round(glassH * 1.25);
  // 人物の最下行が窓枠の上端から SILL_HIDE_PX だけ下（窓枠の裏）に来るように置く。測れなければ従来の固定値
  const bottom = opaqueBottom === null ? -Math.round(size * 0.06) : Math.round(sillH - SILL_HIDE_PX - (1 - opaqueBottom) * size);
  const dark = phase === "walkIn" || phase === "walkOut";
  return (
    <div
      className={`entrant absolute left-1/2 ${phase === "walkIn" ? "entrant-walkin" : phase === "walkOut" ? "entrant-walkout" : ""}`}
      style={{ bottom, width: size, height: size, transform: "translateX(-50%)" }}
    >
      <div
        className={phase === "walkIn" || phase === "walkOut" ? "entrant-bob" : phase === "idle" ? "entrant-breathe" : ""}
        style={{
          width: "100%",
          height: "100%",
          filter: dark ? "brightness(0)" : "brightness(1)",
          // 色が付くときは段階的に（3段）。去るときはすぐ黒くなる
          transition: `filter ${REVEAL_MS}ms steps(3, end)`,
        }}
      >
        <Portrait id={portraitId} expression={expression} fallback={fallback} size={size} bare onShown={onShown} onMeasure={setOpaqueBottom} />
      </div>
    </div>
  );
}

/** 吹き出しを積み重ねる（最大3つ）。新しいものほど下。白い枠が先に出て、文字が打たれる。
 *  ガラスの下側から上へ積む。3つ積むと顔に少し重なるが、読みやすさを優先する */
export function SpeechStack({ lines, chars = 35 }: { lines: string[]; chars?: number }) {
  const shown = lines.slice(-3);
  return (
    <div className="pointer-events-none absolute bottom-1 right-1 z-10 flex w-[90%] flex-col items-end gap-1">
      {shown.map((text, i) => (
        // 行ごとに key を変えず、同じ吹き出しは打ち直さない（積み重なって上へずれる）
        <Bubble key={`${lines.length - shown.length + i}:${text}`} text={text} msPerChar={chars} />
      ))}
    </div>
  );
}

function Bubble({ text, msPerChar }: { text: string; msPerChar: number }) {
  const [n, setN] = useState(0);
  // 白い枠が先に出て（約0.15秒）、それから文字が打たれる
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setReady(true), 150);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    if (!ready || n >= text.length) return;
    const t = setTimeout(() => setN((v) => v + 1), msPerChar);
    return () => clearTimeout(t);
  }, [ready, n, text.length, msPerChar]);
  return (
    <p
      className="font-pixel min-h-6 rounded-sm bg-[var(--desk-paper)] px-1.5 py-0.5 text-[14px] leading-snug text-[var(--desk-ink)] shadow-[0_0_0_2px_var(--desk-ink)]"
      style={{ minWidth: "60%" }}
    >
      {text.slice(0, n)}
      {/* 打ち終わるまでは、残りを透明にして吹き出しの大きさを先に確保する */}
      <span className="opacity-0">{text.slice(n)}</span>
    </p>
  );
}

/** 文字が打ち終わるまでの時間（書類を出すタイミングの計算に使う） */
export function typingMs(text: string, msPerChar = 35): number {
  return 150 + text.length * msPerChar;
}
