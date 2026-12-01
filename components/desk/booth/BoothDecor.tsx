"use client";

import { asset } from "@/lib/basePath";

// 窓口の内と外を一目で分かるようにする飾り。
//   - ガラスのステッカー：外向きに貼った「スマホ相談窓口」を、内側から見た左右反転の文字で見せる
//   - 手前の小物：職員側のカウンターに置いたペン立てと書類トレイ（scripts/make_booth_props.py で作成）
// 背景（booth.png、128×128）は窓口の枠に background-size: cover・中央で敷いているので、小物も同じ切り抜きの座標で置く。

/** 背景の絵の1辺（px） */
const BG = 128;

interface Prop {
  src: string;
  /** 背景の絵の座標での左上と大きさ（px） */
  x: number;
  y: number;
  w: number;
  h: number;
}

/** カウンターの天板（背景の y≈100〜110）の左右の端に置く。中央は書類の受け渡し口 */
const PROPS: Prop[] = [
  { src: "/desk/props/pencup.png", x: 12, y: 97, w: 9, h: 14 },
  { src: "/desk/props/tray.png", x: 98, y: 104, w: 16, h: 7 },
];

/** cover・中央で敷いた背景の、絵の座標 → 枠の中の px */
function coverMap(w: number, h: number) {
  const scale = Math.max(w / BG, h / BG);
  const offX = (w - BG * scale) / 2;
  const offY = (h - BG * scale) / 2;
  return { scale, at: (x: number, y: number) => ({ left: offX + x * scale, top: offY + y * scale }) };
}

/** ガラスのステッカー（相談者より手前・ガラスの反射より奥に重ねる） */
export function GlassSticker({ width }: { width: number }) {
  if (width <= 0) return null;
  // ガラスの上端のすぐ下（奥の壁時計より上）に、紺の帯に白い文字のシールとして貼る。明るい壁の上でも読めるよう帯を付ける
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0 top-[1.5%] flex justify-center select-none">
      <p
        className="font-pixel rounded-sm px-2 font-bold tracking-[0.25em] text-white/90"
        // 外から読める向きに貼ってあるので、内側からは左右が反転して見える
        style={{ transform: "scaleX(-1)", fontSize: Math.max(11, Math.round(width / 20)), background: "rgba(47, 74, 122, 0.6)" }}
      >
        スマホ相談窓口
      </p>
    </div>
  );
}

/** 手前の小物（背景の手前の層 booth_front より上に重ねる） */
export function CounterProps({ width, height }: { width: number; height: number }) {
  if (width <= 0 || height <= 0) return null;
  const { scale, at } = coverMap(width, height);
  return (
    <>
      {PROPS.map((p) => {
        const pos = at(p.x, p.y);
        return (
          // eslint-disable-next-line @next/next/no-img-element -- ピクセル絵の小物
          <img
            key={p.src}
            src={asset(p.src)}
            alt=""
            aria-hidden
            draggable={false}
            className="pixelated pointer-events-none absolute select-none"
            style={{ left: Math.round(pos.left), top: Math.round(pos.top), width: Math.round(p.w * scale), height: Math.round(p.h * scale), maxWidth: "none" }}
          />
        );
      })}
    </>
  );
}
