"use client";

import { useEffect, useState } from "react";
import { detectDevice } from "@/lib/device";

type Lockable = ScreenOrientation & { lock?: (o: "landscape" | "portrait") => Promise<void>; unlock?: () => void };

// ボタンで画面の向きを固定できる端末か（Android の Chrome 等）。
// iPhone・iPad の Safari はブラウザが向きの固定に対応していないので、ボタンを出さず案内文にする
function canLockOrientation(): boolean {
  if (typeof window === "undefined") return false;
  const o = screen.orientation as Lockable | undefined;
  return detectDevice() !== "ios" && typeof document.documentElement.requestFullscreen === "function" && typeof o?.lock === "function";
}

async function lockTo(dir: "landscape" | "portrait"): Promise<boolean> {
  try {
    // 向きの固定は全画面表示中だけ許可される（全画面表示中は引っぱり更新も起きない）
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: "hide" });
    await (screen.orientation as Lockable).lock?.(dir);
    return true;
  } catch {
    return false;
  }
}

// 全画面に入った直後の ms ミリ秒だけ true。
// Android の Chrome は全画面に入るたびに画面下へ「全画面表示を終了するには…」を数秒出し、ページからは消せないので、
// その間は画面下のボタンを上へ逃がすために使う
export function useJustEnteredFullscreen(ms = 4000): boolean {
  const [just, setJust] = useState(false);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined;
    const onChange = () => {
      clearTimeout(t);
      if (!document.fullscreenElement) return setJust(false);
      setJust(true);
      t = setTimeout(() => setJust(false), ms);
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => {
      clearTimeout(t);
      document.removeEventListener("fullscreenchange", onChange);
    };
  }, [ms]);
  return just;
}

const APPLE_HELP = "画面の向きのロックを解除して（コントロールセンターの🔒）、スマホを回してください";
// 向きを固定できない・失敗したときの案内（端末別。PC は案内しない）
function helpText(dir: "landscape" | "portrait"): string | null {
  const d = detectDevice();
  if (d === "ios") return APPLE_HELP;
  if (d === "android") return `スマホの自動回転をオンにして、${dir === "landscape" ? "横向き" : "縦向き"}にしてください`;
  return null;
}

// dir="landscape"：横向きにする（本編の前）／ dir="portrait"：縦向きに戻す（事後テストの前）
export function OrientationButton({ dir, dark = true }: { dir: "landscape" | "portrait"; dark?: boolean }) {
  const [lockable, setLockable] = useState(false);
  const [failed, setFailed] = useState(false);
  const [help, setHelp] = useState<string | null>(null);
  useEffect(() => {
    setLockable(canLockOrientation());
    setHelp(helpText(dir));
  }, [dir]);

  const label = dir === "landscape" ? "↻ 横向きにする" : "↻ 縦向きに戻す";
  if (!lockable || failed) {
    if (!help) return null;
    return <p className={`text-sm leading-relaxed ${dark ? "text-gray-300" : "text-gray-600"}`}>{help}</p>;
  }
  return (
    <button
      onClick={async () => setFailed(!(await lockTo(dir)))}
      className="mt-1 px-6 py-3 rounded-full bg-blue-600 text-white text-base font-bold shadow-lg"
    >
      {label}
    </button>
  );
}
