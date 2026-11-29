import { describe, expect, it } from 'vitest';
import { cleanOcrText, firstMoney, parseOcrResult } from './parseOcr';

describe('OCR 清洗', () => {
  it('去掉汉字之间的空格', () => {
    expect(cleanOcrText('美 团\n精 品 烤 鸭')).toEqual(['美团', '精品烤鸭']);
  });

  it('归一括号和货币符号', () => {
    const line = cleanOcrText('〈 半 只 ) ￥35')[0];
    expect(line).toContain('(半只)');
    expect(line).toContain('¥35');
  });

  it('从多种写法里抽金额', () => {
    expect(firstMoney('到 手 价 半 186.04')).toBe(186.04);
    expect(firstMoney('原价 236')).toBe(236);
    expect(firstMoney('宫保鸡丁 35元')).toBe(35);
    expect(firstMoney('无价格')).toBeNull();
  });
});

describe('套餐页解析', () => {
  const ocr = `美 团
董*烤鸭 双人餐
到 手 价 半 186.04
原价 半 236
套餐 内 容
精 品 酥 不 腻 烤 鸭 ( 半 只 ) x1
小 料 2份
鸭 饼 1份
宫 保 鸡 丁 1份
纸 巾 1盒
包间不可用`;

  it('识别出平台、到手价、原价和菜品', () => {
    const r = parseOcrResult(ocr, 'meituan.png');
    expect(r.kind).toBe('deal');
    expect(r.platform).toBe('meituan');
    expect(r.deal).not.toBeNull();
    expect(r.deal!.payPrice).toBe(186.04);
    expect(r.deal!.originalPrice).toBe(236);
    expect(r.deal!.setName).toContain('双人餐');
    const names = r.deal!.groups[0].options.map((o) => o.name);
    expect(names).toContain('精品酥不腻烤鸭(半只)');
    expect(names).toContain('宫保鸡丁');
    expect(r.deal!.rules.join('')).toContain('包间不可用');
  });

  it('解析数量', () => {
    const r = parseOcrResult(ocr);
    const xiaoliao = r.deal!.groups[0].options.find((o) => o.name === '小料');
    expect(xiaoliao?.qty).toBe(2);
  });
});

describe('菜单页解析', () => {
  const ocr = `商家点餐小程序
宫保鸡丁 35
酸梅汤 15元
鸭 饼 ¥12
老北京酸奶 9
已售 999`;

  it('识别为菜单并解析菜价', () => {
    const r = parseOcrResult(ocr, 'menu.png');
    expect(r.kind).toBe('menu');
    expect(r.menu.length).toBeGreaterThanOrEqual(4);
    const byName = new Map(r.menu.map((m) => [m.name, m.price]));
    expect(byName.get('宫保鸡丁')).toBe(35);
    expect(byName.get('酸梅汤')).toBe(15);
    expect(byName.get('鸭饼')).toBe(12);
    expect(byName.has('已售999')).toBe(false);
  });
});

describe('参考价规则提取', () => {
  it('从菜单截图里提取菜名->价格，供套餐补价兜底', () => {
    const ocr = `商家点餐小程序
宫保鸡丁 35
酸梅汤 15元
鸭 饼 ¥12
合计 62`;
    const r = parseOcrResult(ocr);
    const est = new Map(r.estimates.map((e) => [e.name, e.price]));
    expect(est.get('宫保鸡丁')).toBe(35);
    expect(est.get('鸭饼')).toBe(12);
    expect(est.has('合计')).toBe(false);
  });

  it('排除到手价/原价等引导行', () => {
    const r = parseOcrResult('到手价 186.04\n原价 236\n宫保鸡丁 35');
    const names = r.estimates.map((e) => e.name);
    expect(names).not.toContain('到手价');
    expect(names).not.toContain('原价');
  });
});

describe('无法识别时安全降级', () => {
  it('空文本不崩溃', () => {
    const r = parseOcrResult('');
    expect(r.kind).toBe('store');
    expect(r.deal).toBeNull();
    expect(r.menu).toEqual([]);
  });
});
