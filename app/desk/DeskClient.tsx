"use client";

/**
 * 照合型ゲーム本編の画面切り替え（段階0：空ページ）。
 * 画面の実装は段階2以降で components/desk/ に追加する。
 * 設計：docs/照合型ゲーム本編_設計計画.md
 */
export default function DeskClient() {
  return (
    <main
      style={{
        minHeight: "100dvh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 12,
        background: "#3a3845",
        color: "#f1ede2",
      }}
    >
      {/* UI見出しは DotGothic16（app/desk/layout.tsx で配信） */}
      <h1 style={{ fontFamily: "var(--font-dotgothic), sans-serif", fontSize: 28, margin: 0 }}>
        スマホ相談窓口
      </h1>
      {/* 証拠文面に当たる本文は通常のゴシック体 16px 以上を保つ（設計計画 §3） */}
      <p style={{ fontSize: 16, margin: 0 }}>準備中（段階0：空ページ）</p>
    </main>
  );
}
