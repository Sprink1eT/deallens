import { describe, expect, it } from 'vitest';
import type { Deal, MenuDish } from '../types';
import { auditDeal } from '../engine/compare';
import { buildShareText, pickRestriction } from './shareText';

const ORIGIN = 'https://deallens-kt06v9ntlua.qoder.zone';

const menu: MenuDish[] = [
  { name: '金凤茶酥', price: 18.8 },
  { name: '茉莉绿妍蝴蝶酥', price: 21 },
];

function heytea(over: Partial<Deal> = {}): Deal {
  return {
    id: 'meituan-heytea',
    platform: 'meituan',
    setKey: 'heytea-pm',
    setName: '下午茶随心搭（任选 2 件）',
    servingsMin: 1,
    servingsMax: 1,
    payPrice: 28.8,
    originalPrice: 39.8,
    cuts: [],
    groups: [
      {
        title: '任选 2 件',
        pick: 2,
        options: [
          { name: '金凤茶酥', qty: 1 },
          { name: '茉莉绿妍蝴蝶酥', qty: 1 },
        ],
      },
    ],
    rules: [],
    ...over,
  };
}

function share(
  deal: Deal,
  opts: { platforms?: { name: string; pay: number }[]; menu?: MenuDish[] } = {},
): string {
  return buildShareText({
    storeName: '喜茶',
    setName: deal.setName,
    audit: auditDeal(deal, opts.menu ?? menu),
    platforms: opts.platforms ?? [{ name: '美团', pay: deal.payPrice }],
    origin: ORIGIN,
  });
}

describe('buildShareText', () => {
  it('两个平台：写出最省的平台和差价', () => {
    const text = share(heytea(), {
      platforms: [
        { name: '美团', pay: 28.8 },
        { name: '抖音', pay: 33.8 },
      ],
    });
    expect(text).toBe(
      [
        '【团购照妖镜】喜茶 下午茶随心搭（任选 2 件）',
        '美团 ¥28.8 最省，抖音贵 ¥5',
        '按小程序单点要 ¥39.8，真实 7.2 折',
        `—— 自己照一下：${ORIGIN}/#/app`,
      ].join('\n'),
    );
  });

  it('只有一个平台：省掉平台那一行', () => {
    const text = share(heytea());
    const lines = text.split('\n');
    expect(lines).toHaveLength(3);
    expect(text).not.toContain('最省');
    expect(lines[1]).toBe('按小程序单点要 ¥39.8，真实 7.2 折');
  });

  it('有待补价的菜：第三行改成提示补价，不再报折扣', () => {
    const deal = heytea({
      groups: [
        {
          title: '任选 2 件',
          pick: 2,
          options: [
            { name: '金凤茶酥', qty: 1 },
            { name: '隐藏特调', qty: 1 },
          ],
        },
      ],
    });
    const text = share(deal);
    expect(text).toContain('还有 1 道菜没价格，补上才能下结论');
    expect(text).not.toContain('真实');
    expect(text).not.toContain('折');
  });

  it('有使用限制：带 ⚠ 写出第一条硬限制', () => {
    const text = share(heytea({ rules: ['周末节假日不可用', '到店另收锅底费 ¥10'] }));
    expect(text).toContain('⚠ 周末节假日不可用');
    expect(text).not.toContain('锅底费');
  });

  it('两个平台 + 使用限制也不超过 5 行', () => {
    const text = share(heytea({ rules: ['今日不可用，最早后天可用'] }), {
      platforms: [
        { name: '美团', pay: 28.8 },
        { name: '抖音', pay: 33.8 },
      ],
    });
    const lines = text.split('\n');
    expect(lines).toHaveLength(5);
    expect(lines[3]).toBe('⚠ 今日不可用，最早后天可用');
  });

  it('各平台同价时直说同价', () => {
    const text = share(heytea(), {
      platforms: [
        { name: '美团', pay: 28.8 },
        { name: '抖音', pay: 28.8 },
      ],
    });
    expect(text).toContain('美团 / 抖音 同价 ¥28.8');
  });

  it('pickRestriction 不把“随时退”“免预约”当成限制', () => {
    expect(pickRestriction(['随时退', '免预约', '周一至周日可用'])).toBeNull();
  });
});
