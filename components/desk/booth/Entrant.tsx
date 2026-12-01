"use client";

import { useEffect, useState } from "react";
import { Portrait, type Expression } from "../Portrait";
import { asset } from "@/lib/basePath";

/**
 * 相談者の段階（改善計画5 段階2）：
 * いない → 横向きの歩き姿（黒・奥）で左から歩いてくる → 正面を向く（黒・奥）
 * → 3歩で窓口へ近づきながら、黒から少しずつ本来の色になる → 待つ（呼吸）
 * → 3歩で後ろへ下がりながら、少しずつ黒くなる → 横向きの歩き姿（黒・奥）で右へ去る
 */
export type EntrantPhase = "hidden" | "walkIn" | "turn" | "approach" | "idle" | "retreat" | "walkOut";

/** 歩いてくる時間・歩いて去る時間（改善計画7 で 0.8→1.0秒、0.7→0.9秒に少し延ばした）、振り向く時間、3歩で近づく（下がる）時間。
 *  CSS の横移動の時間と、BoothScreen の段取りはこの値に合わせて動く */
export const WALK_MS = 1000;
export const WALK_OUT_MS = 900;
export const TURN_MS = 150;
export const STEP_MS = 600;
/** 奥（横に歩く・振り向く位置）にいるときの大きさと、窓口の前に来たときの大きさ。
 *  相談者がガラスの外にいると一目で分かるよう、窓口の前でも原寸より小さく（一歩奥に）見せる。
 *  desk.css の entrant-approach / entrant-retreat の始まりと終わりの値と同じにする */
const FAR_SCALE = 0.74;
const NEAR_SCALE = 0.9;

/**
 * 全員共通の歩きアニメ（PixelLab、右向き、黒いシルエットで見せる）。WALK_FRAMES コマを横に並べた1枚の画像。
 * 歩き姿は全身なので、正面の絵と頭の高さ・大きさがそろうよう、WALK_SCALE 倍に拡大して頭の位置を合わせる。
 * 腰から下はガラスの下端（カウンター）で切れる
 */
const WALK_SHEET = "/desk/walk/walk_east.png";
const WALK_FRAMES = 6;
/** 1コマの表示時間（ms）。足の運びと横の進み方が合うよう少し速める（改善計画6 段階1） */
const WALK_FRAME_MS = 90;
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

// ガラス越しの相談者（参考動画 docs/登場シーン.mp4 に合わせる）。枠・背景なしの透過画像を大きく置き、下端はカウンターの裏に隠れる。
// 歩く間は全員共通の横向きの歩き姿（黒いシルエット）で奥を通り、止まると正面の絵に変わって（振り向き）3歩前へ出る。
// 近づくほど大きく、黒から少しずつ本来の色になる。待っている間はわずかに上下（呼吸）
export function Entrant({ portraitId, expression, fallback, phase, glassH, onShown }: Props) {
  // 歩きアニメの画像が読めなかったら、正面の絵を黒にして横へ滑らせる（改善計画3 までの動き）
  const [walkFailed, setWalkFailed] = useState(false);
  if (phase === "hidden") return null;
  // 96×96 の絵の中で人物は下寄りの約6割。ガラスの高さの約1.25倍で描き、頭が吹き出しの下に来るようにする
  const size = Math.round(glassH * 1.25);
  const walking = phase === "walkIn" || phase === "walkOut";
  // 色：歩く・振り向く間は黒。近づく間に黒→本来の色、下がる間に本来の色→黒へ、なめらかに変える
  const lit = phase === "approach" || phase === "idle";
  const fading = phase === "approach" || phase === "retreat";
  // 遠近：奥では小さく、窓口の前では元の大きさ。近づく・下がる間は CSS のアニメーションで3歩に分けて変える
  const depthClass = phase === "approach" ? "entrant-approach" : phase === "retreat" ? "entrant-retreat" : "";
  const depthScale = phase === "idle" ? NEAR_SCALE : FAR_SCALE;
  const showWalker = walking && !walkFailed;
  const walkSize = Math.round(size * WALK_SCALE);
  return (
    <div
      className={`entrant absolute left-1/2 ${phase === "walkIn" ? "entrant-walkin" : phase === "walkOut" ? "entrant-walkout" : ""}`}
      // 相談者の絵は胴体が画像の下端まで描いてある（改善計画4 段階3）ので、下端をガラスの下端にそろえる
      style={{
        bottom: 0,
        width: size,
        height: size,
        transform: "translateX(-50%)",
        animationDuration: phase === "walkIn" ? `${WALK_MS}ms` : phase === "walkOut" ? `${WALK_OUT_MS}ms` : undefined,
      }}
    >
      {/* 遠近の層：縮める基準点は下寄り（奥にいても下端がカウンターの裏に収まる） */}
      <div
        className={`absolute inset-0 ${depthClass}`}
        style={{ transform: depthClass ? undefined : `scale(${depthScale})`, transformOrigin: "50% 70%", animationDuration: `${STEP_MS}ms` }}
      >
        <div
          // 歩いている間は、1歩ごとになめらかに上下させる（歩きアニメの足の運びに周期を合わせる。改善計画7 段階1）
          className={walking ? "entrant-walkbob" : phase === "idle" ? "entrant-breathe" : ""}
          style={{
            width: "100%",
            height: "100%",
            // 上下の周期＝1歩の時間（歩きアニメ1周で2歩）
            animationDuration: walking ? `${(WALK_FRAMES * WALK_FRAME_MS) / 2}ms` : undefined,
            filter: lit ? "brightness(1)" : "brightness(0)",
            transition: fading ? `filter ${STEP_MS}ms ease-in-out` : "none",
          }}
        >
          {/* 正面の絵と歩き姿は、相談者が出ている間ずっと置いておき、見せる方を不透明度だけで切り替える。
              切り替えのたびに作り直す（または visibility で隠す）と、画像の読み込み・展開が終わるまでの一瞬
              シルエットが消えて見えたため。will-change: opacity で、透明な間もあらかじめ描かせておく */}
          <div className="h-full w-full" style={{ opacity: showWalker ? 0 : 1, willChange: "opacity" }}>
            <Portrait id={portraitId} expression={expression} fallback={fallback} size={size} bare onShown={onShown} />
          </div>
          {!walkFailed && (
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
                opacity: showWalker ? 1 : 0,
                willChange: "opacity",
              }}
            />
          )}
        </div>
      </div>
      {/* 歩きアニメの画像が読めるかを確かめる（読めなければ正面の絵で代わりに歩く） */}
      {/* eslint-disable-next-line @next/next/no-img-element -- 読み込み確認だけの見えない画像 */}
      {!walkFailed && <img src={asset(WALK_SHEET)} alt="" aria-hidden className="hidden" onError={() => setWalkFailed(true)} />}
    </div>
  );
}

