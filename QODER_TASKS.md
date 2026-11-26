# 给 Qoder 的任务

这份文件是交给 Qoder 的工作说明。Qoder 在本项目中负责三件事，过程如实记录，用于比赛帖子里的“Qoder 使用深度”说明。

开始前请先读 `README.md`，并遵守：

- 不要改 `src/engine/compare.ts` 已有函数的计算语义；新增函数可以，但要配单元测试。
- 每个任务一个分支（`qoder/<任务名>`），完成后 `npm test && npm run build` 全部通过再合并。
- 不要读取、复制或提交任何 `.csv` / `.env*` 文件。API Key 只在 Sites 的 Secrets 面板里设置。

---

## 任务 1：部署到 Qoder Sites

1. `npm install && npm run build`
2. 用 `/sites` 部署：静态目录 `dist/`，云函数入口 `functions/index.ts`。
3. 在 Secrets 面板设置 `DASHSCOPE_API_KEY`（由作者本人填写）和 `DASHSCOPE_MODEL=qwen3.8-flash`。
4. 站点设为公开。
5. 验收：
   - 打开 `/functions/v1/app/api/health`，返回 `hasKey: true`；
   - 首页在电脑和手机浏览器上都能正常显示；
   - “照我的团购”上传 `测试图片/` 里的美团、抖音双人餐和一张小程序菜单，能出现“比平台”结果。

## 任务 2：适配识图接口（如部署后遇到问题）

`functions/analyze.ts` 是平台无关的纯 TypeScript，`functions/handler.ts` 负责路由。如果 Sites 运行时有差异（路径前缀、请求体大小、超时），只在 `handler.ts` 里适配，并在下方“过程记录”写明改了什么、为什么。

## 任务 3：新功能「手动录入菜价表」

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

| 日期 | 任务 | 做了什么 | 遇到的问题 |
| ---- | ---- | -------- | ---------- |
|      |      |          |            |
