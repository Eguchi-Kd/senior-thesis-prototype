"use client";

import { memo, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { Paper, type PaperVariant } from "./Paper";
import { MINI_SCALE, type DocKey } from "./layout";

export interface DocPos {
  place: "none" | "counter" | "desk";
  x: number;
  y: number;
  z: number;
  /** 傾き（度）。動いている間だけ速さに応じて傾く */
  rot: number;
  /** カウンターのミニの位置（ミニを置ける範囲の左上から）。未設定（初めて置かれる）は null */
  mini: { x: number; y: number } | null;
}

/** つかんで動かしている間の情報（動かしている1枚にだけ渡す） */
export interface DocDrag {
  px: number;
  offX: number;
  offY: number;
}

interface Props {
  k: DocKey;
  pos: DocPos;
  drag: DocDrag | null;
  /** 相談票を窓口へ渡している最中の段階（相談票にだけ渡す。ほかは常に 0） */
  handing: 0 | 1 | 2;
  /** 窓口の幅（机の左端）とガラスの高さ */
  dl: number;
  glassH: number;
  width: number;
  maxHeight: number;
  title: string;
  variant: PaperVariant;
  inspecting: boolean;
  onGrab: (key: DocKey, e: ReactPointerEvent) => void;
  body: ReactNode;
  overlay?: ReactNode;
  footer?: ReactNode;
}

// 机の上の書類1枚。props が変わらない書類は描き直さない（1枚を動かしている間、ほかの書類の描画を省く）
export const DeskDoc = memo(function DeskDoc({ k, pos, drag, handing, dl, glassH, width, maxHeight, title, variant, inspecting, onGrab, body, overlay, footer }: Props) {
  return (
    <div data-doc={k} className="absolute" style={docStyle(pos, drag, handing, dl, glassH, width)}>
      <Paper title={title} variant={variant} width={width} maxHeight={maxHeight} inspecting={inspecting} onGrab={(e) => onGrab(k, e)} overlay={overlay} footer={footer}>
        {body}
      </Paper>
    </div>
  );
});

// 書類の位置。相談票を返す演出の間は、カウンター→相談者の手元へ CSS の transition で動かす
function docStyle(pos: DocPos, drag: DocDrag | null, handing: 0 | 1 | 2, dl: number, glassH: number, w: number): CSSProperties {
  // つかんでいる書類：窓口の上では小さく（カウンターへ戻す目安）、机に入ると大きくなる。少し浮いて影が伸びる
  const scale = drag && drag.px < dl ? MINI_SCALE : 1;
  const base: CSSProperties = {
    left: pos.x,
    top: pos.y,
    zIndex: pos.z,
    transform: `rotate(${pos.rot}deg) scale(${scale})`,
    transformOrigin: drag ? `${drag.offX}px ${drag.offY}px` : "50% 30%",
    transition: drag ? "transform 120ms ease-out, filter 120ms" : "transform 180ms ease-out, filter 160ms",
    filter: drag ? "drop-shadow(8px 12px 0 rgba(0,0,0,0.35))" : undefined,
  };
  if (handing === 0) return base;
  const toCounter = { left: Math.round(dl / 2 - (w * MINI_SCALE) / 2), top: glassH + 8 };
  const toPerson = { left: Math.round(dl / 2 - (w * 0.25) / 2), top: Math.round(glassH * 0.55) };
  return handing === 1
    ? { ...base, ...toCounter, zIndex: 400, transform: `scale(${MINI_SCALE}) rotate(-4deg)`, transformOrigin: "0 0", transition: "left 340ms ease-in, top 340ms ease-in, transform 340ms ease-in", pointerEvents: "none" }
    : { ...base, ...toPerson, zIndex: 400, transform: "scale(0.25) rotate(-12deg)", transformOrigin: "0 0", opacity: 0, transition: "left 320ms ease-out, top 320ms ease-out, transform 320ms ease-out, opacity 320ms ease-in", pointerEvents: "none" };
}
