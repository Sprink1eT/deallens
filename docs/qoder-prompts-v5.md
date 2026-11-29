# v5 之后交给 Qoder 的两轮对话（提示词）

用法：在 Qoder 里打开本仓库，按顺序把下面两段原样发过去。每一轮都让 Qoder 新开分支、提 PR，过程记录写进 `QODER_TASKS.md` 的“过程记录”，方便写作品帖里“怎么用 Qoder 做出来的”。

---

## 第 1 轮：部署 v5 并验收

```
你是这个项目的部署和验收负责人。仓库是一个纯静态的 Vite + React 站点（团购照妖镜 DealLens），没有服务端函数。

背景：
- main 分支已合并 v5（品牌全案 + 用户版工具页 /#/app + “用示例截图试试”）。
- OCR 在浏览器里跑（onnxruntime-web 多线程），需要跨源隔离；平台不能配响应头，所以由 public/coi-sw.js 这个 Service Worker 补 COOP/COEP。
- 识别模型在 public/models/（约 31MB），ort 运行时在打包后的 dist/ort/。
- 仓库有 .gitattributes 把 *.txt 固定为 LF；如果你的检出里 public/models/ppocrv6_keys.txt 是 CRLF，先 git add --renormalize . 再构建。

任务：
1. 从 main 新建分支 qoder/deploy-v5。npm ci && npm test && npm run build，全部通过再继续；不通过就停下来把报错贴给我。
2. 用 /sites 把 dist/ 部署到原来的 Qoder Sites 站点（同一个域名），不要新建站点。
3. 部署后逐项验收，每项给出“通过/不通过 + 证据（截图或控制台输出）”：
   a. 首页能打开，favicon 和页头是新的放大镜标志；
   b. 控制台执行 crossOriginIsolated 返回 true（第一次打开会自动刷新一次）；
   c. /models/ppocrv6_det_small.onnx、/models/ppocrv6_rec_small.onnx、/ort/ort-wasm-simd-threaded.wasm、/samples/heytea-menu.jpg 都返回 200；
   d. 打开 /#/app，看到模型下载进度条走完并变成“识别引擎已就绪”；
   e. 点“用示例截图试试”，3 张图识别完，“比平台”里美团 ¥28.8 最省、抖音 ¥33.8、小程序单点 ¥39.8；
   f. 用手机（或 390px 宽）打开 /#/app/demo，流程同样能跑完，页面没有横向滚动；
   g. 刷新 /#/app，模型不再重新下载（Network 面板里 onnx 没有新的大流量请求）；
   h. 把站点链接贴进微信或用 https://www.opengraph.xyz 之类工具检查，能看到 og-image 分享图。
4. 把部署命令、遇到的问题和解决办法、验收结果写进 QODER_TASKS.md 的“过程记录”，提交到 qoder/deploy-v5 并开 PR 到 main，PR 描述里放公网链接和验收表。
不要改业务代码；如果验收发现问题，先描述问题和你打算怎么改，等我确认。
```

---

## 第 2 轮：做一个小功能——“发到群里”的文字结论

```
你是这个项目的前端工程师。请在不破坏现有设计规范的前提下做一个小功能。先读 docs/brand/BRAND.md（色彩、字体、组件、语气）和 src/components/StoreReport.tsx、src/utils/receipt.ts。

场景：宿舍几个人在群里约饭，有人把团购链接丢进群。用的人照完以后，想把结论用一条文字消息发回群里（很多人不点图片）。

需求：
1. 在“存一张决策小票”按钮旁边加一个次按钮“复制群聊文案”（2px 描边、全圆角，和现有次按钮一致）。
2. 文案由当前结论生成（跟着用户改价、换选法实时变），不超过 5 行，例如：
   【团购照妖镜】喜茶 下午茶随心搭（任选 2 件）
   美团 ¥28.8 最省，抖音贵 ¥5
   按小程序单点要 ¥39.8，真实 7.2 折
   ⚠ 今日不可用，最早后天可用
   —— 自己照一下：<当前站点地址>/#/app
   只有一个平台时省掉第二行；有待补价的菜时第三行改成“还有 N 道菜没价格，补上才能下结论”。
3. 用 navigator.clipboard.writeText 复制，成功后按钮文字变成“已复制 ✓”2 秒；不支持剪贴板时弹出一个可以长按复制的文本框。
4. 生成文案的逻辑写成纯函数放在 src/utils/shareText.ts，并在 src/utils/shareText.test.ts 里写至少 4 个单元测试（两平台、单平台、有待补价、有使用限制）。
5. 语气遵守 BRAND.md：直说结论、给数字，不用“AI 智能”“震惊”这类词，不堆感叹号。

流程：从 main 新建分支 qoder/share-text；npm test 和 npm run build 通过；在 390px 和 1440px 宽各截一张图；提交并开 PR，PR 里说明你改了哪些文件、为什么这样设计。合并后重新部署到同一个 Qoder Sites 站点，并把这一轮的过程追加到 QODER_TASKS.md 的“过程记录”。
```

---

### 可选第 3 轮（时间够再做）

- **无障碍与性能体检**：“用 Lighthouse 跑首页和 /#/app（移动端），把 Accessibility 和 Best Practices 提到 95 以上；只改样式和标注，不改计算逻辑；列出改前改后分数。”
- **识别失败的兜底**：“识别出来 kind 为 other 的截图，在缩略图下给出一句可操作的提示（比如‘这张像是店铺首页，请截套餐详情页’），规则写在 src/ocr/parse.ts 里并补测试。”
