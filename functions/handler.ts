// Qoder Sites 服务端函数（Deno / Supabase Edge Runtime）。
// 平台把函数挂在 /functions/v1/app 下面，这里先去掉前缀再路由。
import { AnalyzeError, allowRequest, analyzeScreenshot, DEFAULT_MODEL } from './analyze.ts';

const JSON_HEADERS = { 'Content-Type': 'application/json; charset=utf-8' };

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), { status, headers: JSON_HEADERS });
}

function readEnv(name: string): string | undefined {
  const deno = (globalThis as { Deno?: { env?: { get(n: string): string | undefined } } }).Deno;
  if (deno?.env) return deno.env.get(name);
  const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
  return proc?.env?.[name];
}

function routePath(request: Request): string {
  const pathname = new URL(request.url).pathname;
  return pathname.replace(/^\/(?:functions\/v1\/)?app(?:-d[0-9a-f]{32})?(?=\/|$)/, '') || '/';
}

async function analyze(request: Request): Promise<Response> {
  if (request.method !== 'POST') return json({ ok: false, message: '请用 POST' }, 405);
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'anon';
  if (!allowRequest(ip)) return json({ ok: false, code: 'RATE_LIMIT', message: '识别次数有点多，休息几分钟再来。' }, 429);

  let body: { segments?: string[]; fileName?: string } = {};
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, code: 'BAD_JSON', message: '请求格式不对。' }, 400);
  }

  try {
    const result = await analyzeScreenshot(
      { segments: body.segments || [], fileName: body.fileName },
      { apiKey: readEnv('DASHSCOPE_API_KEY'), model: readEnv('DASHSCOPE_MODEL') || DEFAULT_MODEL, baseUrl: readEnv('DASHSCOPE_BASE_URL') },
    );
    return json({ ok: true, result });
  } catch (err) {
    if (err instanceof AnalyzeError) return json({ ok: false, code: err.code, message: err.message }, err.status);
    return json({ ok: false, code: 'INTERNAL', message: '识别失败，请重试。' }, 500);
  }
}

export async function handler(request: Request): Promise<Response> {
  switch (routePath(request)) {
    case '/api/health':
      return json({ ok: true, hasKey: !!readEnv('DASHSCOPE_API_KEY'), model: readEnv('DASHSCOPE_MODEL') || DEFAULT_MODEL });
    case '/api/analyze':
      return analyze(request);
    default:
      return json({ ok: false, message: 'Not found' }, 404);
  }
}
