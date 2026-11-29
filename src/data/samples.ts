/**
 * “用示例截图试试”用到的真实截图（public/samples/）：一家喜茶门店的同款“下午茶随心搭 10 选 2”
 * 在美团、抖音上的团购页，加上喜茶点单小程序的菜单长截图。3 张图在普通电脑上 30 秒左右识别完。
 */
export const SAMPLE_SHOTS = [
  { file: 'heytea-meituan.jpg', name: '示例-喜茶-美团团购.jpg', label: '美团团购页' },
  { file: 'heytea-douyin.jpg', name: '示例-喜茶-抖音团购.jpg', label: '抖音团购页' },
  { file: 'heytea-menu.jpg', name: '示例-喜茶-小程序菜单.jpg', label: '喜茶小程序菜单' },
] as const;

export const SAMPLE_STORE = '喜茶';

export async function loadSampleFiles(): Promise<File[]> {
  const base = import.meta.env.BASE_URL || '/';
  return Promise.all(
    SAMPLE_SHOTS.map(async (s) => {
      const res = await fetch(`${base}samples/${s.file}`);
      if (!res.ok) throw new Error(`示例截图加载失败（${res.status}）`);
      return new File([await res.blob()], s.name, { type: 'image/jpeg' });
    }),
  );
}
