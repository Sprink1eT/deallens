import { describe, expect, it } from 'vitest';
import { REAL_CASE } from '../data/realCase';
import { DEMO_STORE } from '../data/demoStore';
import {
  applyPriceToAll,
  auditDeal,
  compareAcrossPlatforms,
  directOrderCost,
  matchMenuDish,
  priceQuestions,
  rankSetsOnPlatform,
  storeClaims,
} from './compare';
import type { UserTweaks } from '../types';

const none: UserTweaks = { picks: {}, prices: {} };
const deal = (id: string) => REAL_CASE.deals.find((d) => d.id === id)!;

describe('菜名匹配', () => {
  it.each([
    ['精品酥不腻烤鸭（半只）', '半只酥不腻烤鸭'],
    ['精品酥不腻烤鸭', '精品酥不腻烤鸭'],
    ['干炸小丸子', '老北京干炸小丸子'],
    ['自制老北京酸奶', '老北京酸奶'],
    ['鸭架椒盐', '椒盐鸭架'],
    ['乾隆白菜', '乾隆福寿白菜'],
    ['酸辣土豆丝', '董*酸辣土豆丝'],
    ['蜜汁脆皮大明虾（5只）', '蜜汁脆皮大明虾'],
    ['手工鸭饼', '鸭饼'],
    ['古法小吊梨汤', '小吊梨汤'],
    ['酱焖小黄鱼', '渤海湾酱焖小黄鱼'],
  ])('%s → %s', (name, expected) => {
    expect(matchMenuDish(name, REAL_CASE.menu)?.name).toBe(expected);
  });

  it.each(['京味小食双拼', '鲜时焗海鲈鱼', '湘味炒杂菌', '葱油蒸东海半野生黄鱼', '野山樱桃汁'])(
    '%s 小程序里没有',
    (name) => {
      expect(matchMenuDish(name, REAL_CASE.menu)).toBeNull();
    },
  );
});

describe('单个套餐', () => {
  it('双人餐默认按最贵的选法算，真实价值 237', () => {
    const a = auditDeal(deal('mt-duo'), REAL_CASE.menu, none, storeClaims(REAL_CASE));
    // 半只119 + 小料2×5 + 鸭饼12 + 39 + 39 + 酸奶2×9
    expect(a.realValue).toBe(237);
    expect(a.unknownCount).toBe(0);
    expect(a.claimedDiscount).toBe(7.9);
    expect(a.realDiscount).toBe(7.8);
  });

  it('选便宜的菜，同一个套餐就没那么划算', () => {
    const picks = { 'mt-duo#1': ['宫保鸡丁'], 'mt-duo#2': ['酸辣土豆丝'] };
    const a = auditDeal(deal('mt-duo'), REAL_CASE.menu, { picks, prices: {} });
    expect(a.realValue).toBe(213);
    expect(a.realDiscount).toBe(8.7);
  });

  it('6 人餐里的纸巾湿巾算作凑数项', () => {
    const a = auditDeal(deal('dp-six'), REAL_CASE.menu, none, storeClaims(REAL_CASE));
    expect(a.paddingValue).toBe(20);
    expect(a.realValue).toBe(656); // 凉菜默认选小程序标价 29 的乾隆白菜
    expect(a.claimedOnlyCount).toBe(2); // 鲈鱼、樱桃汁只能信团购页标价
  });

  it('虚构示例：标 3.8 折，实际 7.3 折', () => {
    const a = auditDeal(DEMO_STORE.deals[0], DEMO_STORE.menu);
    expect(a.claimedDiscount).toBe(3.8);
    expect(a.realValue).toBe(136);
    expect(a.realDiscount).toBe(7.3);
    expect(a.paddingValue).toBe(46);
    expect(a.verdict).toBe('watery');
  });
});

describe('横向：同一双人餐，四个平台', () => {
  it('美团/点评最便宜，抖音最贵，差 12.96', () => {
    const c = compareAcrossPlatforms(REAL_CASE, 'duo', none)!;
    const deals = c.rows.filter((r) => r.kind === 'deal');
    expect(deals[0].pay).toBe(186.04);
    expect(deals[deals.length - 1].platform).toBe('douyin');
    expect(c.spread).toBeGreaterThanOrEqual(12.96);
  });

  it('选菜会同步到所有平台', () => {
    const picks = { 'mt-duo#1': ['宫保鸡丁'] };
    const c = compareAcrossPlatforms(REAL_CASE, 'duo', { picks, prices: {} })!;
    const values = c.rows.filter((r) => r.audit).map((r) => r.audit!.realValue);
    expect(new Set(values).size).toBe(1);
  });

  it('单点 + 代金券也参与比较', () => {
    const c = compareAcrossPlatforms(REAL_CASE, 'duo', none)!;
    expect(c.rows.some((r) => r.kind === 'direct')).toBe(true);
    expect(directOrderCost(237, REAL_CASE.vouchers).cost).toBe(233);
  });
});

describe('纵向：大众点评上的五个套餐', () => {
  it('列出全部套餐，并找出最值的一个', () => {
    const r = rankSetsOnPlatform(REAL_CASE, 'dianping', none)!;
    expect(r.audits).toHaveLength(5);
    expect(r.bestValue.unknownCount).toBe(0);
    expect(r.audits.map((a) => a.deal.servingsMin)).toEqual([2, 4, 4, 6, 8]);
  });
});

describe('补价', () => {
  it('列出小程序查不到的菜，并且同名菜只问一次', () => {
    const qs = priceQuestions(REAL_CASE, none);
    const names = qs.map((q) => q.name);
    expect(names).toContain('京味小食拼盘');
    expect(new Set(names).size).toBe(names.length);
  });

  it('补一个价，所有套餐里的同名菜一起生效', () => {
    const t = applyPriceToAll(REAL_CASE, none, '京味小食双拼', 28);
    const a = auditDeal(deal('dp-four-a'), REAL_CASE.menu, t);
    const g = a.groups.find((x) => x.group.title.startsWith('甜品'))!;
    expect(g.options.find((o) => o.option.name === '京味小食双拼')!.unitPrice).toBe(28);
  });

  it('手动录入的菜价标记为 user 来源', () => {
    const manual = REAL_CASE.menu.map((d) =>
      d.name === '宫保鸡丁' ? { ...d, price: 99, isManual: true } : d,
    );
    const a = auditDeal(deal('mt-duo'), manual, none, storeClaims(REAL_CASE));
    const opt = a.groups.flatMap((g) => g.options).find((o) => o.option.name === '宫保鸡丁')!;
    expect(opt.source).toBe('user');
    expect(opt.unitPrice).toBe(99);
  });
});
