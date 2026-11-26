/**
 * 截图识别：调用阿里云百炼（OpenAI 兼容接口），把一张截图变成结构化 JSON。
 * 这个文件不依赖 Deno 或 Node 的专有 API，Qoder Sites 函数和本地 vite 开发服务器共用。
 *
 * 约定：大模型只负责“认字”，所有算账都在前端的确定性引擎里完成。
 */

export interface AnalyzeEnv {
  apiKey?: string;
  model?: string;
  baseUrl?: string;
}

export interface AnalyzeInput {
  /** 一张长截图切成的若干段，按从上到下的顺序 */
  segments: string[];
  fileName?: string;
}

type Platform = 'meituan' | 'dianping' | 'douyin' | 'doushengsheng';

export interface ScreenshotResult {
  kind: 'deal' | 'menu' | 'store' | 'other';
  platform: Platform | 'miniapp' | null;
  storeName: string | null;
  deal: {
    setName: string;
    servingsMin: number;
    servingsMax: number;
    payPrice: number;
    originalPrice: number;
    cuts: { label: string; amount: number }[];
    groups: {
      title: string;
      pick: number;
      options: { name: string; qty: number; unit?: string; claimedPrice: number | null }[];
    }[];
    rules: string[];
  } | null;
  menu: { name: string; price: number; unit?: string; isFrom?: boolean }[];
  /** 大模型对没有标价的核心菜给出的参考价，只用于“补价”输入框的默认值 */
  estimates: { name: string; price: number }[];
}

export const DEFAULT_MODEL = 'qwen3.8-flash';
export const DEFAULT_BASE_URL = 'https://dashscope.aliyuncs.com/compatible-mode/v1';

const PROMPT = `你是一个读取中国餐饮团购截图的助手。下面是同一张手机长截图从上到下切成的几段，请把它读成 JSON。

先判断截图类型 kind：
- "deal"：美团 / 大众点评 / 抖音 / 抖省省 的团购套餐详情页
- "menu"：商家自己的点餐小程序菜单（每道菜有单点价）
- "store"：店铺首页、套餐列表页
- "other"：其他

platform 取值：meituan（美团）、dianping（大众点评）、douyin（抖音团购）、doushengsheng（抖省省）、miniapp（商家小程序），看不出来写 null。
判断依据：大众点评有“必吃榜”“点评”字样；抖省省有“抖省省”字样或粉色“平台补贴”；抖音团购通常写“全网低价”“已售”；美团通常有“美团”字样或黄色元素。

只输出如下 JSON，不要任何解释：
{
  "kind": "deal" | "menu" | "store" | "other",
  "platform": "meituan" | "dianping" | "douyin" | "doushengsheng" | "miniapp" | null,
  "storeName": 店名或 null,
  "deal": null 或 {
    "setName": 套餐名,
    "servingsMin": 适用最少人数（双人餐=2，8-10人餐=8）,
    "servingsMax": 适用最多人数,
    "payPrice": 页面最醒目的到手价（数字）,
    "originalPrice": 页面写的原价 / 零售价 / 门市价（数字）,
    "cuts": [{"label": 优惠名, "amount": 金额}],
    "groups": [{
      "title": 分组名（如“荤菜”）,
      "pick": 这一组能选几样（“3选1”写 1；没写几选几就等于这一组的菜数）,
      "options": [{"name": 菜名, "qty": 数量（“2份”写 2）, "unit": 单位, "claimedPrice": 这一项旁边标的价格，标 ¥0 或没标写 null}]
    }],
    "rules": [使用限制，如“包间不可用”“节假日不可用”“到店另付锅底费”]
  },
  "menu": [{"name": 菜名, "price": 单点价, "unit": 单位, "isFrom": 价格写“起”时为 true}],
  "estimates": [{"name": 菜名, "price": 你估计的这家店单点价}]
}

规则：
1. 只写截图里真实看得到的内容，看不清的写 null，不要编造菜品。
2. kind 不是 deal 时 deal 写 null；kind 不是 menu 时 menu 写 []。
3. estimates 只在 kind 为 deal 时填写：给套餐里最贵的 3~5 道菜估一个单点价，没把握就不写。
4. 纸巾、湿巾、餐具、茶位也要照实列出，它们是判断“凑数”的依据。`;

/* ------------------------------------------------------------------ */

function num(v: unknown, fallback = 0): number {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string') {
    const m = v.replace(/,/g, '').match(/-?\d+(\.\d+)?/);
    if (m) return Number(m[0]);
  }
  return fallback;
}

function str(v: unknown): string {
  return typeof v === 'string' ? v.trim() : '';
}

function nullableNum(v: unknown): number | null {
  const n = num(v, NaN);
  return Number.isFinite(n) && n > 0 ? n : null;
}

const PLATFORMS = ['meituan', 'dianping', 'douyin', 'doushengsheng', 'miniapp'];

