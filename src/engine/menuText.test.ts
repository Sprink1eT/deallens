import { describe, expect, it } from 'vitest';
import type { Store } from '../types';
import { auditDeal } from './compare';
import { parseMenuText } from './menuText';

describe('parseMenuText', () => {
  it('四种菜名/价格写法都能解析', () => {
    const { dishes, errors } = parseMenuText(
      [
        '精品酥不腻烤鸭(半只) 119',
        '鸭饼，12',
        '宫保鸡丁：¥35',
        '酸梅汤 15元',
      ].join('\n'),
    );
    expect(errors).toEqual([]);
    expect(dishes).toEqual([
      { name: '精品酥不腻烤鸭(半只)', price: 119 },
      { name: '鸭饼', price: 12 },
      { name: '宫保鸡丁', price: 35 },
      { name: '酸梅汤', price: 15 },
    ]);
  });

  it('空行和纯空白行不算错误，错误行号按原文计算', () => {
    const { dishes, errors } = parseMenuText('宫保鸡丁 35\n\n没有价钱的菜\n   \n酸梅汤 15元');
    expect(dishes.map((d) => d.name)).toEqual(['宫保鸡丁', '酸梅汤']);
    expect(errors).toEqual([{ line: 3, text: '没有价钱的菜' }]);
  });

  it('重复菜名取最后一个', () => {
    const { dishes, errors } = parseMenuText('宫保鸡丁 35\n宫保鸡丁 38');
    expect(errors).toEqual([]);
    expect(dishes).toEqual([{ name: '宫保鸡丁', price: 38 }]);
  });

  it('价格支持小数和 Windows 换行', () => {
    const { dishes } = parseMenuText('酸梅汤 15.5元\r\n米饭\t2\r\n');
    expect(dishes).toEqual([
      { name: '酸梅汤', price: 15.5 },
      { name: '米饭', price: 2 },
    ]);
  });

  it('菜名和价格之间既没有分隔符也没有货币/元时，按无法解析处理', () => {
    const { dishes, errors } = parseMenuText('可乐330');
    expect(dishes).toEqual([]);
    expect(errors).toEqual([{ line: 1, text: '可乐330' }]);
  });

  it('只有价格没有菜名也算错误', () => {
    const { errors } = parseMenuText('35');
    expect(errors).toEqual([{ line: 1, text: '35' }]);
  });
});

describe('手动录入的菜价参与计算，来源标记为 manual', () => {
  it('套餐里查不到的菜，用手动菜价补上后能出真实折扣', () => {
    const store: Store = {
      id: 'manual-test',
      name: '测试店',
      menu: [{ name: '宫保鸡丁', price: 35, manual: true }],
      deals: [
        {
          id: 'd1',
          platform: 'meituan',
          setKey: 'set-1',
          setName: '双人餐',
          servingsMin: 2,
          servingsMax: 2,
          payPrice: 50,
          originalPrice: 100,
          cuts: [],
          rules: [],
          groups: [
            {
              title: '热菜',
              pick: 1,
              options: [{ name: '宫保鸡丁', qty: 1 }],
            },
          ],
        },
      ],
      vouchers: [],
    };

    const audit = auditDeal(store.deals[0], store.menu);
    const option = audit.groups[0].options[0];
    expect(option.source).toBe('manual');
    expect(option.unitPrice).toBe(35);
    expect(audit.unknownCount).toBe(0);
    expect(audit.realValue).toBe(35);
    expect(audit.realDiscount).toBe(14.3); // 50 / 35，比单点还贵
  });
});
