// 研究2の版。問題（items.ts）や流れを変えたら上げる。分析は版ごとに分けて扱う
// study2-v0：パイロット1（2026-12）。study2-v1：パイロット1を受けた調整（説明の短縮・評定ボタンの改行・目盛り付きスライダー・研修修了のタイプ診断）
// study2-v1-8q：study2-v1 の出題を8問（各手口の F1・S1）に絞った版（lib/research2/assignment.ts の ACTIVE_TWIN_IDS）。2026-12-11 に本実験の版として正式採用
export const STUDY2_CONTENT_VERSION = "study2-v1-8q";
/** 保存するデータの形の版 */
// 2：playStyle（研修修了で見せたタイプ診断）を追加
// 3：グループの自動割付（assignSlot・assignMethod・assignedAt）を追加
export const STUDY2_SCHEMA_VERSION = 3;
