/**
 * Vercel Serverless Function: MF会計 API プロキシ
 *
 * エンドポイント: GET /api/mf?type=summary|monthly|expenses|offices|balance
 *
 * 環境変数（Vercel Dashboard > Settings > Environment Variables で設定）:
 *   MF_ACCESS_TOKEN  ... MF会計 OAuth アクセストークン（必須）
 *   MF_API_BASE_URL  ... MF会計 API ベースURL（任意、デフォルト値あり）
 *
 * トークン未設定時はモックデータを返す（ダッシュボードは常に動作する）
 */

// ── MF会計 API 設定 ─────────────────────────────────────────
// 公式ドキュメント: https://developers.biz.moneyforward.com/
// ※ 正確なエンドポイントパスは公式ドキュメントで確認してください
const MF_API_BASE = process.env.MF_API_BASE_URL
  || 'https://accounting.api.moneyforward.com/api/v3';

// ── モックデータ ──────────────────────────────────────────────
function buildMonthLabels(count) {
  const labels = [];
  const now = new Date();
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    labels.push(`${d.getMonth() + 1}月`);
  }
  return labels;
}

const MOCK = {
  summary: {
    currentMonth: { revenue: 4850000, expenses: 3120000 },
    lastMonth:    { revenue: 4210000, expenses: 2980000 },
  },
  monthly: {
    labels: buildMonthLabels(12),
    revenue:  [3200000, 3800000, 4100000, 3900000, 4500000, 4200000, 3800000, 4100000, 4400000, 4700000, 4210000, 4850000],
    expenses: [2100000, 2400000, 2800000, 2600000, 3100000, 2900000, 2700000, 2850000, 2950000, 3000000, 2980000, 3120000],
  },
  expenses: {
    labels: ['人件費', '仕入高', '地代家賃', '水道光熱費', '通信費', 'その他'],
    values: [1800000, 580000, 320000, 145000, 98000, 177000],
  },
  offices: {
    labels: ['本社', '○○事業所', '△△事業所'],
    revenue:  [2100000, 1650000, 1100000],
    expenses: [1400000,  980000,  740000],
  },
  balance: {
    labels: buildMonthLabels(7),
    values: [8200000, 9100000, 9800000, 10200000, 11400000, 12100000, 13300000],
  },
};

// ── MF会計 API 呼び出し ───────────────────────────────────────
async function fetchFromMF(type, token, query) {
  const now = new Date();
  const year  = query.year  || now.getFullYear();
  const month = query.month || (now.getMonth() + 1);

  const headers = {
    'Authorization': `Bearer ${token}`,
    'Accept': 'application/json',
  };

  // ── エンドポイント定義 ──
  // ⚠️ 正確なパスは https://developers.biz.moneyforward.com/ で確認してください
  // 以下は推定値です。APIドキュメントに合わせて調整が必要な場合があります。
  const endpoints = {
    summary: `${MF_API_BASE}/trial_balance?year=${year}&month=${month}`,
    monthly: `${MF_API_BASE}/reports/transition?year=${year}`,
    expenses: `${MF_API_BASE}/trial_balance?year=${year}&month=${month}&category=expense`,
    offices:  `${MF_API_BASE}/reports/department_comparison?year=${year}&month=${month}`,
    balance:  `${MF_API_BASE}/accounts/aggregated_balance`,
  };

  const url = endpoints[type];
  if (!url) throw new Error(`Unknown type: ${type}`);

  const resp = await fetch(url, { headers });

  if (resp.status === 401) {
    throw new Error('MF_ACCESS_TOKEN が無効または期限切れです。Vercel 環境変数を確認してください。');
  }
  if (!resp.ok) {
    const body = await resp.text();
    throw new Error(`MF API ${resp.status}: ${body.slice(0, 200)}`);
  }

  const raw = await resp.json();

  // ── レスポンスをダッシュボード形式に変換 ──
  return transformResponse(type, raw, year, month);
}

// ── MF API レスポンス → ダッシュボード用データ変換 ────────────
// ⚠️ MF会計 API の実際のレスポンス構造に合わせて修正してください
function transformResponse(type, raw, year, month) {
  // MF会計 API のレスポンス構造が確認できたら、ここを実装します
  // 現時点では生データをそのまま返します（デバッグ用）
  // 実装例（概念）:
  //
  // if (type === 'summary') {
  //   return {
  //     currentMonth: {
  //       revenue:  raw.sales_total,
  //       expenses: raw.expenses_total,
  //     },
  //     lastMonth: { ... }
  //   };
  // }
  //
  // 上記の変換を実装するには、実際のAPIレスポンスのフィールド名が必要です。
  // tools/mf-dashboard-setup.md の手順でAPIレスポンスを確認してください。

  return raw;
}

// ── メインハンドラー ──────────────────────────────────────────
module.exports = async function handler(req, res) {
  // CORS（同一ドメインのみ許可 - Vercel では自動的に同一オリジン）
  res.setHeader('Access-Control-Allow-Origin', process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : '*'); // 開発時のみ * を許可
  res.setHeader('Access-Control-Allow-Methods', 'GET');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const { type = 'summary' } = req.query;

  if (!['summary', 'monthly', 'expenses', 'offices', 'balance'].includes(type)) {
    return res.status(400).json({ error: `Invalid type: ${type}` });
  }

  const token = process.env.MF_ACCESS_TOKEN;

  // ── トークン未設定 → モックデータを返す ──
  if (!token) {
    console.log(`[mf-proxy] No MF_ACCESS_TOKEN, returning mock data for type=${type}`);
    return res.status(200).json({
      data: MOCK[type],
      mock: true,
      message: 'MF_ACCESS_TOKEN 未設定のためモックデータを返しています',
    });
  }

  // ── 実際の MF会計 API を呼び出す ──
  try {
    const data = await fetchFromMF(type, token, req.query);
    return res.status(200).json({ data, mock: false });
  } catch (err) {
    console.error(`[mf-proxy] API error for type=${type}:`, err.message);

    // エラー時はモックデータにフォールバック（ダッシュボードが止まらないように）
    return res.status(200).json({
      data: MOCK[type],
      mock: true,
      error: err.message,
    });
  }
};
