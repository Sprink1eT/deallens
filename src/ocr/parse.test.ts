import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ctcDecode } from './ctc';
import { dbBoxes } from './dbpost';
import { cleanDishName, findPrices, findQty, parseOcrPage, parseServings } from './parse';
import type { OcrPage } from './types';

/** 夹具：用浏览器里的本地 OCR 跑真实截图得到的文字框（店名已打码成“董某”） */
function fixture(name: string): OcrPage {
  return JSON.parse(fs.readFileSync(path.join(__dirname, '__fixtures__', `${name}.json`), 'utf8'));
}

describe('文本工具', () => {
  it('价格和折扣粘在一起时能拆开', () => {
    expect(findPrices('¥186.047.9折>')[0].value).toBe(186.04);
    expect(findPrices('¥1918.1折')[0].value).toBe(191);
    expect(findPrices('¥199 ¥236 全网低价').map((p) => p.value)).toEqual([199, 236]);
    expect(findPrices('￥98 9.8折')[0].value).toBe(98);
  });

  it('菜单价格带单位、起步价，斜杠被认成 1 也能纠正', () => {
    expect(findPrices('¥119/份')[0]).toMatchObject({ value: 119, unit: '份', isFrom: false });
    expect(findPrices('¥39起/大份')[0]).toMatchObject({ value: 39, unit: '份', isFrom: true });
    expect(findPrices('¥391份')[0]).toMatchObject({ value: 39, unit: '份' });
    expect(findPrices('¥39扎')[0]).toMatchObject({ value: 39, unit: '扎' });
  });

  it('¥0 被认成 ¥Q 时按 0 处理', () => {
    expect(findPrices('¥Q')[0].value).toBe(0);
  });

  it('数量', () => {
    expect(findQty('(1 份)')).toEqual({ qty: 1, unit: '份' });
    expect(findQty('(6个)')).toEqual({ qty: 6, unit: '个' });
    expect(findQty('2位')).toEqual({ qty: 2, unit: '位' });
    expect(findQty('宫保鸡丁')).toBeNull();
  });

  it('菜名去掉圆点、箭头和标签', () => {
    expect(cleanDishName('。精品酥不腻烤鸭（半只)>推荐菜TOP.1')).toBe('精品酥不腻烤鸭(半只)');
    expect(cleanDishName('宫保鸡丁招牌菜')).toBe('宫保鸡丁');
    expect(cleanDishName('• 鲁味私房豆腐 推荐菜 TOP8')).toBe('鲁味私房豆腐');
    expect(cleanDishName('招牌菜')).toBe('');
  });

  it('人数', () => {
    expect(parseServings('【精品酥不腻烤鸭】冬季滋补必点双人餐')).toEqual([2, 2]);
    expect(parseServings('【金玉满堂宴】8-10人餐')).toEqual([8, 10]);
    expect(parseServings('经典4人餐')).toEqual([4, 4]);
    expect(parseServings('人均¥125')).toBeNull();
  });
});

describe('OCR 后处理', () => {
  it('DB 检测：概率图里的一块区域变成一个外扩后的框', () => {
    const w = 40, h = 20;
    const prob = new Float32Array(w * h);
    for (let y = 5; y < 15; y++) for (let x = 5; x < 35; x++) prob[y * w + x] = 0.9;
    const boxes = dbBoxes(prob, w, h);
    expect(boxes).toHaveLength(1);
    expect(boxes[0].x0).toBeLessThan(5);
    expect(boxes[0].x1).toBeGreaterThan(35);
    expect(boxes[0].score).toBeGreaterThan(0.5);
  });

  it('CTC 解码：去掉 blank、合并重复', () => {
    const chars = ['¥', '1', '9'];
    const C = 5; // blank + 3 个字 + 空格
    const seq = [1, 1, 0, 2, 0, 3, 3, 0, 3]; // ¥ ¥ - 1 - 9 9 - 9
    const data = new Float32Array(seq.length * C);
    seq.forEach((c, t) => (data[t * C + c] = 0.9));
    expect(ctcDecode(data, 0, seq.length, C, chars).text).toBe('¥199');
  });
});

