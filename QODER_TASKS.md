# 给 Qoder 的任务

这份文件是交给 Qoder 的工作说明。Qoder 在本项目中负责三件事，过程如实记录，用于比赛帖子里的“Qoder 使用深度”说明。

开始前请先读 `README.md`，并遵守：

- 不要改 `src/engine/compare.ts` 已有函数的计算语义；新增函数可以，但要配单元测试。
- 识图已改为浏览器本地 OCR，不需要 API Key、不需要云函数。不要重新引入任何模型调用或外部识图 API。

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

从合并后的最新 `main` 部署。项目是纯静态站点（OCR 在浏览器本地跑），**不需要云函数、不需要 Secrets**。

1. `npm install && npm test && npm run build`
2. 用 `/sites` 部署静态目录 `dist/`。
3. 站点设为公开。
4. 验收：
   - 首页在电脑和手机浏览器上都能正常显示；
   - “照我的团购”上传一张团购截图和一张小程序菜单，本地 OCR 能认出文字并出现比价结果；
   - 浏览器开发者工具的 Network 面板中，识别过程不出现任何对外 API 请求（`tessdata` 语言包从本站加载属于静态资源）。

## 任务 2：改进本地 OCR 解析规则

分支：`qoder/ocr-rules` · PR 标题：`[Qoder] 改进 OCR 解析`

只在任务 1 验收中发现识别不准时才做。针对不同平台截图的文字排版，调整 `src/engine/parseOcr.ts` 的规则，并补充 `src/engine/parseOcr.test.ts` 单元测试。PR 正文写清原始 OCR 文本、改了什么规则、测试输出。

## 任务 3：新功能「手动录入菜价表」（已实现）

分支：`qoder/manual-menu` · PR 标题：`[Qoder] 手动录入菜价表`

**状态：已实现**，对应 `src/engine/parseMenuText.ts`、`src/components/MenuTable.tsx`、`src/components/UploadStudio.tsx`；单元测试在 `src/engine/parseMenuText.test.ts`。下列要求作为验收基准保留。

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
|      |      |    |          |            |
