"use client";

import { useState } from "react";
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
  /** bare のとき、人物が描かれている最下行（画像の高さに対する割合 0〜1）を知らせる */
  onMeasure?: (bottom: number) => void;
}

/** 画像ごとの「透明でない最下行」の割合（読み込むたびに測らないよう覚えておく） */
const opaqueBottomCache = new Map<string, number>();

/** 画像の透明でない最下行を、画像の高さに対する割合で返す。測れなければ null */
function measureOpaqueBottom(img: HTMLImageElement): number | null {
  const cached = opaqueBottomCache.get(img.src);
  if (cached !== undefined) return cached;
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  if (!w || !h) return null;
  try {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0);
    const data = ctx.getImageData(0, 0, w, h).data;
    for (let y = h - 1; y >= 0; y--) {
      for (let x = 0; x < w; x++) {
        if (data[(y * w + x) * 4 + 3] > 0) {
          const frac = (y + 1) / h;
          opaqueBottomCache.set(img.src, frac);
          return frac;
        }
      }
    }
  } catch {
    // 画像を読めない環境（別オリジンなど）では測らない。呼び出し側が固定値を使う
  }
  return null;
}

/** 試す画像の順番：表情差分 → 通常 → 代替表示 */
function candidates(id: string, expression: Expression): string[] {
  const base = asset(`/desk/portraits/${id}.png`);
  return expression === "neutral" ? [base] : [asset(`/desk/portraits/${id}_${expression}.png`), base];
}

// 人物の顔。96×96 の原寸を整数倍で拡大したピクセル絵。読み込めなければ枠と1文字で代替する
export function Portrait({ id, expression = "neutral", fallback, size = 64, onShown, bare = false, onMeasure }: Props) {
  const list = candidates(id, expression);
  const key = `${id}:${expression}`;
  const [state, setState] = useState({ key, index: 0 });
  // id・表情が変わったら最初の候補から試し直す
  const index = state.key === key ? state.index : 0;
  const src = list[index];

  if (bare) {
    if (src === undefined) return null;
    return (
      // eslint-disable-next-line @next/next/no-img-element -- 静的書き出し＋ピクセル絵なので next/image の最適化は使わない
      <img
        key={src}
        src={src}
        alt=""
        aria-hidden
        width={size}
        height={size}
        style={{ width: size, height: size, maxWidth: "none" }}
        className="pixelated select-none"
        draggable={false}
        onLoad={(e) => {
          onShown?.();
          const frac = measureOpaqueBottom(e.currentTarget);
          if (frac !== null) onMeasure?.(frac);
        }}
        onError={() => setState({ key, index: index + 1 })}
      />
    );
  }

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