describe('真实截图：团购详情页', () => {
  it('美团双人餐', () => {
    const r = parseOcrPage(fixture('deal-2p-meituan'));
    expect(r.kind).toBe('deal');
    expect(r.platform).toBe('meituan');
    expect(r.warnings).toEqual([]);
    const d = r.deal!;
    expect(d.setName).toBe('【精品酥不腻烤鸭】冬季滋补必点双人餐');
    expect([d.payPrice, d.originalPrice, d.servingsMin, d.servingsMax]).toEqual([186.04, 236, 2, 2]);
    expect(d.cuts.map((c) => c.amount)).toEqual([37, 12]);
    expect(d.groups.map((g) => `${g.title}:${g.options.length}选${g.pick}`)).toEqual([
      '烤鸭:3选3',
      '荤菜:3选1',
      '素菜:3选1',
      '甜品&主食:2选1',
      '其他:2选2',
    ]);
    expect(d.groups[0].options[0]).toMatchObject({ name: '精品酥不腻烤鸭(半只)', qty: 1, claimedPrice: null });
    expect(d.groups[0].options[1]).toMatchObject({ name: '小料', qty: 2 });
    expect(d.rules).toContain('包间不可用');
  });

  it('大众点评双人餐（和美团页面一样，靠店铺卡片区分）', () => {
    const r = parseOcrPage(fixture('deal-2p-dianping'));
    expect(r.platform).toBe('dianping');
    expect([r.deal!.payPrice, r.deal!.originalPrice]).toEqual([186.04, 236]);
    expect(r.deal!.groups).toHaveLength(5);
  });

  it('抖音双人餐：没有“零售价”标签，划线价当原价', () => {
    const r = parseOcrPage(fixture('deal-2p-douyin'));
    expect(r.platform).toBe('douyin');
    expect([r.deal!.payPrice, r.deal!.originalPrice]).toEqual([199, 236]);
    expect(r.deal!.groups.map((g) => g.pick)).toEqual([3, 1, 1, 1, 2]);
  });

  it('抖省省双人餐：没有“团购详情”标题、“券减8·共省45元”', () => {
    const r = parseOcrPage(fixture('deal-2p-doushengsheng'));
    expect(r.platform).toBe('doushengsheng');
    expect(r.warnings).toEqual([]);
    expect([r.deal!.payPrice, r.deal!.originalPrice]).toEqual([191, 236]);
    expect(r.deal!.cuts).toEqual([
      { label: '券减', amount: 8 },
      { label: '平台补贴', amount: 37 },
    ]);
    expect(r.deal!.groups[0].options.map((o) => o.name)).toEqual(['精品酥不腻烤鸭(半只)', '小料', '鸭饼']);
  });

  it('点评 6 人餐：逐项标价、纸巾湿巾也照实列出', () => {
    const d = parseOcrPage(fixture('deal-6p-dianping')).deal!;
    expect(d.setName).toBe('阖家团圆宴·6人餐');
    expect([d.payPrice, d.originalPrice, d.servingsMin]).toEqual([570, 672, 6]);
    expect(d.cuts.reduce((s, c) => s + c.amount, 0)).toBe(102);
    const all = d.groups.flatMap((g) => g.options);
    expect(all.find((o) => o.name === '精品酥不腻烤鸭')).toMatchObject({ qty: 1, unit: '只', claimedPrice: 199 });
    expect(all.find((o) => o.name === '湿巾')).toMatchObject({ qty: 6, claimedPrice: 18 });
    expect(all.find((o) => o.name === '纸巾')).toMatchObject({ claimedPrice: 2 });
    expect(d.groups.find((g) => g.title === '凉菜')!.pick).toBe(1);
  });

  it('点评 8-10 人餐、两个 4 人餐', () => {
    const d8 = parseOcrPage(fixture('deal-8p-dianping')).deal!;
    expect([d8.payPrice, d8.originalPrice, d8.servingsMin, d8.servingsMax]).toEqual([1270, 1340, 8, 10]);
    const c4 = parseOcrPage(fixture('deal-4p-classic-dianping')).deal!;
    expect(c4.setName).toBe('【欢聚一堂】经典4人餐');
    expect([c4.payPrice, c4.originalPrice]).toEqual([439, 516]);
    const p4 = parseOcrPage(fixture('deal-4p-party-dianping')).deal!;
    expect([p4.payPrice, p4.originalPrice]).toEqual([384, 473]);
    expect(p4.groups.map((g) => g.title)).toContain('鸭架加工');
  });
});

