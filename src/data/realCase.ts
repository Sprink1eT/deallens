import type { DealGroup, Store, UserTweaks } from '../types';
import { applyPriceToAll } from '../engine/compare';

/**
 * 真实案例：长春某烤鸭店（店名部分打码）。
 * 数据来源：2026-11-26 实拍的美团 / 大众点评 / 抖音 / 抖省省团购页，以及商家点餐小程序菜单。
 * 价格会随平台活动变化，这里是当天的快照。
 */

const duoGroups = (variant: 'meituan' | 'douyin'): DealGroup[] => [
  {
    title: '烤鸭',
    pick: 3,
    options: [
      { name: '精品酥不腻烤鸭（半只）', qty: 1, unit: '份' },
      { name: '小料', qty: 2, unit: '份' },
      { name: '鸭饼', qty: 1, unit: '份' },
    ],
  },
  {
    title: '荤菜',
    pick: 1,
    options: [
      { name: variant === 'meituan' ? '老北京干炸小丸子' : '干炸小丸子', qty: 1 },
      { name: '宫保鸡丁', qty: 1 },
      { name: '传统锅包肉', qty: 1 },
    ],
  },
  {
    title: '素菜',
    pick: 1,
    options: [
      { name: '砂锅有机菜花', qty: 1 },
      { name: '鲁味私房豆腐', qty: 1 },
      { name: '酸辣土豆丝', qty: 1 },
    ],
  },
  {
    title: variant === 'meituan' ? '甜品&主食' : '甜食&主食',
    pick: 1,
    options: [
      { name: '京味小食双拼', qty: 1 },
      { name: '自制老北京酸奶', qty: 2, unit: '位' },
    ],
  },
  {
    title: '其他',
    pick: 2,
    options: [
      { name: '纸巾', qty: 1, unit: '盒' },
      { name: '湿巾', qty: 2, unit: '个' },
    ],
  },
];

const dianpingRules = ['周一至周日可用', '包间不可用', '每桌限用 1 张券', '随时退'];

