// 照合型ゲーム（/desk）の版。問題・採点・ログの取り方に影響する変更で上げる（研究1の CONTENT_VERSION と同じ考え方）
// desk-proto-2：窓口＋机の画面（書類のドラッグ・検査モード・相談票への押印）。rtMs の起点を「書類がカウンターに置かれた時刻」、
// 終点を「相談票を返した時刻」に変更
// desk-proto-3：スタンプをつかんで相談票へ・書類の重さと慣性・返却の演出・照合メモ（stampDrops・memoOpens・memoOpenMs を追加）
// desk-proto-4：ルールブックを廃止し、窓口だより（日付タブ付きの冊子）に統合（rulebookOpens → bulletinOpens、bulletinPages を追加）
// desk-proto-5：パイロット1を受けて「整理」ボタン（docEvents に action "arrange"）、確認ルールの短縮、相談者の描き方（ちらつき対策）
export const DESK_VERSION = "desk-proto-5";
// ログ構造の版（CaseLog / DeskSession のフィールドを足したら上げる）
export const DESK_SCHEMA_VERSION = 4;
