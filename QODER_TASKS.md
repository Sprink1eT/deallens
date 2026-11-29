# 给 Qoder 的任务

这份文件是交给 Qoder 的工作说明。Qoder 在本项目中负责三件事，过程如实记录，用于比赛帖子里的“Qoder 使用深度”说明。

开始前请先读 `README.md`，并遵守：

- 不要改 `src/engine/compare.ts` 已有函数的计算语义；新增函数可以，但要配单元测试。
- 不要读取、复制或提交任何 `.csv` / `.env*` 文件。
- 识图在浏览器本地完成（PP-OCRv6），不需要 API Key、不需要云函数。不要重新引入服务端识图接口或任何对外 API。

## 协作流程（分支 + PR）

仓库：<https://github.com/Sprink1eT/deallens>（私有）。作者、队友、Claude 和 Qoder 都会改代码，所以**任何人都不直接往 `main` 推送**，一律走分支 + Pull Request：

1. 开工前同步：`git switch main && git pull`。
2. 每个任务新建一个分支，分支名见各任务标题下方，例如 `git switch -c qoder/deploy-sites`。
3. 小步提交，提交信息用 `feat: / fix: / docs: / chore:` 前缀，写清做了什么。
4. 推送前本地跑通：`npm test && npm run build`。
5. `git push -u origin <分支名>`，在 GitHub 上对 `main` 开 PR：
   - 标题以 `[Qoder]` 开头；
   - 正文写：做了什么、怎么验收的（贴截图或命令输出）、有没有遗留问题；
   - 一个 PR 只做一个任务，不要把无关改动带进来。
6. **不要自己合并**。由作者（Sprink1eT）审阅后合并；审阅意见在同一个分支上继续提交即可。
7. 合并后在下方“过程记录”补一行，写上 PR 链接。

> Qoder 额度有限：动手前先读完对应任务和相关文件，尽量一次做对；拿不准的地方在 PR 里写明，不要反复试错。

---

## 任务 1：部署静态站点

分支：`qoder/deploy-sites` · PR 标题：`[Qoder] 部署静态站点`

从合并后的最新 `main` 部署。v3 起项目是**纯静态站点**（OCR 在浏览器本地跑），没有云函数、不需要 Secrets。

1. `npm install && npm test && npm run build`
2. 用 `/sites` 部署静态目录 `dist/`（约 44MB，其中模型 31MB、OCR 运行时 12MB）。不要配置云函数入口。
3. 站点设为公开。
4. 验收：
   - 首页在电脑和手机浏览器上都能正常显示；
   - 浏览器控制台输入 `crossOriginIsolated`：第一次打开会自动刷新一次，之后应为 `true`；
   - “照我的团购”上传 `测试图片/` 里的美团、抖音双人餐和一张小程序菜单，能出现“比平台”结果；
   - 只上传一张团购截图、不传菜单，在“手动录入菜价表”里录 5 道菜，“拆一单”里对应菜从“待补价”变成“你录入的价”；
   - Network 面板里识别过程**没有任何对外请求**，只有本站的 `/models/*.onnx`、`/ort/*` 等静态文件（都是 200）。

## 任务 2：改进本地 OCR 解析规则（如验收时识别不准）

分支：`qoder/ocr-rules` · PR 标题：`[Qoder] 改进 OCR 解析`

只在任务 1 验收中发现识别不准时才做。用 `npm run dev` 打开 `/lab.html`，选那张截图看原始文字框和解析结果；把识别结果存成 `src/ocr/__fixtures__/` 下的夹具，在 `src/ocr/parse.test.ts` 里先写一个失败的测试，再改 `src/ocr/parse.ts`。PR 正文写清截图类型、原来解析错在哪、改了什么规则、测试输出。

## 任务 3：新功能「手动录入菜价表」（v3 已实现）

**状态**：v3 已实现，来自协作者 SadCat18 的 `local-ocr` 分支，对应 `src/engine/parseMenuText.ts`、`src/components/MenuTable.tsx`、`src/components/UploadStudio.tsx`，测试在 `src/engine/parseMenuText.test.ts`。下面的要求保留作验收基准。

分支：`qoder/manual-menu` · PR 标题：`[Qoder] 手动录入菜价表`

可以和任务 1 并行，从最新 `main` 拉分支。PR 正文附上单元测试输出和手机宽度下的截图。

**场景**：有些店没有点餐小程序，或者用户懒得截菜单。用户可以直接把菜价打成一段文字（或从备忘录粘贴），当作这家店的菜单使用。

**入口**：“照我的团购”区域，识别完成后，在 `StoreReport` 上方加一个可折叠面板“没有小程序菜单？手动录入菜价表”。没有上传任何菜单截图时默认展开。

**输入格式**（宽松解析）：每行一道菜，菜名和价格之间可以是空格、逗号、冒号、制表符，价格前可带 `¥` / `￥`，后可带 `元`。例如：

```
精品酥不腻烤鸭(半只) 119
鸭饼，12
宫保鸡丁：¥35
酸梅汤 15元
```

**实现要求**：

1. 在 `src/engine/` 新增 `parseMenuText(text: string): { dishes: MenuDish[]; errors: { line: number; text: string }[] }`，配单元测试（至少覆盖上面四种写法、空行、无价格行、重复菜名取最后一个）。
2. 新组件 `src/components/MenuTable.tsx`：
   - 一个多行文本框 + “解析”按钮，解析后以表格展示（菜名 / 价格，可单独修改或删除，可加一行）；
   - 无法解析的行用醒目的颜色列出；
   - 视觉沿用现有设计变量（`bg-card`、`border-line`、`text-ink` 等），手机上表格不出现横向滚动。
