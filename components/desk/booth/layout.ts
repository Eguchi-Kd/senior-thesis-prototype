// 窓口＋机の舞台の寸法と、書類の初期位置・大きさ。数値はここに集める

export type DocKey = "calendar" | "receipt" | "poster" | "phone" | "slip" | "rulebook" | "bulletin" | "hint" | "review";

/** カウンター（窓口）に並べる順番。どの書類もカウンターへ戻せる */
export const COUNTER_ORDER: DocKey[] = ["slip", "phone", "calendar", "receipt", "poster", "rulebook", "bulletin", "hint", "review"];

export const MINI_LABEL: Record<DocKey, string> = {
  calendar: "カレンダー",
  receipt: "メモ",
  poster: "ポスター",
  phone: "スマホ",
  slip: "相談票",
  rulebook: "ルール",
  bulletin: "窓口だより",
  hint: "先輩のメモ",
  review: "解説メモ",
};

/** 窓口（左）の幅の割合 */
export const WINDOW_RATIO = 0.3;
/** スタンプバーの高さ */
export const STAMP_BAR_H = 96;
/** スタンプバーを閉じたときに見えるタブの幅 */
export const STAMP_TAB_W = 40;
/** カウンターから机へ引っぱっている間（窓口の上）の縮小率 */
export const MINI_SCALE = 0.5;

export interface StageSize {
  w: number;
  h: number;
}

export function deskLeft(s: StageSize): number {
  return Math.round(s.w * WINDOW_RATIO);
}

export function deskWidth(s: StageSize): number {
  return s.w - deskLeft(s);
}

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), Math.max(lo, hi));

/** 書類の幅（机の幅に合わせる） */
export function docWidth(key: DocKey, s: StageSize): number {
  const dw = deskWidth(s);
  switch (key) {
    case "phone":
      return clamp(Math.round(dw * 0.5), 230, 340);
    case "slip":
      return clamp(Math.round(dw * 0.48), 236, 300);
    case "review":
      return clamp(dw - 24, 240, 420);
    case "hint":
      return clamp(Math.round(dw * 0.4), 200, 260);
    default:
      return clamp(Math.round(dw * 0.46), 220, 320);
  }
}

/** 机へ出したときの初期位置（舞台座標の左上） */
export function defaultSlot(key: DocKey, s: StageSize): { x: number; y: number } {
  const dl = deskLeft(s);
  const dw = deskWidth(s);
  const w = docWidth(key, s);
  switch (key) {
    case "phone":
      return { x: dl + dw - w - 8, y: 8 };
    case "calendar":
      return { x: dl + 8, y: 8 };
    case "receipt":
      return { x: dl + 26, y: 26 };
    case "poster":
      return { x: dl + 44, y: 44 };
    case "rulebook":
      return { x: dl + 16, y: Math.round(s.h * 0.4) };
    case "bulletin":
      return { x: dl + 30, y: Math.round(s.h * 0.2) };
    case "slip":
      return { x: dl + Math.round((dw - w) / 2), y: Math.round(s.h * 0.34) };
    case "hint":
      return { x: dl + dw - w - 12, y: Math.max(8, s.h - 190) };
    case "review":
      return { x: dl + Math.round((dw - w) / 2), y: 6 };
  }
}

/** スタンプバーの下（相談票を押せる位置） */
export function underBarSlot(s: StageSize): { x: number; y: number } {
  const dl = deskLeft(s);
  const dw = deskWidth(s);
  const w = docWidth("slip", s);
  // 上端（タイトル帯）はバーの下に少し潜る。押印欄と確信度欄が机の中に収まるようにするため
  return { x: dl + Math.round((dw - w) / 2), y: STAMP_BAR_H - 30 };
}

/** 置いた位置から机の下端までに収まる紙の高さ（中身はこの中でスクロール） */
export function paperMaxHeight(y: number, s: StageSize): number {
  return Math.max(140, s.h - Math.max(0, y) - 6);
}

/** 机の中に収める */
export function clampToDesk(key: DocKey, x: number, y: number, s: StageSize): { x: number; y: number } {
  const dl = deskLeft(s);
  const w = Math.min(docWidth(key, s), deskWidth(s));
  return { x: clamp(x, dl, dl + deskWidth(s) - w), y: clamp(y, 0, s.h - 52) };
}

/** スタンプ2つの中心（舞台座標の x）。左＝詐欺の疑い、右＝問題なし */
export function stampCenters(s: StageSize): { report: number; ignore: number } {
  const dl = deskLeft(s);
  const dw = deskWidth(s) - STAMP_TAB_W;
  return { report: dl + STAMP_TAB_W + Math.round(dw * 0.3), ignore: dl + STAMP_TAB_W + Math.round(dw * 0.7) };
}
