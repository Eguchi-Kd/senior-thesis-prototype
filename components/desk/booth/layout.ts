// 窓口＋机の舞台の寸法と、書類の初期位置・大きさ。数値はここに集める

export type DocKey = "calendar" | "receipt" | "poster" | "phone" | "slip" | "bulletin" | "hint" | "review";

/** カウンター（窓口）に並べる順番。どの書類もカウンターへ戻せる */
export const COUNTER_ORDER: DocKey[] = ["slip", "phone", "calendar", "receipt", "poster", "bulletin", "hint", "review"];

export const MINI_LABEL: Record<DocKey, string> = {
  calendar: "カレンダー",
  receipt: "メモ",
  poster: "ポスター",
  phone: "スマホ",
  slip: "相談票",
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
/** 相談票を窓口へ渡す演出で、カウンターへ縮むときの縮小率 */
export const MINI_SCALE = 0.5;
/** スマホ横向き（舞台の高さがこれ未満）を「コンパクト」として、ミニと書類を小さくする（改善計画4 段階2） */
export const COMPACT_MAX_H = 480;
/** コンパクトのときの書類の幅の倍率（文字の大きさは変えない） */
export const COMPACT_DOC_SCALE = 0.7;
/** 相談票の最小幅。確信度の丸（44px×5）と押印欄が収まる幅 */
const SLIP_MIN_W = 248;

export function isCompact(s: StageSize): boolean {
  return s.h > 0 && s.h < COMPACT_MAX_H;
}

/** カウンターのミニ（イラスト＋名前）の大きさ。PC は 72px（改善計画3 で拡大）、スマホは以前の 56px */
export function miniSize(s: StageSize): { img: number; w: number; h: number } {
  return isCompact(s) ? { img: 56, w: 48, h: 64 } : { img: 72, w: 72, h: 80 };
}
/** カウンターの下端のボタン（次の方どうぞ・ヒント）の帯の高さ */
export const COUNTER_BUTTONS_H = 52;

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
  const w = baseDocWidth(key, s);
  if (!isCompact(s)) return w;
  // スマホ横向きでは幅だけ 70%（文字は 16px のまま。紙は縦に伸びて中をスクロール）。相談票は確信度の丸が収まる幅を保つ
  const small = Math.round(w * COMPACT_DOC_SCALE);
  return key === "slip" ? Math.max(small, SLIP_MIN_W) : small;
}

function baseDocWidth(key: DocKey, s: StageSize): number {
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

/** ミニを置ける範囲（カウンターの、ボタンの帯より上）。座標はその左上を原点にする */
export function miniArea(s: StageSize): { w: number; h: number } {
  return { w: deskLeft(s), h: Math.max(miniSize(s).h, s.h - Math.round(s.h * 0.5) - COUNTER_BUTTONS_H) };
}

/** ミニをカウンターの中に収める */
export function clampMini(x: number, y: number, s: StageSize): { x: number; y: number } {
  const a = miniArea(s);
  const m = miniSize(s);
  return { x: clamp(x, 0, a.w - m.w), y: clamp(y, 0, a.h - m.h) };
}

/** ミニの初期位置（i＝COUNTER_ORDER の順番）。段をずらして並べ、少し重なってもよい */
export function miniSlot(i: number, s: StageSize): { x: number; y: number } {
  const a = miniArea(s);
  const { w: MINI_W, h: MINI_H } = miniSize(s);
  const cols = Math.max(2, Math.floor((a.w - 8) / (MINI_W * 0.8)));
  const col = i % cols;
  const row = Math.floor(i / cols);
  const stepX = (a.w - 8 - MINI_W) / Math.max(1, cols - 1);
  const jitter = [3, -2, 4, -3, 1, -4, 2, 0][i % 8];
  return clampMini(4 + col * stepX + jitter, 2 + row * Math.round(MINI_H * 0.55) + (col % 2) * 6, s);
}

/** 机の中に収める */
export function clampToDesk(key: DocKey, x: number, y: number, s: StageSize): { x: number; y: number } {
  const dl = deskLeft(s);
  const w = Math.min(docWidth(key, s), deskWidth(s));
  return { x: clamp(x, dl, dl + deskWidth(s) - w), y: clamp(y, 0, s.h - 52) };
}

/** 「整理」で左上から段差を付けて重ねる書類（この順に下から重ねる）。パイロット1の「一度に開き過ぎて整理が大変」への対応 */
export const ARRANGE_STACK: DocKey[] = ["calendar", "receipt", "poster", "bulletin", "hint"];
/** 決まった位置へ戻す書類（重ねる書類より上に置く） */
export const ARRANGE_FIXED: DocKey[] = ["phone", "slip", "review"];
/** 重ねるときの段差（px）。各書類の見出しの帯が隠れない幅 */
export const ARRANGE_STEP = 40;

/** 「整理」後の位置。keys＝いま机に出ている書類。重ねる書類は見出しが見えるよう段差を付け、残りは defaultSlot へ */
export function arrangeSlots(keys: DocKey[], s: StageSize): Partial<Record<DocKey, { x: number; y: number }>> {
  const dl = deskLeft(s);
  const out: Partial<Record<DocKey, { x: number; y: number }>> = {};
  ARRANGE_STACK.filter((k) => keys.includes(k)).forEach((k, i) => {
    out[k] = clampToDesk(k, dl + 8 + i * ARRANGE_STEP, 8 + i * ARRANGE_STEP, s);
  });
  for (const k of ARRANGE_FIXED) {
    if (!keys.includes(k)) continue;
    const p = defaultSlot(k, s);
    out[k] = clampToDesk(k, p.x, p.y, s);
  }
  return out;
}

/** スタンプ2つの中心（舞台座標の x）。左＝詐欺の疑い、右＝問題なし */
export function stampCenters(s: StageSize): { report: number; ignore: number } {
  const dl = deskLeft(s);
  const dw = deskWidth(s) - STAMP_TAB_W;
  return { report: dl + STAMP_TAB_W + Math.round(dw * 0.3), ignore: dl + STAMP_TAB_W + Math.round(dw * 0.7) };
}
