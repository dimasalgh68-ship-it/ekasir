export interface KqrisProviderInfo {
  id: number;
  provider: 'shopee' | 'gopay' | 'custom' | 'bank_transfer';
  label: string;
  provider_selector: string;
  active: boolean;
  configured: boolean;
  has_qris_static?: boolean;
  status: string;
  merchant_name?: string;
  merchant_city?: string;
}

export interface KqrisAccountData {
  user_id: string;
  username: string;
  first_name: string;
  active_provider: string;
  active_provider_label: string | null;
  active_provider_selector: string | null;
  providers: KqrisProviderInfo[];
  is_active: boolean;
  balance: number;
  qris_creation_fee: number;
  subscription_active: boolean;
}

export interface KqrisTransactionProduct {
  name: string;
  price: number;
  qty: number;
}

export interface KqrisCreateTransactionPayload {
  amount: number;
  description?: string;
  products?: KqrisTransactionProduct[];
  provider?: string;
  callback_url?: string;
}

export interface KqrisCreatedTransactionData {
  id: string;
  token: string;
  payment_type: 'qris' | 'bank_transfer';
  payment_link: string;
  description?: string;
  qris_url: string | null;
  qris_string: string | null;
  bank_name?: string | null;
  bank_logo?: string | null;
  account_number?: string | null;
  account_holder_name?: string | null;
  amount: number;
  requested_amount: number;
  unique_code: number;
  creation_fee: number;
  balance_remaining: number;
  expires_at: string;
  expires_in_seconds: number;
  idempotent_replay?: boolean;
  provider: string;
  label?: string;
  provider_selector?: string;
}

export interface KqrisPaidTransactionDetail {
  transactionId: string;
  amount: number;
  status: string;
  time?: string;
  timestamp?: number;
  issuer?: string;
  provider: string;
  label?: string;
  provider_selector?: string;
}

export interface KqrisPaymentCheckResult {
  success: boolean;
  paid: boolean;
  status: string;
  provider?: string;
  label?: string;
  provider_selector?: string;
  transaction?: KqrisPaidTransactionDetail;
}

function normalizeBaseUrl(baseUrl: string): string {
  return (baseUrl || 'https://kqris.web.id').trim().replace(/\/+$/, '');
}

async function parseJsonSafe(res: Response): Promise<Record<string, unknown>> {
  const text = await res.text();
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    throw new Error(text || `HTTP ${res.status}`);
  }
}

export async function fetchKqrisAccount(
  baseUrl: string,
  apiKey: string
): Promise<KqrisAccountData> {
  const url = `${normalizeBaseUrl(baseUrl)}/v1/account`;
  const res = await fetch(url, {
    method: 'GET',
    headers: {
      'x-api-key': apiKey.trim(),
    },
  });
  const json = await parseJsonSafe(res);
  if (!res.ok || json.success === false) {
    throw new Error(
      typeof json.error === 'string'
        ? json.error
        : `Gagal memuat akun Karuhun QRIS (HTTP ${res.status})`
    );
  }
  return json.data as KqrisAccountData;
}

export async function createKqrisTransaction(
  baseUrl: string,
  apiKey: string,
  payload: KqrisCreateTransactionPayload,
  idempotencyKey?: string
): Promise<KqrisCreatedTransactionData> {
  const url = `${normalizeBaseUrl(baseUrl)}/v1/transaction`;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'x-api-key': apiKey.trim(),
  };
  if (idempotencyKey) {
    headers['Idempotency-Key'] = idempotencyKey;
  }

  const body: Record<string, unknown> = {
    amount: Math.round(payload.amount),
  };
  if (payload.description) body.description = payload.description.slice(0, 500);
  if (payload.products && payload.products.length > 0) body.products = payload.products;
  if (payload.provider) body.provider = payload.provider;
  if (payload.callback_url) body.callback_url = payload.callback_url;

  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
  const json = await parseJsonSafe(res);
  if (!res.ok || json.success === false) {
    throw new Error(
      typeof json.error === 'string'
        ? json.error
        : `Gagal membuat transaksi QRIS (HTTP ${res.status})`
    );
  }
  return json.data as KqrisCreatedTransactionData;
}

export async function checkKqrisPayment(
  baseUrl: string,
  apiKey: string,
  token: string,
  provider?: string
): Promise<KqrisPaymentCheckResult> {
  const url = `${normalizeBaseUrl(baseUrl)}/v1/payment/check`;
  const body: Record<string, unknown> = {
    token,
    wait: false,
  };
  if (provider) body.provider = provider;

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey.trim(),
    },
    body: JSON.stringify(body),
  });
  const json = await parseJsonSafe(res);
  if (!res.ok || json.success === false) {
    throw new Error(
      typeof json.error === 'string'
        ? json.error
        : `Gagal cek status pembayaran (HTTP ${res.status})`
    );
  }
  return json as unknown as KqrisPaymentCheckResult;
}