describe('真实截图：小程序菜单和店铺页', () => {
  const menu = ['menu-1', 'menu-2', 'menu-3'].flatMap((n) => {
    const r = parseOcrPage(fixture(n));
    expect(r.kind).toBe('menu');
    expect(r.platform).toBe('miniapp');
    return r.menu;
  });
  const price = (name: string) => menu.find((m) => m.name === name);

  it('认出三张长截图里的大部分菜', () => {
    expect(menu.length).toBeGreaterThanOrEqual(70);
  });

  it('关键菜价和小程序一致', () => {
    expect(price('半只酥不腻烤鸭')?.price).toBe(119);
    expect(price('鸭饼')?.price).toBe(12);
    expect(price('宫保鸡丁')?.price).toBe(35);
    expect(price('传统锅包肉')).toMatchObject({ price: 39, isFrom: true });
    expect(price('白灼宁夏菜心')?.price).toBe(39);
    expect(price('老北京酸奶')?.price).toBe(9);
    expect(price('经典鲁味全家福')?.price).toBe(269);
  });

  it('店铺首页不当成团购页', () => {
    const r = parseOcrPage(fixture('store-dianping'));
    expect(r.kind).toBe('store');
    expect(r.deal).toBeNull();
  });
});

describe('喜茶（饮品，N 选 M 套餐 + 卡片式菜单）', () => {
  it('“10选2”的套餐标题较长也能认出，按 2 件算', () => {
    for (const name of ['heytea-deal-meituan', 'heytea-deal-douyin']) {
      const r = parseOcrPage(fixture(name));
      expect(r.kind).toBe('deal');
      expect(r.deal!.groups).toHaveLength(1);
      expect(r.deal!.groups[0]).toMatchObject({ title: '下午茶随心搭', pick: 2 });
      expect(r.deal!.groups[0].options).toHaveLength(10);
    }
    expect(parseOcrPage(fixture('heytea-deal-meituan')).deal!.payPrice).toBe(28.8);
    // 标题折成两行（“……下午茶随 / 心搭”）要接上
    expect(parseOcrPage(fixture('heytea-deal-meituan')).deal!.setName).toBe('预售·【任选两件】周三小奖励·下午茶随心搭');
    expect(parseOcrPage(fixture('heytea-deal-douyin')).deal!.setName).toBe('预售·【任选两件】周三小奖励·下午茶随心搭');
    expect(parseOcrPage(fixture('deal-8p-dianping')).deal!.setName).toBe('【金玉满堂宴】8-10人餐·家宴商务宴必点');
    expect(parseOcrPage(fixture('heytea-deal-douyin')).deal!.payPrice).toBe(33.8);
  });

  it('卡片式菜单：菜名在卡片顶部、价格在底部，中间隔着标签和介绍', () => {
    const r = parseOcrPage(fixture('heytea-menu'));
    expect(r.kind).toBe('menu');
    const m = Object.fromEntries(r.menu.map((d) => [d.name, d.price]));
    expect(m['金凤茶酥(盒装)']).toBe(18.8);
    expect(m['茉莉绿妍蝴蝶酥(盒装)']).toBe(20.8);
    expect(m['芋泥波波牛乳茶2018']).toBe(25);
    expect(m['去火*纤体瓶(首创)']).toBe(19);
    expect(r.menu).toHaveLength(11);
  });
});
