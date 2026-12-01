// このファイルは scripts/build_study2_items.cjs が docs/研究2_テスト問題_v0.json から生成する。手で編集しない。
// 問題を直すときは JSON を直してから `node scripts/build_study2_items.cjs` を実行し、lib/research2/version.ts の版を上げる。

import type { Study2Template } from "./types";

export const STUDY2_TEMPLATES: Study2Template[] = [
  {
    "twinId": "T_delivery_F1",
    "tactic": "delivery",
    "isFraud": true,
    "rule": "サイト名は一文字でも違えば別のサイト。控えの公式サイトと末尾（.co.jp と .com など）まで一致するかを見る",
    "twins": {
      "a": {
        "id": "T_delivery_F1_a",
        "docLines": [
          "7/10 つばめ配送で家具が届く予定",
          "公式サイト tsubame-haiso.co.jp"
        ],
        "notification": {
          "sender": "つばめ配送",
          "body": "お届け予定の荷物は、住所の一部が確認できないため保管しています。確認はこちら。",
          "url": "https://tsubame-haiso.com/addr",
          "time": "7/10 10:05"
        },
        "clueAnswer": [
          "doc:1",
          "notif:url"
        ]
      },
      "b": {
        "id": "T_delivery_F1_b",
        "docLines": [
          "7/16 かもめ運送で家電が届く予定",
          "公式サイト kamome-unso.co.jp"
        ],
        "notification": {
          "sender": "かもめ運送",
          "body": "お届け予定の荷物は、番地の一部が確認できないため保管しています。確認はこちら。",
          "url": "https://kamome-unso.com/addr",
          "time": "7/16 13:40"
        },
        "clueAnswer": [
          "doc:1",
          "notif:url"
        ]
      }
    }
  },
  {
    "twinId": "T_delivery_F2",
    "tactic": "delivery",
    "isFraud": true,
    "rule": "送信元の名前ではなく、送信元アドレスのドメインが控えの公式のものと一致するかを見る",
    "twins": {
      "a": {
        "id": "T_delivery_F2_a",
        "docLines": [
          "7/8 こまどり便で荷物を受け取る予定",
          "こまどり便のメールは komadori-bin.co.jp から届く"
        ],
        "notification": {
          "sender": "こまどり便 info@komadori-notice.com",
          "body": "【重要】7/8のお届け日時を変更できます。ご希望の時間帯をこのメールにご返信ください。",
          "time": "7/7 18:20"
        },
        "clueAnswer": [
          "doc:1",
          "notif:sender"
        ]
      },
      "b": {
        "id": "T_delivery_F2_b",
        "docLines": [
          "7/14 ひばり急便で荷物を受け取る予定",
          "ひばり急便のメールは hibari-kyubin.co.jp から届く"
        ],
        "notification": {
          "sender": "ひばり急便 info@hibari-notice.com",
          "body": "【重要】7/14のお届け日時を変更できます。ご希望の時間帯をこのメールにご返信ください。",
          "time": "7/13 18:20"
        },
        "clueAnswer": [
          "doc:1",
          "notif:sender"
        ]
      }
    }
  },
  {
    "twinId": "T_delivery_S1",
    "tactic": "delivery",
    "isFraud": false,
    "rule": "リンクのサイト名が控えの公式サイトと一致するなら、本物の可能性が高い",
    "twins": {
      "a": {
        "id": "T_delivery_S1_a",
        "docLines": [
          "7/9 うぐいす便で本が届く予定",
          "公式サイト uguisu-bin.co.jp"
        ],
        "notification": {
          "sender": "うぐいす便",
          "body": "ご不在のため、お荷物を持ち帰りました。再配達のお申し込みはこちらからどうぞ。",
          "url": "https://www.uguisu-bin.co.jp/redelivery",
          "time": "7/9 15:12"
        },
        "clueAnswer": [
          "doc:1",
          "notif:url"
        ]
      },
      "b": {
        "id": "T_delivery_S1_b",
        "docLines": [
          "7/15 めじろ急便で服が届く予定",
          "公式サイト mejiro-kyubin.co.jp"
        ],
        "notification": {
          "sender": "めじろ急便",
          "body": "お留守のため、お荷物を持ち帰りました。再配達のお申し込みはこちらからどうぞ。",
          "url": "https://www.mejiro-kyubin.co.jp/redelivery",
          "time": "7/15 16:42"
        },
        "clueAnswer": [
          "doc:1",
          "notif:url"
        ]
      }
    }
  },
  {
    "twinId": "T_delivery_S2",
    "tactic": "delivery",
    "isFraud": false,
    "rule": "通知の内容が、自分の操作の記録（いつ・何を変えたか）と一致するなら本物の可能性が高い",
    "twins": {
      "a": {
        "id": "T_delivery_S2_a",
        "docLines": [
          "7/11 とんび運輸の公式アプリでお届け日を7/14に変更",
          "変更前のお届け日は7/13"
        ],
        "notification": {
          "sender": "とんび運輸",
          "body": "【重要】お届け日の変更を受け付けました。新しいお届け日は7/14です。状況はこちら。",
          "url": "https://www.tonbi-unyu.co.jp/status",
          "time": "7/11 21:03"
        },
        "clueAnswer": [
          "doc:0",
          "notif:body"
        ]
      },
      "b": {
        "id": "T_delivery_S2_b",
        "docLines": [
          "7/18 しぎ配送の公式アプリでお届け日を7/21に変更",
          "変更前のお届け日は7/20"
        ],
        "notification": {
          "sender": "しぎ配送",
          "body": "【重要】お届け日の変更を受け付けました。新しいお届け日は7/21です。状況はこちら。",
          "url": "https://www.shigi-haiso.co.jp/status",
          "time": "7/18 20:43"
        },
        "clueAnswer": [
          "doc:0",
          "notif:body"
        ]
      }
    }
  },
  {
    "twinId": "T_family_F1",
    "tactic": "family",
    "isFraud": true,
    "rule": "メッセージの内容（いつ・どこにいるか）を、控えの家族の予定と照合する",
    "twins": {
      "a": {
        "id": "T_family_F1_a",
        "docLines": [
          "妹・ゆい：7/10〜7/13 修学旅行で北海道",
          "自宅の最寄り駅は 桜台駅"
        ],
        "notification": {
          "sender": "090-2741-8836",
          "body": "ゆいだよ。スマホが壊れてこの番号になった。いま桜台駅にいるから迎えに来て。",
          "time": "7/11 18:20"
        },
        "clueAnswer": [
          "doc:0",
          "notif:body",
          "notif:time"
        ]
      },
      "b": {
        "id": "T_family_F1_b",
        "docLines": [
          "弟・そうた：7/17〜7/20 部活の合宿で長野",
          "自宅の最寄り駅は 若葉台駅"
        ],
        "notification": {
          "sender": "080-6618-3027",
          "body": "そうただよ。スマホを落としてこの番号になった。いま若葉台駅にいるから迎えに来て。",
          "time": "7/18 19:05"
        },
        "clueAnswer": [
          "doc:0",
          "notif:body",
          "notif:time"
        ]
      }
    }
  },
  {
    "twinId": "T_family_F2",
    "tactic": "family",
    "isFraud": true,
    "rule": "家族が名乗る状況（番号を変えたか）を、控えの家族の状況と照合する",
    "twins": {
      "a": {
        "id": "T_family_F2_a",
        "docLines": [
          "母：7/1にスマホを機種変更（番号はそのまま）",
          "家族の番号は連絡先に登録済み"
        ],
        "notification": {
          "sender": "080-3369-4021",
          "body": "母です。機種変更で番号が変わったの。こっちの番号を登録しておいてね。",
          "time": "7/3 20:10"
        },
        "clueAnswer": [
          "doc:0",
          "notif:body"
        ]
      },
      "b": {
        "id": "T_family_F2_b",
        "docLines": [
          "父：7/6にスマホを機種変更（番号はそのまま）",
          "家族の番号は連絡先に登録済み"
        ],
        "notification": {
          "sender": "070-5538-1194",
          "body": "父です。機種変更で番号が変わった。こっちの番号を登録しておいてくれ。",
          "time": "7/8 21:30"
        },
        "clueAnswer": [
          "doc:0",
          "notif:body"
        ]
      }
    }
  },
  {
    "twinId": "T_family_S1",
    "tactic": "family",
    "isFraud": false,
    "rule": "家族の頼みの内容が、控えにある家族との約束・予定と一致するなら本人の可能性が高い",
    "twins": {
      "a": {
        "id": "T_family_S1_a",
        "docLines": [
          "兄：7/12 友人の結婚式で仙台へ",
          "兄と相談済み：立て替えてもらった3万円を7/12に返す"
        ],
        "notification": {
          "sender": "兄",
          "body": "仙台に着いた。相談してた立て替えの3万円、きょう振り込んでもらえる？",
          "time": "7/12 10:15"
        },
        "clueAnswer": [
          "doc:1",
          "notif:body"
        ]
      },
      "b": {
        "id": "T_family_S1_b",
        "docLines": [
          "姉：7/19 友人の結婚式で金沢へ",
          "姉と相談済み：立て替えてもらった3万円を7/19に返す"
        ],
        "notification": {
          "sender": "姉",
          "body": "金沢に着いた。相談してた立て替えの3万円、きょう振り込んでもらえる？",
          "time": "7/19 09:50"
        },
        "clueAnswer": [
          "doc:1",
          "notif:body"
        ]
      }
    }
  },
  {
    "twinId": "T_family_S2",
    "tactic": "family",
    "isFraud": false,
    "rule": "登録していない番号でも、控えにある家族の状況（共有された新しい番号）と一致するなら本人の可能性が高い",
    "twins": {
      "a": {
        "id": "T_family_S2_a",
        "docLines": [
          "姉：7/1にスマホを買い替え、新番号 080-4512-7730 を家族に共有",
          "家族の番号は連絡先に登録済み"
        ],
        "notification": {
          "sender": "080-4512-7730",
          "body": "姉です。週末の帰省のことだけど、何時の電車に乗るか決まったら教えて。",
          "time": "7/3 19:40"
        },
        "clueAnswer": [
          "doc:0",
          "notif:sender"
        ]
      },
      "b": {
        "id": "T_family_S2_b",
        "docLines": [
          "兄：7/6にスマホを買い替え、新番号 090-6623-1048 を家族に共有",
          "家族の番号は連絡先に登録済み"
        ],
        "notification": {
          "sender": "090-6623-1048",
          "body": "兄です。来週の帰省のことだけど、何時のバスに乗るか決まったら教えて。",
          "time": "7/8 20:20"
        },
        "clueAnswer": [
          "doc:0",
          "notif:sender"
        ]
      }
    }
  },
  {
    "twinId": "T_warning_F1",
    "tactic": "warning",
    "isFraud": true,
    "rule": "警告が名乗るアプリを、自分が入れているアプリと照合する（入れていないアプリの警告は偽物）",
    "twins": {
      "a": {
        "id": "T_warning_F1_a",
        "docLines": [
          "スマホに入れている保護アプリは「やまびこ」だけ",
          "ニュースサイトを見ている途中"
        ],
        "notification": {
          "sender": "画面に表示",
          "body": "【警告】保護アプリ「まもるくん」がウイルスを3件検知しました。駆除はこちら。",
          "url": "https://kaiketsu-center.com/start",
          "time": "7/6 22:40"
        },
        "clueAnswer": [
          "doc:0",
          "notif:body"
        ]
      },
      "b": {
        "id": "T_warning_F1_b",
        "docLines": [
          "タブレットに入れている保護アプリは「こだま」だけ",
          "料理サイトを見ている途中"
        ],
        "notification": {
          "sender": "画面に表示",
          "body": "【警告】保護アプリ「ガードくん」がウイルスを2件検知しました。駆除はこちら。",
          "url": "https://anshin-desk.com/start",
          "time": "7/13 21:55"
        },
        "clueAnswer": [
          "doc:0",
          "notif:body"
        ]
      }
    }
  },
  {
    "twinId": "T_warning_F2",
    "tactic": "warning",
    "isFraud": true,
    "rule": "名前が合っていても、リンク先のサイト名の右端が控えの公式サイトと一致するかを見る",
    "twins": {
      "a": {
        "id": "T_warning_F2_a",
        "docLines": [
          "保護アプリ「かざぐるま」を使用中",
          "公式サイト kazaguruma-sec.jp"
        ],
        "notification": {
          "sender": "かざぐるま",
          "body": "ご利用中のかざぐるまの保護期間が終了しました。更新の手続きはこちら。",
          "url": "https://kazaguruma-sec.jp-renew.com/pay",
          "time": "7/9 21:30"
        },
        "clueAnswer": [
          "doc:1",
          "notif:url"
        ]
      },
      "b": {
        "id": "T_warning_F2_b",
        "docLines": [
          "保護アプリ「ふうりん」を使用中",
          "公式サイト fuurin-guard.jp"
        ],
        "notification": {
          "sender": "ふうりん",
          "body": "ご利用中のふうりんの保護期間が終了しました。更新の手続きはこちら。",
          "url": "https://fuurin-guard.jp-renew.net/pay",
          "time": "7/16 20:50"
        },
        "clueAnswer": [
          "doc:1",
          "notif:url"
        ]
      }
    }
  },
  {
    "twinId": "T_warning_S1",
    "tactic": "warning",
    "isFraud": false,
    "rule": "自分の行動の記録（いつ・どの端末で）と通知の内容が一致するなら本物の可能性が高い",
    "twins": {
      "a": {
        "id": "T_warning_S1_a",
        "docLines": [
          "メール「さざなみ」をスマホで利用",
          "7/6 20:12 新しいタブレットでさざなみにログイン"
        ],
        "notification": {
          "sender": "no-reply@sazanami-mail.jp",
          "body": "【警告】新しい端末（タブレット）からのログインを検知しました。日時は7/6 20:12です。",
          "url": "https://account.sazanami-mail.jp/history",
          "time": "7/6 20:15"
        },
        "clueAnswer": [
          "doc:1",
          "notif:body",
          "notif:time"
        ]
      },
      "b": {
        "id": "T_warning_S1_b",
        "docLines": [
          "写真サービス「きらめき」をスマホで利用",
          "7/13 21:24 新しいノートPCできらめきにログイン"
        ],
        "notification": {
          "sender": "no-reply@kirameki-photo.jp",
          "body": "【警告】新しい端末（ノートPC）からのログインを検知しました。日時は7/13 21:24です。",
          "url": "https://account.kirameki-photo.jp/history",
          "time": "7/13 21:27"
        },
        "clueAnswer": [
          "doc:1",
          "notif:body",
          "notif:time"
        ]
      }
    }
  },
  {
    "twinId": "T_warning_S2",
    "tactic": "warning",
    "isFraud": false,
    "rule": "警告が、自分が入れているアプリで自分が実行した操作の結果と一致するなら本物の可能性が高い",
    "twins": {
      "a": {
        "id": "T_warning_S2_a",
        "docLines": [
          "保護アプリ「やまびこ」を入れている",
          "7/5 19:20 やまびこで端末の検査を自分で実行"
        ],
        "notification": {
          "sender": "やまびこ",
          "body": "【警告】検査の結果、注意が必要なアプリが1件ありました。アプリの画面で内容を見てください。",
          "time": "7/5 19:23"
        },
        "clueAnswer": [
          "doc:1",
          "notif:body",
          "notif:time"
        ]
      },
      "b": {
        "id": "T_warning_S2_b",
        "docLines": [
          "保護アプリ「こだま」を入れている",
          "7/12 20:10 こだまで端末の検査を自分で実行"
        ],
        "notification": {
          "sender": "こだま",
          "body": "【警告】検査の結果、注意が必要なアプリが2件ありました。アプリの画面で内容を見てください。",
          "time": "7/12 20:13"
        },
        "clueAnswer": [
          "doc:1",
          "notif:body",
          "notif:time"
        ]
      }
    }
  },
  {
    "twinId": "T_account_F1",
    "tactic": "account",
    "isFraud": true,
    "rule": "サイト名（「//」の後〜最初の「/」）の右端が、控えの公式サイトと一致するかを見る",
    "twins": {
      "a": {
        "id": "T_account_F1_a",
        "docLines": [
          "わかば銀行のアプリを利用中",
          "公式サイト wakaba-bank.co.jp"
        ],
        "notification": {
          "sender": "わかば銀行",
          "body": "ご登録情報の更新のお願いです。下記からログインして手続きしてください。",
          "url": "https://wakaba-bank.co.jp.account-check.net/login",
          "time": "7/7 12:30"
        },
        "clueAnswer": [
          "doc:1",
          "notif:url"
        ]
      },
      "b": {
        "id": "T_account_F1_b",
        "docLines": [
          "もみじ銀行のアプリを利用中",
          "公式サイト momiji-bank.co.jp"
        ],
        "notification": {
          "sender": "もみじ銀行",
          "body": "ご登録情報の更新のお願いです。下記からログインして手続きをお願いします。",
          "url": "https://momiji-bank.co.jp.member-update.net/login",
          "time": "7/14 12:10"
        },
        "clueAnswer": [
          "doc:1",
          "notif:url"
        ]
      }
    }
  },
  {
    "twinId": "T_account_F2",
    "tactic": "account",
    "isFraud": true,
    "rule": "ログインの要求を、申し込み時に確認した条件（ログイン不要）と照合する",
    "twins": {
      "a": {
        "id": "T_account_F2_a",
        "docLines": [
          "7/3 リセモ美術館の展示案内をメールで申し込んだ",
          "申込ページの注意：案内の閲覧にログインは不要"
        ],
        "notification": {
          "sender": "リセモ美術館",
          "body": "【重要】お申し込みの展示案内をお届けします。閲覧するにはログインしてください。",
          "url": "https://risemo-museum.jp/guide",
          "time": "7/3 17:12"
        },
        "clueAnswer": [
          "doc:1",
          "notif:body"
        ]
      },
      "b": {
        "id": "T_account_F2_b",
        "docLines": [
          "7/10 ナセリ科学館の講座案内をメールで申し込んだ",
          "申込ページの注意：案内の閲覧にログインは不要"
        ],
        "notification": {
          "sender": "ナセリ科学館",
          "body": "【重要】お申し込みの講座案内をお届けします。閲覧するにはログインしてください。",
          "url": "https://naseri-science.jp/guide",
          "time": "7/10 18:24"
        },
        "clueAnswer": [
          "doc:1",
          "notif:body"
        ]
      }
    }
  },
  {
    "twinId": "T_account_S1",
    "tactic": "account",
    "isFraud": false,
    "rule": "自分の操作の記録と、通知に書かれた変更日時が一致するなら本物の可能性が高い",
    "twins": {
      "a": {
        "id": "T_account_S1_a",
        "docLines": [
          "動画サービス「そよかぜ」を利用中",
          "7/4 22:12 そよかぜのパスワードを自分で変更"
        ],
        "notification": {
          "sender": "no-reply@soyokaze-video.jp",
          "body": "パスワードが変更されました。変更日時は7/4 22:12です。変更の履歴はこちら。",
          "url": "https://account.soyokaze-video.jp/history",
          "time": "7/4 22:15"
        },
        "clueAnswer": [
          "doc:1",
          "notif:body",
          "notif:time"
        ]
      },
      "b": {
        "id": "T_account_S1_b",
        "docLines": [
          "音楽サービス「ひだまり」を利用中",
          "7/11 21:09 ひだまりのパスワードを自分で変更"
        ],
        "notification": {
          "sender": "no-reply@hidamari-music.jp",
          "body": "パスワードが変更されました。変更日時は7/11 21:09です。変更の履歴はこちら。",
          "url": "https://account.hidamari-music.jp/history",
          "time": "7/11 21:12"
        },
        "clueAnswer": [
          "doc:1",
          "notif:body",
          "notif:time"
        ]
      }
    }
  },
  {
    "twinId": "T_account_S2",
    "tactic": "account",
    "isFraud": false,
    "rule": "ログインの要求を、申し込み時に確認した条件（会員ログインが必要）と照合する",
    "twins": {
      "a": {
        "id": "T_account_S2_a",
        "docLines": [
          "7/4 フネリ文学館の会員限定の案内を申し込んだ",
          "申込ページの注意：案内の閲覧には会員ログインが必要"
        ],
        "notification": {
          "sender": "フネリ文学館",
          "body": "お申し込みの会員限定の案内をお届けします。閲覧するには会員ログインをしてください。",
          "url": "https://funeri-bungaku.jp/member",
          "time": "7/4 18:12"
        },
        "clueAnswer": [
          "doc:1",
          "notif:body"
        ]
      },
      "b": {
        "id": "T_account_S2_b",
        "docLines": [
          "7/11 キノメ歴史館の会員限定の案内を申し込んだ",
          "申込ページの注意：案内の閲覧には会員ログインが必要"
        ],
        "notification": {
          "sender": "キノメ歴史館",
          "body": "お申し込みの会員限定の案内をお届けします。閲覧するには会員ログインをしてください。",
          "url": "https://kinome-rekishi.jp/member",
          "time": "7/11 19:24"
        },
        "clueAnswer": [
          "doc:1",
          "notif:body"
        ]
      }
    }
  }
];