3. 在 `UploadStudio.tsx` 里把手动菜价合并进 `buildStoreFromUploads` 生成的 `store.menu`（同名时手动录入优先），合并后各对比结果自动更新。
4. 手动菜价在 `DealBreakdown` 的来源标签显示为“你录入的价”（可复用 `SourceTag` 的 `user` 样式）。

**验收**：只上传团购截图、不传菜单，手动录入 5 道菜后，“拆一单”里对应菜品从“待补价”变成有价格，真实折扣随之出现。

---

## 过程记录（Qoder 填写）

| 日期 | 任务 | PR | 做了什么 | 遇到的问题 |
| ---- | ---- | -- | -------- | ---------- |
| 2026-11-30 | 部署静态站点（v3） | 分支 `qoder/deploy-v3`，PR 开向 `main` | `npm install && npm test && npm run build`：50 个测试通过，`dist/` 44MB（模型 30MB、ORT 12MB，大文件原样上传）。用 `.qoder.site` 描述文件更新已有站点“团购照妖镜 DealLens”，纯静态发布、无云函数，保持公开。线上验收：`crossOriginIsolated === true`；上传美团/抖音双人餐 + 小程序菜单1 得到“美团 ¥186.04、抖音 ¥199”；只传一张团购截图并手动录入 5 道菜后，“拆一单”对应菜显示“你录入的价”；`/models/*.onnx`、`/ort/*.mjs`、`/ort/*.wasm`、`/coi-sw.js` 均 200，识别过程无对外 API 请求。 | ① 旧云函数 `app` 已随静态发布下线（`/functions/v1/app/api/analyze` 返回 409），但 Secrets 里的 `DASHSCOPE_API_KEY` 删除时返回 `sites_secret_in_use`，暂时删不掉。② Windows 检出把 `ppocrv6_keys.txt` 转成 CRLF，`keys.split('\n')` 残留 `\r`，线上 OCR 逐字带空格、价格只剩首位数字；已在 `src/ocr/ocr.worker.ts` 里剥掉行尾 `\r` 修复。 |
| 2026-11-30 | 复制群聊文案（v5 之后第 2 轮） | <https://github.com/Sprink1eT/deallens/pull/10> | 新增 `src/utils/shareText.ts` 纯函数：标题、平台差价（单平台省略）、单点合计与真实折扣（有待补价时改成“还有 N 道菜没价格”）、第一条硬性使用限制、当前站点 `/#/app` 链接，最多 5 行。`StoreReport` 在“存一张决策小票”旁加次按钮（2px 描边、全圆角），`navigator.clipboard.writeText` 成功后按钮变“已复制 ✓”2 秒，剪贴板不可用时弹只读文本框。配 7 个单测，`npm test` 62 个通过，`npm run build` 通过。用 `/#/app/demo` 实跑：美团/抖音两平台文案为“美团 ¥28.8 最省，抖音贵 ¥5 / 按小程序单点要 ¥39.8，真实 7.2 折 / ⚠ 今日不可用，最早后天可用”；换单、换选法后折扣实时变 8.5 / 7.6 折。截图存 `docs/qa/share-text-390.png`、`-1440.png`、`-fallback.png`。 | ① 390px 下两个按钮放不进一行，改为 `flex-wrap` 右对齐换行，桌面仍并排。② 本机 Git 的 ghfast 镜像对 fetch 返回“Invalid username or token”，改用干净 `GIT_CONFIG_GLOBAL` 直连 github.com 拉取 v5 的 main；推送正常。③ 示例 OCR 的套餐名被截断成“……下午茶随”，属既有解析问题，本轮未改 `src/ocr/parse.ts`。 |

### v3 部署信息

- 站点地址：<https://deallens-kt06v9ntlua.qoder.zone>
- 访问范围：公开（public）
- 发布内容：纯静态 `dist/`，无 Functions、无对外 API；OCR 模型与 onnxruntime-web 运行时按原文件大小部署（`ppocrv6_rec_small.onnx` 21MB、`ort-wasm-simd-threaded.wasm` 12MB）。
- 验收截图：`验收截图/v3-mobile-real.png`（手机视口首页）、`验收截图/v3-mobile-deal.png`（手机视口识别结果）。

### 复制群聊文案（share-text）发布信息

- 站点地址：<https://deallens-kt06v9ntlua.qoder.zone>（原站点更新，未新建）
- 发布内容：PR #10 合并（`0a0e4ad`）后重新 `npm run build`，用 `/sites` 重发同一 Project/Site 的 `dist/`（纯静态、`spa: true`、无 Functions、无 Secrets）。
- 线上验收：首页引用新的 `index-BmS2j1MC.js`；390px 宽打开 `/#/app/demo` 跑完识别，在“拆一单”点“复制群聊文案”得到 5 行文案（末行为 `https://deallens-kt06v9ntlua.qoder.zone/#/app`），按钮显示“已复制 ✓”，页面无横向滚动；`crossOriginIsolated === true`（首次打开自动刷新一次）。
- 验收截图：`docs/qa/share-text-390.png`、`docs/qa/share-text-1440.png`、`docs/qa/share-text-fallback.png`。

