"use client";

import { forwardRef, useCallback, useEffect, useRef, useState, type ReactNode } from "react";

const MORE_PX = 12; // 最下部までこれ以上残っていれば「続きがある」とみなす

// 中身の大きさが変わった（画像の読み込み・開閉など）ときにも判定し直す
function useOverflow(getEl: () => HTMLElement | null, target: "element" | "page") {
  const [more, setMore] = useState(false);
  const update = useCallback(() => {
    if (target === "page") {
      const d = document.documentElement;
      setMore(d.scrollHeight - window.scrollY - window.innerHeight > MORE_PX);
      return;
    }
    const el = getEl();
    if (el) setMore(el.scrollHeight - el.scrollTop - el.clientHeight > MORE_PX);
  }, [getEl, target]);

  useEffect(() => {
    const el = target === "page" ? document.body : getEl();
    if (!el) return;
    update();
    const scroller: HTMLElement | Window = target === "page" ? window : el;
    scroller.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    const ro = new ResizeObserver(update);
    ro.observe(el);
    const mo = new MutationObserver(update);
    mo.observe(el, { childList: true, subtree: true, attributes: true });
    return () => {
      scroller.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      ro.disconnect();
      mo.disconnect();
    };
  }, [getEl, target, update]);
  return more;
}

function Badge({ dark }: { dark?: boolean }) {
  return (
    <span
      className={`animate-bounce rounded-full px-3 py-1 text-sm font-bold shadow-lg ${
        dark ? "bg-gray-800/95 text-white" : "bg-blue-600 text-white"
      }`}
    >
      ▼ 下にスクロール
    </span>
  );
}

// 枠の中でスクロールするパネル。中身があふれていて最下部まで見ていない間だけ、下端に合図を出す
// hint=false：合図を出さない（スクロール自体はできる。ゲームの2問目以降など、操作に慣れた後）
export const ScrollPanel = forwardRef<HTMLDivElement, { className?: string; children: ReactNode; fade?: string; hint?: boolean }>(
  function ScrollPanel({ className = "", children, fade = "from-white", hint = true }, forwarded) {
    const inner = useRef<HTMLDivElement | null>(null);
    const getEl = useCallback(() => inner.current, []);
    const more = useOverflow(getEl, "element");
    return (
      <div
        ref={(el) => {
          inner.current = el;
          if (typeof forwarded === "function") forwarded(el);
          else if (forwarded) forwarded.current = el;
        }}
        className={`${className} overflow-y-auto scroll-contain`}
      >
        {children}
        {/* 見えている範囲の下端に張り付く合図（操作の邪魔をしない） */}
        {hint && (
        <div
          aria-hidden
          className={`sticky bottom-0 -mt-14 flex h-14 items-end justify-center bg-gradient-to-t ${fade} to-transparent pb-1 pointer-events-none transition-opacity ${
            more ? "opacity-100" : "opacity-0"
          }`}
        >
          <Badge />
        </div>
        )}
      </div>
    );
  },
);

// ページ全体が縦に長い画面用：画面の下に固定して出す。
// data-scroll-page="<ページの識別子>" を持つ要素がある画面（研究2の資料）では、そのページを一度いちばん下まで
// 見たら、同じページではもう出さない（上へ戻っても出さない）。目印のない画面（研究1など）は今までどおり
export function PageScrollHint() {
  const getEl = useCallback(() => document.body, []);
  const more = useOverflow(getEl, "page");
  const [pageKey, setPageKey] = useState<string | null>(null);
  const [seen, setSeen] = useState<ReadonlySet<string>>(() => new Set());
  // ページの識別子の変化を直接見張る（「続きがある」のまま次のページへ移ったときも、新しいページとして扱うため）。
  // 「いちばん下まで見た」は、その時点のページと位置から直接判定する（state の more を使うと、いちばん下で
  // 次のページへ移った瞬間に、まだ見ていない新しいページを「見た」と記録してしまうことがあるため）
  useEffect(() => {
    const check = () => {
      const key = document.querySelector("[data-scroll-page]")?.getAttribute("data-scroll-page") ?? null;
      setPageKey(key);
      if (!key) return;
      const d = document.documentElement;
      const scrollable = d.scrollHeight - window.innerHeight > MORE_PX;
      const atBottom = d.scrollHeight - window.scrollY - window.innerHeight <= MORE_PX;
      if (scrollable && atBottom) setSeen((prev) => (prev.has(key) ? prev : new Set(prev).add(key)));
    };
    check();
    window.addEventListener("scroll", check, { passive: true });
    window.addEventListener("resize", check);
    const mo = new MutationObserver(check);
    mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-scroll-page"] });
    return () => {
      window.removeEventListener("scroll", check);
      window.removeEventListener("resize", check);
      mo.disconnect();
    };
  }, []);
  if (!more || (pageKey && seen.has(pageKey))) return null;
  return (
    <div aria-hidden className="pointer-events-none fixed inset-x-0 bottom-3 z-[70] flex justify-center">
      <Badge dark />
    </div>
  );
}
