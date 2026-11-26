import type { Store } from '../types';

/** 首屏用的虚构示例店，专门把“常见注水手法”集中演示一遍。 */
export const DEMO_STORE: Store = {
  id: 'demo-sichuan',
  name: '老灶台 · 川味小馆',
  area: '虚构示例',
  isFictional: true,
  note: '虚构店铺，用来演示常见的团购注水手法。',
  vouchers: [],
  menu: [
    { name: '招牌水煮鱼', price: 58, unit: '小份' },
    { name: '回锅肉', price: 32, unit: '份' },
    { name: '手撕包菜', price: 18, unit: '份' },
    { name: '米饭', price: 3, unit: '碗' },
    { name: '酸梅汤', price: 22, unit: '扎' },
  ],
  deals: [
    {
      id: 'demo-dy',
      platform: 'douyin',
      setKey: 'demo-duo',
      setName: '人气川味双人餐',
      servingsMin: 2,
      servingsMax: 2,
      payPrice: 99,
      originalPrice: 258,
      cuts: [{ label: '限时直降', amount: 159 }],
      groups: [
        {
          title: '热菜',
          pick: 3,
          options: [
            { name: '招牌水煮鱼', qty: 1, claimedPrice: 88 },
            { name: '回锅肉', qty: 1, claimedPrice: 48 },
            { name: '手撕包菜', qty: 1, claimedPrice: 28 },
          ],
        },
        {
          title: '主食饮品',
          pick: 2,
          options: [
            { name: '米饭', qty: 2, unit: '碗', claimedPrice: 10 },
            { name: '酸梅汤', qty: 1, unit: '扎', claimedPrice: 38 },
          ],
        },
        {
          title: '其他',
          pick: 3,
          options: [
            { name: '餐具茶位', qty: 2, unit: '位', claimedPrice: 16 },
            { name: '自助小菜', qty: 1, claimedPrice: 18 },
            { name: '纸巾', qty: 1, unit: '包', claimedPrice: 12 },
          ],
        },
      ],
      rules: ['周末节假日不可用', '到店另收锅底费 ¥10'],
    },
  ],
};
