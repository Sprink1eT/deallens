import { describe, expect, it } from 'vitest';
import { auditDeal, rankSetsOnPlatform, storeClaims } from '../engine/compare';
import { REAL_CASE, REAL_CASE_CONFIRMED_PRICES, realCaseInitialTweaks } from './realCase';

describe('真实案例的套餐专供菜确认价', () => {
  const tweaks = realCaseInitialTweaks();
  const claims = storeClaims(REAL_CASE);

  it('补上确认价后，所有套餐都没有待补价', () => {
    for (const d of REAL_CASE.deals) {
      expect(auditDeal(d, REAL_CASE.menu, tweaks, claims).unknownCount, d.id).toBe(0);
    }
  });

  it('确认价套到每个套餐里的同名菜，来源是手动确认', () => {
    for (const d of REAL_CASE.deals) {
      const a = auditDeal(d, REAL_CASE.menu, tweaks, claims);
      for (const o of a.groups.flatMap((g) => g.options)) {
        const p = REAL_CASE_CONFIRMED_PRICES[o.option.name];
        if (p === undefined) continue;
        expect(o.unitPrice).toBe(p);
        expect(o.source).toBe('user');
      }
    }
  });

  it('点评五个套餐都能给出真实折扣', () => {
    const r = rankSetsOnPlatform(REAL_CASE, 'dianping', tweaks)!;
    expect(r.audits.every((a) => a.verdict !== 'pending')).toBe(true);
  });
});
