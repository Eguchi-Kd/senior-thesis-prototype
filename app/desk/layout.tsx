import { DotGothic16 } from "next/font/google";
import "./desk.css";

/**
 * /desk 配下だけに DotGothic16（SIL OFL）を配信する。
 * ルートの layout.tsx は変更せず、既存画面（/、/game など）の見た目に影響させない。
 * 日本語グリフは Google Fonts 側で分割配信されるため、subsets は latin のみ指定（preload 対象の指定）。
 * UI見出し・台詞・ボタンに使う。証拠文面（書類・通知）は通常のゴシック体のまま（設計計画 §3）。
 */
const dotGothic = DotGothic16({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-dotgothic",
  display: "swap",
});

export default function DeskLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <div className={`${dotGothic.variable} desk-root`}>{children}</div>;
}
