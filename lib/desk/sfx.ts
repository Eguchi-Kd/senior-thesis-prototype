// 照合型ゲーム（/desk）の効果音・BGM。howler（導入済み）の薄い包み。
// 音のファイルは public/desk/sfx/<file> に置くだけで鳴る（pnpm dev / build の前に scripts/list_sfx.cjs が
// 置いてある音の一覧 index.json を作り、ここではその一覧にある音だけを読む＝無い音を要求して 404 を出さない）。
// ファイルが無い・読めない・自動再生が止められた場合は何もせず無音で続行する。一覧と選び方は docs/照合型ゲーム_効果音リスト.md。

import { Howl, Howler } from "howler";
import { asset } from "@/lib/basePath";

export type SoundName =
  | "tap"
  | "link"
  | "mark"
  | "paper"
  | "drawer"
  | "stamp"
  | "hint"
  | "correct"
  | "wrong"
  | "card"
  | "dialogue"
  | "dayEnd"
  | "ending"
  | "speaker"
  | "shutter"
  | "slide"
  | "stampBar"
  | "inspect"
  | "printer"
  | "bgm";

export interface SoundDef {
  /** public/desk/sfx/ 内のファイル名（差し替えるときはここだけ変える） */
  file: string;
  /** 0〜1。素材ごとの音量差はここで揃える */
  volume: number;
  loop?: boolean;
  /** 鳴る場面（docs の一覧と同じ） */
  when: string;
}

/** 音の一覧。docs/照合型ゲーム_効果音リスト.md と同じ内容に保つ */
export const SOUNDS: Record<SoundName, SoundDef> = {
  tap: { file: "tap.mp3", volume: 0.4, when: "資料の行・通知の項目を1つ目に選んだとき" },
  link: { file: "link.mp3", volume: 0.5, when: "2つ目を選んで2点が線で結ばれたとき" },
  mark: { file: "mark.mp3", volume: 0.5, when: "照合トレイで「一致」「不一致」を記録したとき" },
  paper: { file: "paper.mp3", volume: 0.4, when: "資料のタブ（カレンダー・メモ・ポスター）を切り替えたとき" },
  drawer: { file: "drawer.mp3", volume: 0.4, when: "スタンプの引き出しを開いたとき" },
  stamp: { file: "stamp.mp3", volume: 0.8, when: "「スタンプを押す」で押印したとき" },
  hint: { file: "hint.mp3", volume: 0.4, when: "ヒントを開いたとき" },
  correct: { file: "correct.mp3", volume: 0.6, when: "判定後の画面で正解だったとき" },
  wrong: { file: "wrong.mp3", volume: 0.5, when: "判定後の画面で不正解だったとき" },
  card: { file: "card.mp3", volume: 0.5, when: "手口カードを新しく獲得したとき" },
  dialogue: { file: "dialogue.mp3", volume: 0.25, when: "会話で次の行に進んだとき" },
  dayEnd: { file: "day_end.mp3", volume: 0.6, when: "日次レポートを開いたとき" },
  ending: { file: "ending.mp3", volume: 0.6, when: "3日目の後の結末を開いたとき" },
  speaker: { file: "speaker.mp3", volume: 0.5, when: "スピーカーで「次の方どうぞ」と呼んだとき" },
  shutter: { file: "shutter.mp3", volume: 0.5, when: "相談者が窓口に来た・去ったとき（窓口の仕切りの開閉）" },
  slide: { file: "slide.mp3", volume: 0.4, when: "書類がカウンターに置かれたとき・書類を机へ出したとき" },
  stampBar: { file: "stamp_bar.mp3", volume: 0.5, when: "スタンプバーを出し入れしたとき（金属のレールが滑る音）" },
  inspect: { file: "inspect.mp3", volume: 0.4, when: "照合（検査モード）を始めた・終えたとき" },
  printer: { file: "printer.mp3", volume: 0.6, when: "不正解のとき、指導票が印字されて出てくるとき" },
  bgm: { file: "bgm.mp3", volume: 0.15, loop: true, when: "窓口を開けてから最終結果まで流れる環境音（任意）" },
};

export type SoundStatus = "loading" | "loaded" | "missing";

const howls = new Map<SoundName, Howl>();
const status = new Map<SoundName, SoundStatus>();
const MUTE_KEY = "scamDetective.desk.muted";
/** public/desk/sfx/index.json に載っている（＝置いてある）ファイル名。読み込む前は null */
let available: Set<string> | null = null;
let indexRequested = false;

/** 置いてある音の一覧を一度だけ読む。読めなければ空（＝全部無音） */
function loadIndex(): void {
  if (indexRequested || typeof window === "undefined") return;
  indexRequested = true;
  fetch(asset("/desk/sfx/index.json"), { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : { files: [] }))
    .then((j: { files?: string[] }) => {
      available = new Set(Array.isArray(j.files) ? j.files : []);
      (Object.keys(SOUNDS) as SoundName[]).forEach((n) => {
        if (!available?.has(SOUNDS[n].file)) status.set(n, "missing");
        else get(n);
      });
      Howler.mute(isMuted());
    })
    .catch(() => {
      available = new Set();
    });
}

function create(name: SoundName): Howl | null {
  if (typeof window === "undefined") return null;
  const def = SOUNDS[name];
  try {
    status.set(name, "loading");
    const h = new Howl({
      src: [asset(`/desk/sfx/${def.file}`)],
      volume: def.volume,
      loop: def.loop ?? false,
      preload: true,
      onload: () => status.set(name, "loaded"),
      onloaderror: () => status.set(name, "missing"),
      onplayerror: () => {
        /* 自動再生の制限など。無音で続行 */
      },
    });
    return h;
  } catch {
    status.set(name, "missing");
    return null;
  }
}

function get(name: SoundName): Howl | null {
  const cached = howls.get(name);
  if (cached) return cached;
  // 一覧をまだ読んでいない・一覧に無い音は作らない（ファイルを要求しない）
  if (!available || !available.has(SOUNDS[name].file)) return null;
  const h = create(name);
  if (h) howls.set(name, h);
  return h;
}

/** 置いてある音を先に読み込む（タイトル画面で呼ぶ）。無い音は missing になるだけで、ファイルは要求しない */
export function preloadSounds(): void {
  loadIndex();
  if (available) (Object.keys(SOUNDS) as SoundName[]).forEach(get);
  Howler.mute(isMuted());
}

/** 鳴らす。読み込めていない音は鳴らさない */
export function playSound(name: SoundName): void {
  try {
    loadIndex();
    const h = get(name);
    if (!h || status.get(name) === "missing") return;
    if (SOUNDS[name].loop && h.playing()) return;
    h.play();
  } catch {
    /* 無音で続行 */
  }
}

export function stopSound(name: SoundName): void {
  try {
    howls.get(name)?.stop();
  } catch {
    /* 無音で続行 */
  }
}

export function isMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

export function setMuted(muted: boolean): void {
  try {
    if (muted) localStorage.setItem(MUTE_KEY, "1");
    else localStorage.removeItem(MUTE_KEY);
  } catch {
    /* 保存できなくても今回だけは効く */
  }
  Howler.mute(muted);
}

/** ?debug=1 のパネル用：各音の読み込み状況 */
export function soundStatus(): Record<SoundName, SoundStatus | "notLoaded"> {
  const out = {} as Record<SoundName, SoundStatus | "notLoaded">;
  (Object.keys(SOUNDS) as SoundName[]).forEach((n) => (out[n] = status.get(n) ?? "notLoaded"));
  return out;
}
