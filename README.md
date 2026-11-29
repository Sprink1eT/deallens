# 团购照妖镜 DealLens（deallens-v2）

> v2：截图识别改为**浏览器本地 OCR**（PP-OCRv6 + 规则解析），不再需要付费大模型，截图不出浏览器。版本记录见 [CHANGELOG.md](CHANGELOG.md)。

2026 Qoder 高校创造力大赛 · LifeHack 赛道作品。

把美团、大众点评、抖音、抖省省的团购截图丢进来，对照商家点餐小程序里的真实菜价，算出团购的**真实折扣**，并回答两个聚餐前最常问的问题：

- **比平台**：同一个套餐，哪个平台最便宜？
- **比套餐**：同一个平台的几个套餐，哪个最值？

## 设计原则

1. **模型只认字，不算账。** 浏览器里的 OCR 小模型（PP-OCRv6 small，Apache-2.0）把截图读成文字框，`src/ocr/parse.ts` 用版面规则解析成菜名、数量、价格、优惠；所有计算由 `src/engine/compare.ts` 里的确定性规则完成，两层都有单元测试兜底。截图不上传、不花钱。
2. **价格来源可追溯。** 每道菜标明价格来自：小程序实价 / 你填的价 / 团购页标价 / 凑数项 / 待补价。查不到的菜不瞎猜，先请用户确认。
3. **对用户有利的默认值。** “N 选 1”默认按最贵的选法计算，用户可以点菜名换成自己想吃的。

## 目录

```
functions/            Qoder Sites 云函数（Deno）
  index.ts            入口：Deno.serve(handler)
  handler.ts          路由：/api/health、/api/analyze
  analyze.ts          （备用）调用百炼多模态模型识图，v2 前端默认不用，留给以后“自带 API Key 增强识别”
public/
  models/             PP-OCRv6 small 检测 + 识别模型（ONNX，约 31MB）和字表
  coi-sw.js           Service Worker：补上 COOP/COEP 响应头，让 OCR 能用多线程
src/
  ocr/                本地 OCR：ocr.worker.ts（检测 + 识别）、parse.ts（版面解析）、__fixtures__（真实截图的识别结果）
  components/OcrReview.tsx  “核对识别结果”面板，认错了可以直接改
  engine/compare.ts   计算引擎（真实折扣、比平台、比套餐、补价问题）
  engine/*.test.ts    引擎单元测试
  data/realCase.ts    真实案例（长春某烤鸭店，店名已部分隐去）
  data/demoStore.ts   首屏虚构示例
  services/upload.ts  截图切片、并发识别、合并成一家店
  components/         页面组件
  utils/receipt.ts    生成“决策小票”图片
scripts/subset-fonts.py  字体分片裁剪
```

## 本地开发

```bash
npm install
npm run dev                  # http://localhost:5173 ，开发服务器已带 COOP/COEP 头，OCR 走多线程
npm test                     # 引擎 + OCR 解析单元测试
npm run build                # 类型检查 + 打包到 dist/
```

不需要任何 API Key。调试 OCR 可以打开 `http://localhost:5173/lab.html`（实验台，只在开发时可用）：选一张截图，看原始文字框和解析结果。

## 部署到 Qoder Sites

- 静态文件：`dist/`（先 `npm run build`，约 44MB，其中模型 31MB、OCR 运行时 12MB）
- 识图不再需要云函数和 Secrets。`functions/` 保留，部署了也不影响；`/functions/v1/app/api/health` 里 `hasKey: false` 是正常的
- 部署后验收：
  1. 打开首页，在浏览器控制台输入 `crossOriginIsolated`，第一次打开会自动刷新一次，之后应为 `true`（多线程已开启；为 `false` 也能用，只是慢 2~3 倍）
  2. “照我的团购”上传美团、抖音双人餐和一张小程序菜单，能出现“比平台”结果
  3. 能在 Network 面板里看到 `/models/*.onnx` 和 `/ort/*.wasm` 都是 200

## 识别速度（参考）

在 4 核云服务器的无头 Chrome 里实测：首次加载模型约 2 秒（之后浏览器缓存），团购详情长截图每张约 5~7 秒，小程序菜单超长截图（2 万多像素高）每张约 20 秒。

## 隐私

截图在你的浏览器里本地识别，不上传到任何服务器；所有计算也在浏览器里完成。
