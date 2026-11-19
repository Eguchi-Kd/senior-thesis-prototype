"use client";

import { useEffect, useState } from "react";
import { detectDevice } from "@/lib/device";

// /desk 用の「横向きにする」ボタンと、拡大率を 1 に戻す仕組み。
// 研究1の components/ui/OrientationButton.tsx は変えずに、/desk だけこちらを使う（改善計画4 段階1）。
// Android の Chrome は、全画面に入って向きを固定すると、縦向きのときの拡大率のまま横向きの画面を描くことがある。
// viewport は user-scalable=no なので指で戻せない。固定の後と、向き・大きさが変わった後に viewport の meta を
// 付け直して、ブラウザに拡大率 1 を当て直させる

type Lockable = ScreenOrientation & { lock?: (o: "landscape") => Promise<void> };

/** viewport の meta の中身（app/layout.tsx の viewport と同じ値） */
const VIEWPORT_CONTENT = "width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover, user-scalable=no";

/** 拡大率がこれより 1 から離れていたら戻す */
const SCALE_TOLERANCE = 0.01;

/** viewport の meta を付け直して拡大率を 1 に戻し、左上へスクロールする */
export function resetViewportScale(): void {
  if (typeof document === "undefined") return;
  const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
  if (meta) {
    // 同じ値を書くだけではブラウザが読み直さないので、いったん少し違う値にしてから戻す
    meta.setAttribute("content", VIEWPORT_CONTENT.replace("initial-scale=1", "initial-scale=1.0001"));
    requestAnimationFrame(() => meta.setAttribute("content", VIEWPORT_CONTENT));
  }
  window.scrollTo(0, 0);
}

function scaleIsOff(): boolean {
  const s = window.visualViewport?.scale;
  return s !== undefined && Math.abs(s - 1) > SCALE_TOLERANCE;
}

/** 向き・大きさ・全画面が変わった後に、拡大されていれば 1 に戻す（/desk の一番外側で1回だけ使う） */
export function useViewportGuard(): void {
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined;
    // 回転の直後は大きさが何度か変わるので、落ち着いてから確かめる
    const check = () => {
      clearTimeout(t);
      t = setTimeout(() => {
        if (scaleIsOff()) resetViewportScale();
      }, 250);
    };
    window.addEventListener("orientationchange", check);
    window.addEventListener("resize", check);
    window.visualViewport?.addEventListener("resize", check);
    document.addEventListener("fullscreenchange", check);
    check();
    return () => {
      clearTimeout(t);
      window.removeEventListener("orientationchange", check);
      window.removeEventListener("resize", check);
      window.visualViewport?.removeEventListener("resize", check);
      document.removeEventListener("fullscreenchange", check);
    };
  }, []);
}

// ボタンで向きを固定できる端末か（Android の Chrome 等）。iPhone・iPad は向きの固定に対応していないので案内文にする
function canLockOrientation(): boolean {
  const o = screen.orientation as Lockable | undefined;
  return detectDevice() !== "ios" && typeof document.documentElement.requestFullscreen === "function" && typeof o?.lock === "function";
}

const isLandscape = () => window.matchMedia("(orientation: landscape)").matches;

async function lockLandscape(): Promise<boolean> {
  try {
    // 向きの固定は全画面表示中だけ許可される。すでに全画面・横向きなら重ねて要求しない
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: "hide" });
    if (!isLandscape()) await (screen.orientation as Lockable).lock?.("landscape");
    return true;
  } catch {
    return false;
  } finally {
    // 固定の直後と、回転が終わったころの2回、拡大率を戻す
    setTimeout(resetViewportScale, 300);
    setTimeout(resetViewportScale, 900);
  }
}

function helpText(): string | null {
  const d = detectDevice();
  if (d === "ios") return "画面の向きのロックを解除して（コントロールセンターの🔒）、スマホを回してください";
  if (d === "android") return "スマホの自動回転をオンにして、横向きにしてください";
  return null;
}

export function DeskOrientationButton() {
  const [lockable, setLockable] = useState(false);
  const [failed, setFailed] = useState(false);
  const [help, setHelp] = useState<string | null>(null);
  // すでに全画面の横向きなら、ボタンを出さない
  const [done, setDone] = useState(false);
  useEffect(() => {
    setLockable(canLockOrientation());
    setHelp(helpText());
    const update = () => setDone(!!document.fullscreenElement && isLandscape());
    update();
    document.addEventListener("fullscreenchange", update);
    window.addEventListener("resize", update);
    return () => {
      document.removeEventListener("fullscreenchange", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  if (done) return null;
  if (!lockable || failed) {
    if (!help) return null;
    return <p className="text-sm leading-relaxed text-gray-300">{help}</p>;
  }
  return (
    <button
      type="button"
      onClick={async () => setFailed(!(await lockLandscape()))}
      className="mt-1 rounded-full bg-blue-600 px-6 py-3 text-base font-bold text-white shadow-lg"
    >
      ↻ 横向きにする
    </button>
  );
}
