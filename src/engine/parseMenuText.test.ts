import { describe, expect, it } from 'vitest';
import { parseMenuText } from './parseMenuText';

describe('手动菜价解析', () => {
  it('覆盖任务书里的四种写法', () => {
    const { dishes, errors } = parseMenuText(`精品酥不腻烤鸭(半只) 119
鸭饼，12
宫保鸡丁：¥35
酸梅汤 15元`);
    expect(errors).toEqual([]);
    expect(dishes).toEqual([
      { name: '精品酥不腻烤鸭(半只)', price: 119, isManual: true },
      { name: '鸭饼', price: 12, isManual: true },
      { name: '宫保鸡丁', price: 35, isManual: true },
      { name: '酸梅汤', price: 15, isManual: true },
    ]);
  });

  it('支持 ¥/￥ 前缀、小数、制表符', () => {
    const { dishes } = parseMenuText('A菜\t￥12.50\nB菜 ¥ 8');
    expect(dishes[0]).toEqual({ name: 'A菜', price: 12.5, isManual: true });
    expect(dishes[1]).toEqual({ name: 'B菜', price: 8, isManual: true });
  });

  it('忽略空行，记录无价格行', () => {
    const { dishes, errors } = parseMenuText('\n宫保鸡丁 35\n\n没有价格\n');
    expect(dishes).toHaveLength(1);
    expect(errors).toEqual([{ line: 4, text: '没有价格' }]);
  });

  it('重复菜名取最后一个价格', () => {
    const { dishes } = parseMenuText('宫保鸡丁 35\n宫保鸡丁 40');
    expect(dishes).toEqual([{ name: '宫保鸡丁', price: 40, isManual: true }]);
  });

  it('零价和负数记入错误', () => {
    const { errors } = parseMenuText('菜品A 0\n菜品B -5');
    expect(errors).toHaveLength(2);
  });

  it('写法略有不同的同一道菜也算重复（按归一化菜名）', () => {
    const { dishes } = parseMenuText('宫保鸡丁 35\n宫保鸡丁(份) 38');
    expect(dishes).toHaveLength(1);
    expect(dishes[0].price).toBe(38);
  });
});
