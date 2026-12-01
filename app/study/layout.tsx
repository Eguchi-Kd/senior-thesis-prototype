import { DotGothic16 } from "next/font/google";
import "../desk/desk.css";

/**
 * 研究2（/study）。ゲームの条件で /desk の画面部品を使うため、/desk と同じフォントと補助スタイルを読み込む。
 * ルートの layout.tsx は変更しない。
 */
const dotGothic = DotGothic16({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-dotgothic",
  display: "swap",
});

export default function StudyLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <div className={`${dotGothic.variable} desk-root`}>{children}</div>;
}