export function normalizeResult(raw: unknown): ScreenshotResult {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const kindRaw = str(r.kind);
  const kind = (['deal', 'menu', 'store', 'other'].includes(kindRaw) ? kindRaw : 'other') as ScreenshotResult['kind'];
  const platformRaw = str(r.platform);
  const platform = (PLATFORMS.includes(platformRaw) ? platformRaw : null) as ScreenshotResult['platform'];

  let deal: ScreenshotResult['deal'] = null;
  const d = r.deal as Record<string, unknown> | null | undefined;
  if (kind === 'deal' && d && typeof d === 'object') {
    const groups = (Array.isArray(d.groups) ? d.groups : [])
      .map((g: Record<string, unknown>) => {
        const options = (Array.isArray(g?.options) ? g.options : [])
          .map((o: Record<string, unknown>) => ({
            name: str(o?.name),
            qty: Math.max(1, Math.round(num(o?.qty, 1))),
            unit: str(o?.unit) || undefined,
            claimedPrice: nullableNum(o?.claimedPrice),
          }))
          .filter((o: { name: string }) => o.name);
        const pick = Math.round(num(g?.pick, options.length));
        return {
          title: str(g?.title) || '套餐内容',
          pick: Math.min(options.length, Math.max(1, pick || options.length)),
          options,
        };
      })
      .filter((g: { options: unknown[] }) => g.options.length > 0);

    const servingsMin = Math.max(1, Math.round(num(d.servingsMin, 2)));
    const servingsMax = Math.max(servingsMin, Math.round(num(d.servingsMax, servingsMin)));
    const payPrice = num(d.payPrice);
    deal = {
      setName: str(d.setName) || '未命名套餐',
      servingsMin,
      servingsMax,
      payPrice,
      originalPrice: Math.max(num(d.originalPrice), payPrice),
      cuts: (Array.isArray(d.cuts) ? d.cuts : [])
        .map((c: Record<string, unknown>) => ({ label: str(c?.label) || '优惠', amount: num(c?.amount) }))
        .filter((c: { amount: number }) => c.amount > 0),
      groups,
      rules: (Array.isArray(d.rules) ? d.rules : []).map(str).filter(Boolean).slice(0, 8),
    };
    if (!deal.payPrice || !deal.groups.length) deal = null;
  }

  const menu = (kind === 'menu' && Array.isArray(r.menu) ? r.menu : [])
    .map((m: Record<string, unknown>) => ({
      name: str(m?.name),
      price: num(m?.price),
      unit: str(m?.unit) || undefined,
      isFrom: m?.isFrom === true,
    }))
    .filter((m: { name: string; price: number }) => m.name && m.price > 0);

  const estimates = (Array.isArray(r.estimates) ? r.estimates : [])
    .map((e: Record<string, unknown>) => ({ name: str(e?.name), price: num(e?.price) }))
    .filter((e: { name: string; price: number }) => e.name && e.price > 0)
    .slice(0, 8);

  return {
    kind: deal ? 'deal' : kind === 'deal' ? 'other' : kind,
    platform,
    storeName: str(r.storeName) || null,
    deal,
    menu,
    estimates,
  };
}

function extractJson(text: string): unknown {
  const cleaned = text.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const m = cleaned.match(/\{[\s\S]*\}/);
    if (m) return JSON.parse(m[0]);
    throw new Error('模型没有返回 JSON');
  }
}

export class AnalyzeError extends Error {
  constructor(
    public code: string,
    message: string,
    public status = 500,
  ) {
    super(message);
  }
}

export async function analyzeScreenshot(input: AnalyzeInput, env: AnalyzeEnv): Promise<ScreenshotResult> {
  if (!env.apiKey) throw new AnalyzeError('NO_KEY', '服务端还没有配置识图密钥，先用手动补价体验吧。', 503);
  const segments = (input.segments || []).filter((s) => typeof s === 'string' && s.startsWith('data:image/'));
  if (!segments.length) throw new AnalyzeError('NO_IMAGE', '没有收到图片。', 400);
  if (segments.length > 6) throw new AnalyzeError('TOO_MANY', '单张截图切片过多。', 400);

  const res = await fetch((env.baseUrl || DEFAULT_BASE_URL).replace(/\/$/, '') + '/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.apiKey}` },
    body: JSON.stringify({
      model: env.model || DEFAULT_MODEL,
      enable_thinking: false,
      temperature: 0.1,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'user',
          content: [
            ...segments.map((url) => ({ type: 'image_url', image_url: { url } })),
            { type: 'text', text: PROMPT },
          ],
        },
      ],
    }),
  });

  const raw = await res.text();
  if (!res.ok) {
    const status = res.status === 429 ? 429 : 502;
    throw new AnalyzeError(
      res.status === 429 ? 'RATE_LIMIT' : 'UPSTREAM',
      res.status === 429 ? '识图服务有点忙，稍等几秒再试。' : `识图服务返回错误（${res.status}）。`,
      status,
    );
  }
  let content = '';
  try {
    content = JSON.parse(raw).choices[0].message.content;
  } catch {
    throw new AnalyzeError('BAD_UPSTREAM', '识图服务返回格式异常。', 502);
  }
  return normalizeResult(extractJson(content));
}

/* ------------------------------------------------------------------ */
/* 简单限流：每个 IP 每 10 分钟 40 张图（函数实例重启会清零，只做尽力而为）   */
/* ------------------------------------------------------------------ */

const hits = new Map<string, number[]>();
export function allowRequest(ip: string, now = Date.now()): boolean {
  const windowMs = 10 * 60 * 1000;
  const list = (hits.get(ip) || []).filter((t) => now - t < windowMs);
  if (list.length >= 40) {
    hits.set(ip, list);
    return false;
  }
  list.push(now);
  hits.set(ip, list);
  return true;
}
