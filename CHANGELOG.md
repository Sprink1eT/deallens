# 版本记录

每次迭代一个版本：本地文件夹 `deallens-vN/`（git worktree）+ GitHub 分支 `vN/<主题>` + 一个合并到 `main` 的 PR。旧版本不在原地修改。

## v2 · 本地 OCR（2026-11-29）

分支 `v2/local-ocr`，本地文件夹 `deallens-v2/`。

**为什么**：v1 依赖付费的百炼多模态模型识图，需要 API Key，截图还要上传到服务器。v2 换成浏览器里跑的 OCR 小模型 + 规则解析，免费、离线、截图不出浏览器。

**新增**
- `src/ocr/ocr.worker.ts`：PP-OCRv6 small（2026-10，Apache-2.0）检测 + 识别，onnxruntime-web（WASM，多线程），在 Web Worker 里跑，长截图分块检测。
- `src/ocr/parse.ts`：OCR 文字框 → 原来的 `ScreenshotResult` 结构。版面成行、判断截图类型和平台、到手价 / 原价 / 优惠明细、套餐名和人数、分组和“N选M”、逐项数量和标价、使用规则；小程序菜单按“价格往上找左对齐的菜名”配对。识别不确定的地方写进 `warnings`。
- `src/components/OcrReview.tsx`：“核对识别结果”面板，到手价、原价、人数、套餐名可改，认错的菜可删，菜单菜名和价格可改，改完下方结论实时重算。
- `public/coi-sw.js` + `src/ocr/isolation.ts`：托管平台不能配响应头时，用 Service Worker 补上 COOP/COEP，开启多线程（约快 3 倍）。
- `src/ocr/parse.test.ts`：17 个新测试，夹具是 12 张真实截图（美团、点评、抖音、抖省省、小程序菜单、店铺首页）在浏览器里的识别结果，店名已打码。
- `lab.html`：开发用 OCR 实验台。

**改动**
- 上传流程默认走本地识别，一张一张排队，缩略图下显示进度（加载模型 / 找文字 / 认字）。
- 首页文案：“AI 只认字”改为“本地认字”，隐私说明改为截图不上传。
- 不再有“AI 估价”（`estimates` 恒为空），查不到的菜一律请用户确认价格。

**保留**
- `functions/analyze.ts`（百炼识图）原样保留，前端暂不调用，留给以后“用户自带 API Key 的增强识别”。

**验证**
- `npm test`：43 个测试全部通过（引擎 26 + OCR 17）。
- 端到端（无头 Chromium）：上传 6 张团购页 + 2 张菜单，76 秒全部识别完；比平台结果为美团 / 点评 ¥186.04、抖省省 ¥191、抖音 ¥199，和 v1 人工核对一致。
- 打包产物用纯静态服务器（不带任何响应头）验证：Service Worker 生效后 `crossOriginIsolated === true`，多线程识别正常。

## v1 · 千问识图版（2026-11-26）

`main` 上的 5 个初始提交 + PR #1。React + Vite 前端、确定性计算引擎、真实案例、Qoder Sites 云函数调用百炼 `qwen3.8-flash` 识图。