export const REAL_CASE: Store = {
  id: 'real-duck',
  name: '董*烤鸭',
  area: '长春 · 南湖公园附近',
  note: '2026 年 11 月 26 日实拍，店名已部分打码，价格以当天页面为准。',
  vouchers: [
    { label: '100 元代金券', pay: 98, face: 100 },
  ],
  menu: [
    { name: '鱼子酱酥不腻烤鸭', price: 269, unit: '只' },
    { name: '精品酥不腻烤鸭', price: 199, unit: '只' },
    { name: '半只酥不腻烤鸭', price: 119, unit: '份' },
    { name: '鸭架煲汤', price: 19, unit: '份' },
    { name: '椒盐鸭架', price: 19, unit: '份' },
    { name: '小料', price: 5, unit: '份' },
    { name: '鸭饼', price: 12, unit: '份' },
    { name: '空心烧饼', price: 15, unit: '屉' },
    { name: '手把黄河滩羊排', price: 159, unit: '例' },
    { name: '酸汤原切肥牛', price: 89, unit: '例' },
    { name: '老北京糖醋小丸子', price: 45, unit: '例' },
    { name: '乾隆福寿白菜', price: 29, unit: '份' },
    { name: '海胆水饺', price: 39, unit: '份' },
    { name: '渤海湾捞汁全家福', price: 79, unit: '例' },
    { name: '渤海湾酱焖小黄鱼', price: 85, unit: '例' },
    { name: '鲍鱼红烧肉', price: 89, unit: '例' },
    { name: '芥末鲜鸭掌', price: 69, unit: '份' },
    { name: '盐水卤鸭肝', price: 79, unit: '份' },
    { name: '香辣汁脆藕片', price: 25, unit: '例' },
    { name: '滋补葫芦丝', price: 25, unit: '例' },
    { name: '老北京水爆肚', price: 69, unit: '份' },
    { name: '贝勒爷烤滩羊肉', price: 75, unit: '份' },
    { name: '话梅小排骨', price: 59, unit: '份' },
    { name: '百年红烧肉', price: 59, unit: '份' },
    { name: '蜜汁脆皮大明虾', price: 89, unit: '份' },
    { name: '招财猪手', price: 69, unit: '例' },
    { name: '传统锅包肉', price: 39, unit: '大份', isFrom: true },
    { name: '老北京干炸小丸子', price: 39, unit: '份' },
    { name: '宫保鸡丁', price: 35, unit: '份' },
    { name: '葱烧野生红蘑', price: 55, unit: '份' },
    { name: '香口鸡翅地瓜', price: 59, unit: '份' },
    { name: '鲁味私房豆腐', price: 39, unit: '份' },
    { name: '经典鲁味全家福', price: 269, unit: '大份' },
    { name: '湘味小炒黄牛肉', price: 59, unit: '例' },
    { name: '山东酥肉老黄瓜汤', price: 59, unit: '例' },
    { name: '董*酸辣土豆丝', price: 19, unit: '份' },
    { name: '白灼宁夏菜心', price: 39, unit: '份' },
    { name: '砂锅有机菜花', price: 39, unit: '份' },
    { name: '蒜蓉粉丝娃娃菜', price: 35, unit: '份' },
    { name: '米饭', price: 3, unit: '份' },
    { name: '老北京糖油饼', price: 25, unit: '份' },
    { name: '宫廷龙须饼', price: 29, unit: '例' },
    { name: '老北京炸酱面', price: 25, unit: '份' },
    { name: '老北京酸奶', price: 9, unit: '份' },
    { name: '宫廷杏仁酪', price: 15, unit: '位' },
    { name: '小吊梨汤', price: 49, unit: '扎', isFrom: true },
    { name: '诱人百香果', price: 39, unit: '扎' },
  ],
  deals: [
    /* ---------------- 同一个双人餐，四个平台 ---------------- */
    {
      id: 'mt-duo',
      platform: 'meituan',
      setKey: 'duo',
      setName: '精品酥不腻烤鸭 · 必点双人餐',
      servingsMin: 2,
      servingsMax: 2,
      payPrice: 186.04,
      originalPrice: 236,
      cuts: [
        { label: '团购优惠', amount: 37 },
        { label: '平台补贴', amount: 12.96 },
      ],
      groups: duoGroups('meituan'),
      rules: dianpingRules,
    },
    {
      id: 'dp-duo',
      platform: 'dianping',
      setKey: 'duo',
      setName: '精品酥不腻烤鸭 · 必点双人餐',
      servingsMin: 2,
      servingsMax: 2,
      payPrice: 186.04,
      originalPrice: 236,
      cuts: [
        { label: '团购优惠', amount: 37 },
        { label: '平台补贴', amount: 12.96 },
      ],
      groups: duoGroups('meituan'),
      rules: dianpingRules,
    },
    {
      id: 'dss-duo',
      platform: 'doushengsheng',
      setKey: 'duo',
      setName: '精品酥不腻烤鸭 · 必点双人餐',
      servingsMin: 2,
      servingsMax: 2,
      payPrice: 191,
      originalPrice: 236,
      cuts: [
        { label: '平台补贴', amount: 37 },
        { label: '券减', amount: 8 },
      ],
      groups: duoGroups('douyin'),
      rules: ['购买后 30 天有效', '每桌限用 1 张券'],
    },
    {
      id: 'dy-duo',
      platform: 'douyin',
      setKey: 'duo',
      setName: '精品酥不腻烤鸭 · 必点双人餐',
      servingsMin: 2,
      servingsMax: 2,
      payPrice: 199,
      originalPrice: 236,
      cuts: [{ label: '直降（页面标“全网低价”）', amount: 37 }],
      groups: duoGroups('douyin'),
      rules: ['部分节日不可用（七夕、中秋）', '免预约', '购买后 30 天有效'],
    },

    /* ---------------- 大众点评上的其他套餐 ---------------- */
    {
      id: 'dp-four-a',
      platform: 'dianping',
      setKey: 'four-a',
      setName: '整只酥不腻烤鸭 · 聚餐必点 4 人餐',
      servingsMin: 4,
      servingsMax: 4,
      payPrice: 384,
      originalPrice: 473,
      cuts: [
        { label: '团购优惠', amount: 84 },
        { label: '限时立减', amount: 5 },
      ],
      groups: [
        {
          title: '烤鸭',
          pick: 3,
          options: [
            { name: '精品酥不腻烤鸭', qty: 1, unit: '只' },
            { name: '小料', qty: 4, unit: '份' },
            { name: '鸭饼', qty: 2, unit: '份' },
          ],
        },
        { title: '鸭架加工', pick: 1, options: [{ name: '鸭架煲汤', qty: 1 }, { name: '鸭架椒盐', qty: 1 }] },
        {
          title: '鱼羊鲜',
          pick: 1,
          options: [
            { name: '鲜时焗海鲈鱼', qty: 1 },
            { name: '蜜汁脆皮大明虾（5只）', qty: 1 },
            { name: '贝勒爷烤滩羊肉', qty: 1 },
          ],
        },
        {
          title: '素菜',
          pick: 1,
          options: [
            { name: '湘味炒杂菌', qty: 1 },
            { name: '鲁味私房豆腐', qty: 1 },
            { name: '砂锅有机菜花', qty: 1 },
          ],
        },
        {
          title: '凉菜',
          pick: 1,
          options: [
            { name: '香辣汁脆藕片', qty: 1 },
            { name: '老虎菜拌黑豆丝', qty: 1 },
            { name: '乾隆白菜', qty: 1 },
          ],
        },
        { title: '甜品/主食', pick: 1, options: [{ name: '京味小食双拼', qty: 1 }, { name: '老北京糖油饼', qty: 1 }] },
        { title: '其他', pick: 2, options: [{ name: '湿巾', qty: 3, unit: '个' }, { name: '纸巾', qty: 1, unit: '包' }] },
      ],
      rules: dianpingRules,
    },
    {
      id: 'dp-four-b',
      platform: 'dianping',
      setKey: 'four-b',
      setName: '欢聚一堂 · 经典 4 人餐',
      servingsMin: 4,
      servingsMax: 4,
      payPrice: 439,
      originalPrice: 516,
      cuts: [
        { label: '神券', amount: 29 },
        { label: '团购优惠', amount: 48 },
      ],
      groups: [
        {
          title: '烤鸭',
          pick: 4,
          options: [
            { name: '精品酥不腻烤鸭', qty: 1, unit: '只' },
            { name: '鸭架煲汤', qty: 1 },
            { name: '小料', qty: 4, unit: '位' },
            { name: '鸭饼', qty: 2, unit: '例' },
          ],
        },
        { title: '鱼鲜', pick: 1, options: [{ name: '鲜时焗海鲈鱼', qty: 1 }, { name: '酱焖小黄鱼', qty: 1 }] },
        { title: '凉菜', pick: 1, options: [{ name: '香辣汁脆藕片', qty: 1 }, { name: '乾隆福寿白菜', qty: 1 }] },
        {
          title: '热菜',
          pick: 1,
          options: [
            { name: '宫保鸡丁', qty: 1 },
            { name: '鲁味私房豆腐', qty: 1 },
            { name: '白灼宁夏菜心', qty: 1 },
          ],
        },
        {
          title: '饮品 · 甜点 · 主食',
          pick: 3,
          options: [
            { name: '野山樱桃汁', qty: 1, unit: '扎' },
            { name: '京味小食拼盘', qty: 1 },
            { name: '宫廷龙须饼', qty: 1 },
          ],
        },
        { title: '其他', pick: 2, options: [{ name: '湿巾', qty: 1, unit: '个' }, { name: '纸巾', qty: 1, unit: '包' }] },
      ],
      rules: dianpingRules,
    },
    {
      id: 'dp-six',
      platform: 'dianping',
      setKey: 'six',
      setName: '阖家团圆宴 · 6 人餐',
      servingsMin: 6,
      servingsMax: 6,
      payPrice: 570,
      originalPrice: 672,
      cuts: [
        { label: '神券', amount: 29 },
        { label: '团购优惠', amount: 73 },
      ],
      groups: [
        {
          title: '烤鸭',
          pick: 4,
          options: [
            { name: '精品酥不腻烤鸭', qty: 1, unit: '只', claimedPrice: 199 },
            { name: '鸭架煲汤', qty: 1, claimedPrice: 19 },
            { name: '小料', qty: 6, unit: '位', claimedPrice: 30 },
            { name: '手工鸭饼', qty: 2, unit: '例', claimedPrice: 24 },
          ],
        },
        {
          title: '鱼鲜',
          pick: 2,
          options: [
            { name: '鲜时焗海鲈鱼', qty: 1, claimedPrice: 79 },
            { name: '蜜汁脆皮大明虾', qty: 1, claimedPrice: 89 },
          ],
        },
        {
          title: '凉菜',
          pick: 1,
          options: [
            { name: '老虎菜拌黑豆丝', qty: 1, claimedPrice: 25 },
            { name: '香辣汁脆藕片', qty: 1, claimedPrice: 25 },
            { name: '乾隆白菜', qty: 1, claimedPrice: 25 },
          ],
        },
        {
          title: '热菜',
          pick: 3,
          options: [
            { name: '百年红烧肉', qty: 1, claimedPrice: 59 },
            { name: '宫保鸡丁', qty: 1, claimedPrice: 35 },
            { name: '砂锅有机菜花', qty: 1, claimedPrice: 39 },
          ],
        },
        {
          title: '饮品 · 主食',
          pick: 2,
          options: [
            { name: '野山樱桃汁', qty: 1, unit: '扎', claimedPrice: 29 },
            { name: '老北京糖油饼', qty: 1, claimedPrice: 25 },
          ],
        },
        {
          title: '其他',
          pick: 2,
          options: [
            { name: '湿巾', qty: 6, unit: '个', claimedPrice: 18 },
            { name: '纸巾', qty: 1, unit: '包', claimedPrice: 2 },
          ],
        },
      ],
      rules: ['周一至周日可用', '每桌限用 1 张券', '随时退', '过期自动退'],
    },
    {
      id: 'dp-ten',
      platform: 'dianping',
      setKey: 'ten',
      setName: '金玉满堂宴 · 8-10 人餐',
      servingsMin: 8,
      servingsMax: 10,
      payPrice: 1270,
      originalPrice: 1340,
      cuts: [
        { label: '神券', amount: 29 },
        { label: '团购优惠', amount: 41 },
      ],
      groups: [
        {
          title: '烤鸭',
          pick: 4,
          options: [
            { name: '精品酥不腻烤鸭', qty: 1, unit: '只' },
            { name: '鸭架煲汤', qty: 1 },
            { name: '小料', qty: 8, unit: '位' },
            { name: '手工鸭饼', qty: 2, unit: '例' },
          ],
        },
        { title: '鱼鲜', pick: 2, options: [{ name: '葱油蒸东海半野生黄鱼', qty: 1 }, { name: '鲁味全家福', qty: 1 }] },
        {
          title: '凉菜',
          pick: 3,
          options: [
            { name: '盐水卤鸭肝', qty: 1 },
            { name: '乾隆福寿白菜', qty: 1 },
            { name: '滋补葫芦丝', qty: 1 },
          ],
        },
        {
          title: '热菜',
          pick: 4,
          options: [
            { name: '百年红烧肉', qty: 1 },
            { name: '葱烧野生红蘑', qty: 1 },
            { name: '香口鸡翅地瓜', qty: 1 },
            { name: '白灼宁夏菜心', qty: 1 },
          ],
        },
        {
          title: '汤 · 主食 · 饮品',
          pick: 3,
          options: [
            { name: '山东酥肉老黄瓜汤', qty: 1, unit: '扎' },
            { name: '海胆水饺', qty: 1 },
            { name: '古法小吊梨汤', qty: 1, unit: '扎' },
          ],
        },
        { title: '其他', pick: 2, options: [{ name: '湿巾', qty: 8, unit: '个' }, { name: '纸巾', qty: 1, unit: '包' }] },
      ],
      rules: ['可使用包间', '每桌限用 1 张券', '店内其他优惠部分可用', '随时退'],
    },
  ],
};

/**
 * 套餐专供菜的确认价（2026-11-29，作者提供）。
 * 这几道菜商家点餐小程序里没有，原来打开页面会显示“待补价”；
 * 现在作为真实案例的默认补价，效果等同于用户在“补价”面板里确认了这些价格，用户仍可修改。
 */
export const REAL_CASE_CONFIRMED_PRICES: Record<string, number> = {
  京味小食双拼: 48,
  鲜时焗海鲈鱼: 79,
  湘味炒杂菌: 45,
  老虎菜拌黑豆丝: 25,
  野山樱桃汁: 29,
  京味小食拼盘: 48,
  葱油蒸东海半野生黄鱼: 85,
};

/** 把确认价套到真实案例所有套餐的同名菜上，作为页面初始状态 */
export function realCaseInitialTweaks(): UserTweaks {
  return Object.entries(REAL_CASE_CONFIRMED_PRICES).reduce<UserTweaks>(
    (t, [name, price]) => applyPriceToAll(REAL_CASE, t, name, price),
    { picks: {}, prices: {} },
  );
}
