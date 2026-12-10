// 研究2の版。問題（items.ts）や流れを変えたら上げる。分析は版ごとに分けて扱う
// study2-v0：パイロット1（2026-12）。study2-v1：パイロット1を受けた調整（説明の短縮・評定ボタンの改行・目盛り付きスライダー・研修修了のタイプ診断）
// study2-v1-8q：study2-v1 の出題を8問（各手口の F1・S1）に絞った版（lib/research2/assignment.ts の ACTIVE_TWIN_IDS）。2026-12-11 に本実験の版として正式採用
// study2-v2-8q：資料の事例ページをゲームの解説メモと同じ形にした版（判定に関係しない資料・通知と詳しい解説を閉じ、決め手に印）。
//   あわせて、要点3つと「覚えておくこと」を研究2だけの短い文面にし、ゲームと資料の両方で使う（lib/research2/conciseText.ts）。2026-12-11
// study2-v3-8q：組の中で重なっていたダミーのポスター（案件101・102）と、練習の通知の言い回しを研究2だけ差し替えた版。2026-12-11
export const STUDY2_CONTENT_VERSION = "study2-v3-8q";
/** 保存するデータの形の版 */
// 2：playStyle（研修修了で見せたタイプ診断）を追加
// 3：グループの自動割付（assignSlot・assignMethod・assignedAt）を追加
export const STUDY2_SCHEMA_VERSION = 3;
