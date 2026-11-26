import type { DealAudit, Store } from '../types';
import { PLATFORM_META } from '../types';
import { VERDICT, waterParts, yuan } from '../components/ui';

const W = 720;
const SERIF = '"Noto Serif SC", "Songti SC", "SimSun", serif';
const SANS = '-apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';

/** 画一张热敏小票风格的决策图，方便发到宿舍群里。 */
export function drawReceipt(audit: DealAudit, store: Store): HTMLCanvasElement {
  const lines = audit.groups.flatMap((g) =>
    g.options.filter((o) => o.picked).map((o) => ({ name: `${o.option.name} ×${o.option.qty}`, value: o, padding: o.isPadding })),
  );
  const H = 760 + lines.length * 40;
  const scale = 2;
  const canvas = document.createElement('canvas');
  canvas.width = W * scale;
  canvas.height = H * scale;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);

  ctx.fillStyle = '#efe2c8';
  ctx.fillRect(0, 0, W, H);
  // 小票纸
  const x0 = 40;
  const pw = W - 80;
  ctx.fillStyle = '#fffaf0';
  ctx.fillRect(x0, 30, pw, H - 60);
  ctx.fillStyle = '#efe2c8';
  for (let x = x0; x < x0 + pw; x += 16) {
    ctx.beginPath();
    ctx.arc(x + 8, 30, 7, 0, Math.PI);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x + 8, H - 30, 7, Math.PI, 0);
    ctx.fill();
  }

  const left = x0 + 36;
  const right = x0 + pw - 36;
  let y = 96;
  const ink = '#2a1a10';
  const muted = '#8a705c';
  const red = '#b8321f';

  const text = (s: string, x: number, yy: number, font: string, color = ink, align: CanvasTextAlign = 'left') => {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(s, x, yy);
  };
  const dash = (yy: number) => {
    ctx.strokeStyle = '#d4b98d';
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(left, yy);
    ctx.lineTo(right, yy);
    ctx.stroke();
    ctx.setLineDash([]);
  };

  text('团购照妖镜 · 决策小票', W / 2, y, `900 30px ${SERIF}`, ink, 'center');
  y += 34;
  text(new Date().toLocaleDateString('zh-CN'), W / 2, y, `16px ${SANS}`, muted, 'center');
  y += 30;
  dash(y);
  y += 44;
  text(store.name, left, y, `900 28px ${SERIF}`);
  y += 34;
  text(`${PLATFORM_META[audit.deal.platform].name} · ${audit.deal.setName}`, left, y, `18px ${SANS}`, muted);
  y += 26;
  dash(y);
  y += 36;

  for (const l of lines) {
    const v = l.value;
    const price = l.padding ? '凑数' : v.lineValue === null ? '待补' : yuan(v.lineValue);
    text(l.name, left, y, `20px ${SANS}`, l.padding ? muted : ink);
    text(price, right, y, `20px ${SANS}`, l.padding ? red : ink, 'right');
    y += 40;
  }
  dash(y - 14);
  y += 24;

  const row = (k: string, v: string, color = ink, bold = false) => {
    text(k, left, y, `${bold ? '700 ' : ''}20px ${SANS}`, muted);
    text(v, right, y, `${bold ? '700 ' : ''}22px ${SANS}`, color, 'right');
    y += 36;
  };
  const parts = waterParts(audit);
  row('菜单价合计', yuan(audit.realValue));
  row('团购页原价', yuan(audit.deal.originalPrice));
  row('其中 凑数 / 标高', `${yuan(parts.padding)} / ${yuan(parts.inflation)}`, red);
  row('实付', yuan(audit.deal.payPrice), ink, true);
  y += 10;
  dash(y);
  y += 70;

  text(`标称 ${audit.claimedDiscount} 折`, left, y, `500 24px ${SANS}`, muted);
  text(audit.verdict === 'pending' ? '真实 ? 折' : `真实 ${audit.realDiscount} 折`, right, y, `900 44px ${SERIF}`, red, 'right');
  y += 50;
  text(VERDICT[audit.verdict].title, right, y, `700 22px ${SERIF}`, red, 'right');

  // 印章
  ctx.save();
  ctx.translate(left + 70, y - 30);
  ctx.rotate(-0.18);
  ctx.strokeStyle = red;
  ctx.lineWidth = 4;
  ctx.strokeRect(-48, -48, 96, 96);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-41, -41, 82, 82);
  const seal = VERDICT[audit.verdict].seal;
  text(seal[0], 0, -6, `900 32px ${SERIF}`, red, 'center');
  text(seal[1], 0, 32, `900 32px ${SERIF}`, red, 'center');
  ctx.restore();

  y += 60;
  text('AI 只认截图上的字，账是按菜单价一笔笔算的', W / 2, y, `15px ${SANS}`, muted, 'center');
  return canvas;
}

