"use client";

import { useEffect, useState } from "react";
import { Portrait, type Expression } from "../Portrait";
import { asset } from "@/lib/basePath";

/**
 * 相談者の段階（改善計画4 段階4）：
 * いない → 横向きの歩き姿（黒）で左から歩いてくる → 正面を向く（黒） → 色が付く → 待つ（呼吸）
 * → 正面のまま黒くなる → 横向きの歩き姿（黒）で右へ去る
 */
export type EntrantPhase = "hidden" | "walkIn" | "turn" | "reveal" | "idle" | "turnAway" | "walkOut";

/** 歩いてくる時間（参考動画：約0.8秒）、振り向く時間、色が付く時間（約0.2秒） */
export const WALK_MS = 800;
export const TURN_MS = 150;
export const REVEAL_MS = 200;

/**
 * 全員共通の歩きアニメ（PixelLab、右向き、黒いシルエットで見せる）。WALK_FRAMES コマを横に並べた1枚の画像。
 * 歩き姿は全身なので、正面の絵と頭の高さ・大きさがそろうよう、WALK_SCALE 倍に拡大して頭の位置を合わせる。
 * 腰から下はガラスの下端（カウンター）で切れる
 */
const WALK_SHEET = "/desk/walk/walk_east.png";
const WALK_FRAMES = 6;
/** 1コマの表示時間（ms） */
const WALK_FRAME_MS = 100;
/** 歩き姿の表示倍率（正面の絵の大きさに対する倍率） */
const WALK_SCALE = 1.7;
/** 歩き姿の1コマの中で、頭のてっぺんの位置（高さに対する割合） */
const WALK_HEAD_TOP = 0.105;
/** 正面の絵の中で、頭のてっぺんの位置（96×96 の絵の約18%） */
const PORTRAIT_HEAD_TOP = 0.18;

interface Props {
  portraitId: string;
  expression: Expression;
  fallback: string;
  phase: EntrantPhase;
  /** ガラス部分の高さ（相談者の大きさの基準） */
  glassH: number;
  onShown?: () => void;
}

// ガラス越しの相談者（参考動画 docs/登場シーン.mp4 に合わせる）。枠・背景なしの透過画像を大きく置き、下端はカウンターで切れる。
// 歩く間は全員共通の横向きの歩き姿（黒いシルエット）、止まると正面の絵に変わり（振り向き）、約0.2秒で本来の色になる。
// 待っている間はわずかに上下（呼吸）
export function Entrant({ portraitId, expression, fallback, phase, glassH, onShown }: Props) {
  // 歩きアニメの画像が読めなかったら、正面の絵を黒にして横へ滑らせる（改善計画3 までの動き）
  const [walkFailed, setWalkFailed] = useState(false);
  if (phase === "hidden") return null;
  // 96×96 の絵の中で人物は下寄りの約6割。ガラスの高さの約1.25倍で描き、頭が吹き出しの下に来るようにする
  const size = Math.round(glassH * 1.25);
  const walking = phase === "walkIn" || phase === "walkOut";
  const dark = phase !== "reveal" && phase !== "idle";
  const showWalker = walking && !walkFailed;
  const walkSize = Math.round(size * WALK_SCALE);
  return (
    <div
      className={`entrant absolute left-1/2 ${phase === "walkIn" ? "entrant-walkin" : phase === "walkOut" ? "entrant-walkout" : ""}`}
      // 相談者の絵は胴体が画像の下端まで描いてある（改善計画4 段階3）ので、下端をガラスの下端にそろえる
      style={{ bottom: 0, width: size, height: size, transform: "translateX(-50%)" }}
    >
      <div
        className={walking ? "entrant-bob" : phase === "idle" ? "entrant-breathe" : ""}
        style={{
          width: "100%",
          height: "100%",
          filter: dark ? "brightness(0)" : "brightness(1)",
          // 色が付くときは段階的に（3段）。黒くなるときはすぐ
          transition: dark ? "none" : `filter ${REVEAL_MS}ms steps(3, end)`,
        }}
      >
        {showWalker ? (
          <div
            aria-hidden
            className="walk-sprite pixelated absolute left-1/2"
            style={{
              width: walkSize,
              height: walkSize,
              top: Math.round(size * PORTRAIT_HEAD_TOP - walkSize * WALK_HEAD_TOP),
              transform: "translateX(-50%)",
              backgroundImage: `url(${asset(WALK_SHEET)})`,
              backgroundSize: `${WALK_FRAMES * 100}% 100%`,
              animationDuration: `${WALK_FRAMES * WALK_FRAME_MS}ms`,
              animationTimingFunction: `steps(${WALK_FRAMES}, jump-none)`,
            }}
          />
        ) : (
          <Portrait id={portraitId} expression={expression} fallback={fallback} size={size} bare onShown={onShown} />
        )}
      </div>
      {/* 歩きアニメの画像が読めるかを確かめる（読めなければ正面の絵で代わりに歩く） */}
      {/* eslint-disable-next-line @next/next/no-img-element -- 読み込み確認だけの見えない画像 */}
      {showWalker && <img src={asset(WALK_SHEET)} alt="" aria-hidden className="hidden" onError={() => setWalkFailed(true)} />}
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
