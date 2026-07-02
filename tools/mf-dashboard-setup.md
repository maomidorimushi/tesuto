# MF会計 財務ダッシュボード セットアップガイド

## 概要

このガイドでは2つのトラックを設定します：

| トラック | 内容 | 準備時間 |
|---------|------|---------|
| **Track 1 (MCP)** | Claude Code から自然言語でMF会計を操作 | 10〜15分 |
| **Track 2 (ダッシュボード)** | ブラウザで常時閲覧できるWebダッシュボード | 20〜30分 |

---

## Track 1: MF会計 MCP を Claude Code に接続する

MF会計がリモートMCPサーバーを提供しているため、設定するだけで  
Claude Code に「今月の売上は？」と聞けるようになります。

### ステップ1: MF会計のAPIトークンを確認する

1. MF会計にログイン
2. 「設定」→「API・外部連携」→「APIキー管理」を開く
3. アクセストークンをコピーしておく

### ステップ2: MCPサーバーのURLを確認する

1. https://developers.biz.moneyforward.com/mcp/ を開く
2. 「MCPサーバーURL」と「認証方法」を確認する
3. Claude Code 向けの接続設定をコピーする

### ステップ3: Claude Code に設定を追加する

`C:\Users\maooo\OneDrive\Desktop\テスト\.claude\settings.local.json` を開いて、
`mcpServers` セクションを追加します：

```json
{
  "permissions": {
    "allow": [...]
  },
  "mcpServers": {
    "moneyforward-accounting": {
      "type": "sse",
      "url": "https://[MF公式サイトで確認したURL]",
      "headers": {
        "Authorization": "Bearer [あなたのアクセストークン]"
      }
    }
  }
}
```

> ⚠️ `settings.local.json` は `.gitignore` に追加してください（トークンがGitにコミットされないように）

### ステップ4: 動作確認

Claude Code で以下のように聞いてみる：
```
今月の売上と支出を教えて
先月と比べてどうだった？
○○事業所の今月の売上は？
```

---

## Track 2: ダッシュボードを本番接続する

### 前提条件
- ダッシュボード（`dashboard.html`）はすでに Vercel にデプロイ済み
- モックデータで動作することを確認済み（黄色の「モックデータ」バッジが表示されている状態）

### ステップ1: MF会計のOAuthトークンを取得する

MF会計のアクセストークンは OAuth 2.0 で発行されます。

**方法A: MF会計の設定画面から取得（個人利用）**
1. MF会計にログイン → 設定 → APIキー管理
2. 発行済みのアクセストークンをコピー

**方法B: OAuth フローで取得（推奨・長期運用向け）**
1. https://developers.biz.moneyforward.com/ でアプリを登録
2. Client ID と Client Secret を取得
3. 認可コードフローでアクセストークン＋リフレッシュトークンを取得
4. 両方を Vercel 環境変数に保存

### ステップ2: Vercel 環境変数を設定する

1. https://vercel.com/dashboard を開く
2. `tesuto` プロジェクト → Settings → Environment Variables
3. 以下を追加：

| Key | Value | 説明 |
|-----|-------|------|
| `MF_ACCESS_TOKEN` | `eyJ...（アクセストークン）` | **必須** |
| `MF_API_BASE_URL` | `https://accounting.api.moneyforward.com/api/v3` | 任意（デフォルト値あり） |

> ⚠️ Environment として「Production」「Preview」「Development」すべてにチェックを入れる

4. Save → Vercel が自動で再デプロイされるのを待つ（2〜3分）

### ステップ3: APIエンドポイントの確認と調整

`api/mf.js` の `endpoints` オブジェクトに定義されているパスは推定値です。
実際の MF会計 API ドキュメント（https://developers.biz.moneyforward.com/docs/）で確認し、
`transformResponse` 関数を実装してください。

**確認手順:**

```bash
# ローカルで curl テスト（トークンがあれば）
curl -H "Authorization: Bearer [token]" \
  "https://accounting.api.moneyforward.com/api/v3/trial_balance?year=2026&month=7"
```

レスポンスの JSON 構造を確認して、`api/mf.js` の `transformResponse` を実装します：

```javascript
function transformResponse(type, raw, year, month) {
  if (type === 'summary') {
    return {
      currentMonth: {
        revenue:  raw.YOUR_FIELD_NAME_HERE,  // ← 実際のフィールド名に変更
        expenses: raw.YOUR_FIELD_NAME_HERE,
      },
      lastMonth: { ... }
    };
  }
  // ... 他のtypeも同様に実装
}
```

### ステップ4: ダッシュボードのPINを変更する

`dashboard.html` を開いて、ブラウザの開発者ツールのコンソールで：

```javascript
localStorage.setItem('dash_pin', '新しい4〜6桁のPIN');
```

または `dashboard.html` の以下の行を直接変更：
```javascript
const CONFIG = {
  PIN: localStorage.getItem('dash_pin') || '0000',  // '0000' を変更
  ...
};
```

> ⚠️ PINは簡易的なアクセス制限です。より強固な保護が必要な場合は
> Vercel の「Password Protection」機能（有料プラン）を検討してください。

---

## APIトークンの更新（期限切れ時）

アクセストークンが期限切れになると、ダッシュボードは自動的にモックデータに
フォールバックします（「モックデータ」バッジが表示されます）。

更新手順:
1. MF会計でトークンを再発行
2. Vercel Dashboard → Environment Variables → `MF_ACCESS_TOKEN` を更新
3. Vercel が自動で再デプロイ → 2〜3分で反映

---

## トラブルシューティング

| 症状 | 原因 | 対処 |
|------|------|------|
| 「モックデータ」バッジが消えない | `MF_ACCESS_TOKEN` 未設定 | Vercel 環境変数を確認 |
| 「モックデータ」バッジが消えない | トークン期限切れ | トークンを再発行 |
| 「モックデータ」バッジが消えない | APIエンドポイントが違う | `api/mf.js` の URL を修正 |
| ダッシュボードが真っ白 | Chart.js CDN が読めない | ネットワーク確認、CDN URL確認 |
| PINを忘れた | — | ブラウザの devtools → Application → localStorage → `dash_pin` を確認 |

---

## セキュリティチェックリスト

- [ ] `.gitignore` に `settings.local.json` を追加済み
- [ ] Vercel 環境変数にトークンを設定（コードには書かない）
- [ ] MF会計のAPIトークンは「読み取り専用」権限のみ
- [ ] ダッシュボードのPINを「0000」から変更済み
- [ ] `dashboard.html` のURLは社外に共有しない

---

## ファイル一覧

| ファイル | 役割 |
|---------|------|
| `dashboard.html` | ダッシュボード フロントエンド |
| `api/mf.js` | Vercel サーバーレス関数（MF会計 APIプロキシ） |
| `tools/mf-dashboard-setup.md` | このファイル（セットアップガイド） |
