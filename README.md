# shuku-inc.github.io

「SHUKU（宿）」の組織ホームページです。GitHub Pages で公開しています（<https://shuku-inc.github.io>）。
ビルド不要の素の HTML5 / CSS3 / JavaScript によるマルチページ構成です。

## フォルダ構成

```
shuku-site/
├─ index.html / 404.html            トップページ・エラーページ
├─ about/ course/ event/ apply/ contact/ game/   各ページ（フォルダ名がそのまま公開URL）
│   └─ event/2026-08-kids-ai/       8月の回の詳細ページ
├─ robots.txt / sitemap.xml / favicon.ico / google….html   検索エンジン向け（ルート固定）
│
├─ css/style.css                    全ページ共通のスタイル（デザイン基盤に準拠）
├─ js/main.js                       共通スクリプト（メニュー等）
├─ assets/
│   ├─ logo/                        ロゴ・ファビコン
│   ├─ images/                      組織責任者の写真・OG 画像
│   └─ illustrations/
│       ├─ icons/                   アイコン
│       ├─ patterns/                背景パターン
│       └─ scenes/                  場面イラスト
│
├─ dev/                             開発用（公開物ではない）
│   ├─ check-site.js                公開前の安全点検
│   └─ config/                      lint・a11y・Lighthouse の設定
├─ .github/                         CI（check.yml）と dependabot
└─ package.json                     開発用コマンドの定義
```

### 置き場所のルール

- **ページのフォルダやルートの検索エンジン向けファイルは動かさない。** ビルド工程がないため、フォルダ名がそのまま URL になる。
- **新しいページ**は `<ページ名>/index.html` を作り、`sitemap.xml` と `.pa11yci.json`（`dev/config/`）にも追記する。
- **開発用のものは `dev/` に置く。** ただし `.prettierignore` と `.github/` はツールの仕様上ルートに置く。
- **イラストを新しくサイトで使う場合は、`.gitignore` に `!assets/illustrations/...` を追記する。**
  既定ではイラスト素材を追跡しておらず、追記しないと push されず公開ページに表示されない。

## セットアップ

Node.js 22 が必要です。

```
npm ci
```

## よく使うコマンド

| コマンド                  | 内容                                                        |
| ------------------------- | ----------------------------------------------------------- |
| `npm run serve`           | ローカル確認用サーバーを起動（<http://localhost:8080>）     |
| `npm run lint`            | HTML・CSS・JS・整形・安全点検をまとめて実行                 |
| `npm run format`          | Prettier で整形                                             |
| `npm run check:safety`    | 内部向けの記述・鍵の混入・リンク切れを点検                  |
| `npm run test:a11y`       | アクセシビリティ点検（先に `npm run serve` を起動しておく） |
| `npm run test:lighthouse` | Lighthouse 計測（結果は `.lighthouseci/`、Git 管理外）      |

## 公開

`main` ブランチへの push で GitHub Pages に自動で公開されます。
PR のたびに CI（`.github/workflows/check.yml`）が点検を実行します。現状は指摘が片づくまで「報告のみ」の運用です。

## デザイン・素材の方針

- デザインは「デザイン基盤」（動き・形・余白・アクセシビリティ・性能）に準拠する。ホバーの影・スクロール連動の3Dカメラ・カードフリップを採用。UI の実装ではアクセシビリティとレスポンシブ対応も必ず満たす。
- 動きの演出には GSAP（版固定・SRI 付き、`js/main.js` から読み込み）を使う。動きを減らす設定・データ節約・描画が遅い端末では静止表示になる。
- ロゴ（`assets/logo/shuku-logo.png`）は AI による再生成・改変をしない。
- 組織責任者の写真（`assets/images/founder.jpg`）は AI 生成ではなく本人の実写真を使う。