/** 1つずつ見せるとき、打ち終えてから次のセリフへ送るまでの時間（ms） */
export const SPEECH_HOLD_MS = 1500;

/** 吹き出し。max が 2 以上なら積み重ね、1 なら1つずつ送る（スマホ横向きでは顔が隠れないよう1つ。改善計画6 段階1） */
export function SpeechStack({ lines, chars = 35, max = 3 }: { lines: string[]; chars?: number; max?: number }) {
  return max <= 1 ? <SpeechQueue lines={lines} chars={chars} /> : <SpeechPile lines={lines} chars={chars} max={max} />;
}

/** 1つずつ：今のセリフを打ち終えて SPEECH_HOLD_MS 経ったら、次のセリフがあれば入れ替える。最後のセリフは出したまま */
function SpeechQueue({ lines, chars }: { lines: string[]; chars: number }) {
  const [index, setIndex] = useState(0);
  const cur = Math.min(index, Math.max(0, lines.length - 1));
  const text = lines[cur];
  // 今のセリフを出した時刻（打ち終える時刻の計算に使う）
  const [shownAt, setShownAt] = useState(() => Date.now());
  useEffect(() => setShownAt(Date.now()), [cur]);
  useEffect(() => {
    if (text === undefined || cur >= lines.length - 1) return;
    const wait = Math.max(0, shownAt + typingMs(text, chars) + SPEECH_HOLD_MS - Date.now());
    const t = setTimeout(() => setIndex(cur + 1), wait);
    return () => clearTimeout(t);
  }, [cur, lines.length, text, chars, shownAt]);
  if (text === undefined) return null;
  return (
    <div className="pointer-events-none absolute bottom-1 right-1 z-10 flex w-[90%] flex-col items-end">
      <Bubble key={`${cur}:${text}`} text={text} msPerChar={chars} />
    </div>
  );
}

/** 積み重ね（最大 max 個）。新しいものほど下。白い枠が先に出て、文字が打たれる。
 *  ガラスの下側から上へ積む。3つ積むと顔に少し重なるが、読みやすさを優先する */
function SpeechPile({ lines, chars, max }: { lines: string[]; chars: number; max: number }) {
  const shown = lines.slice(-max);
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
      // PC（幅 1024px 以上）では文字を約30%大きくする（14px → 18px）
      className="font-pixel min-h-6 rounded-sm bg-[var(--desk-paper)] px-1.5 py-0.5 text-[14px] leading-snug text-[var(--desk-ink)] shadow-[0_0_0_2px_var(--desk-ink)] lg:min-h-8 lg:px-2 lg:text-[18px]"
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
