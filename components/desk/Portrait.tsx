"use client";

import { useState } from "react";
import { asset } from "@/lib/basePath";

interface Props {
  /** public/desk/portraits/<id>.png（段階6で生成）。無ければ記号で代替 */
  id: string;
  /** 代替表示に使う1文字 */
  fallback: string;
  size?: number;
}

// 人物の顔。画像があれば整数倍で拡大したピクセル絵、無ければ枠と1文字で代替する
export function Portrait({ id, fallback, size = 64 }: Props) {
  const [failed, setFailed] = useState(false);
  const src = asset(`/desk/portraits/${id}.png`);
  return (
    <div
      className="pixelated flex shrink-0 items-center justify-center overflow-hidden rounded-md border-2 border-[var(--desk-ink)] bg-[var(--desk-wall)]"
      style={{ width: size, height: size }}
      aria-hidden
    >
      {failed ? (
        <span className="font-pixel text-2xl text-[var(--desk-ink)]">{fallback}</span>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- 静的書き出し＋ピクセル絵なので next/image の最適化は使わない
        <img src={src} alt="" width={size} height={size} className="pixelated" onError={() => setFailed(true)} />
      )}
    </div>
  );
}
