"use client";

import { useEffect, useRef, useState } from "react";
import { asset } from "@/lib/basePath";

export type Expression = "neutral" | "happy" | "upset";

interface Props {
  /** public/desk/portraits/<id>.png（PixelLab 生成、assets_src/pixellab/manifest.json に記録） */
  id: string;
  /** 表情。差分画像（<id>_happy.png など）が無ければ通常の顔、それも無ければ記号で代替 */
  expression?: Expression;
  /** 代替表示に使う1文字 */
  fallback: string;
  size?: number;
  /** 画像が表示できたときに一度呼ぶ（ログの portraitShown 用） */
  onShown?: () => void;
  /** 枠・背景なしで透過画像だけを描く（窓口のガラス越しの相談者） */
  bare?: boolean;
}

/** 試す画像の順番：表情差分 → 通常 → 代替表示 */
function candidates(id: string, expression: Expression): string[] {
  const base = asset(`/desk/portraits/${id}.png`);
  return expression === "neutral" ? [base] : [asset(`/desk/portraits/${id}_${expression}.png`), base];
}

// 人物の顔。96×96 の原寸を整数倍で拡大したピクセル絵。読み込めなければ枠と1文字で代替する
export function Portrait({ id, expression = "neutral", fallback, size = 64, onShown, bare = false }: Props) {
  const list = candidates(id, expression);
  const key = `${id}:${expression}`;
  const [state, setState] = useState({ key, index: 0 });
  // id・表情が変わったら最初の候補から試し直す
  const index = state.key === key ? state.index : 0;
  const src = list[index];

  if (bare) return <BarePortrait id={id} expression={expression} size={size} onShown={onShown} />;

  return (
    <div
      className="flex shrink-0 items-center justify-center overflow-hidden rounded-md border-2 border-[var(--desk-ink)] bg-[var(--desk-wall)]"
      style={{ width: size, height: size }}
      aria-hidden
    >
      {src === undefined ? (
        <span className="font-pixel text-2xl text-[var(--desk-ink)]">{fallback}</span>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- 静的書き出し＋ピクセル絵なので next/image の最適化は使わない
        <img
          key={src}
          src={src}
          alt=""
          // 絵は 96×96 の中央付近にあるので、少し拡大して顔を枠いっぱいに見せる
          style={{ width: size * 1.6, height: size * 1.6, maxWidth: "none", marginTop: size * 0.25 }}
          className="pixelated"
          onLoad={onShown}
          onError={() => setState({ key, index: index + 1 })}
        />
      )}
    </div>
  );
}

const EXPRESSIONS: Expression[] = ["neutral", "happy", "upset"];

/**
 * 窓口のガラス越しの相談者（枠・背景なし）。表情の3枚を最初から全部重ねて置き、見せる1枚を不透明度だけで切り替える。
 * 表情が変わるたびに画像要素を作り直すと、読み込み・展開が終わるまでの一瞬キャラクターが消えて見えたため。
 * will-change: opacity で透明な層もあらかじめ描かせておき、切り替えを重ね方の変更だけにする。
 * まだ届いていない表情に切り替わったときは、届くまで今の表情を出し続ける。差分が無い表情は通常の顔で代用する。
 */
function BarePortrait({ id, expression, size, onShown }: { id: string; expression: Expression; size: number; onShown?: () => void }) {
  const [loaded, setLoaded] = useState<ReadonlySet<Expression>>(() => new Set());
  const [failed, setFailed] = useState<ReadonlySet<Expression>>(() => new Set());
  // いま見せている表情（届いていない表情に切り替わった間は、前の表情のまま）
  const [visible, setVisible] = useState<Expression>("neutral");
  const want: Expression = failed.has(expression) ? "neutral" : expression;
  useEffect(() => {
    if (loaded.has(want)) setVisible(want);
  }, [want, loaded]);
  const shownOnce = useRef(false);
  if (failed.has("neutral")) return null; // 通常の顔も読めなければ描かない（呼び出し側で代替しない＝従来どおり）
  const imgStyle = { width: size, height: size, maxWidth: "none", willChange: "opacity" } as const;
  return (
    <div className="relative" style={{ width: size, height: size }}>
      {EXPRESSIONS.filter((e) => !failed.has(e)).map((e) => (
        // eslint-disable-next-line @next/next/no-img-element -- 静的書き出し＋ピクセル絵なので next/image の最適化は使わない
        <img
          key={e}
          src={candidates(id, e)[0]}
          alt=""
          aria-hidden
          width={size}
          height={size}
          style={{ ...imgStyle, opacity: e === visible && loaded.has(e) ? 1 : 0 }}
          className="pixelated absolute inset-0 select-none"
          draggable={false}
          onLoad={() => {
            setLoaded((prev) => new Set(prev).add(e));
            if (!shownOnce.current) {
              shownOnce.current = true;
              onShown?.();
            }
          }}
          onError={() => setFailed((prev) => new Set(prev).add(e))}
        />
      ))}
    </div>
  );
}
