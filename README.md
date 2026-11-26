# 团购照妖镜 DealLens（deallens-v1）

2026 Qoder 高校创造力大赛 · LifeHack 赛道作品。

把美团、大众点评、抖音、抖省省的团购截图丢进来，对照商家点餐小程序里的真实菜价，算出团购的**真实折扣**，并回答两个聚餐前最常问的问题：

- **比平台**：同一个套餐，哪个平台最便宜？
- **比套餐**：同一个平台的几个套餐，哪个最值？

## 设计原则

1. **AI 只认字，不算账。** 通义千问视觉模型把截图读成 JSON（菜名、数量、价格、优惠），所有计算由 `src/engine/compare.ts` 里的确定性规则完成，有单元测试兜底。
2. **价格来源可追溯。** 每道菜标明价格来自：小程序实价 / 你填的价 / 团购页标价 / 凑数项 / 待补价。查不到的菜不瞎猜，先请用户确认。
3. **对用户有利的默认值。** “N 选 1”默认按最贵的选法计算，用户可以点菜名换成自己想吃的。

## 目录

```
functions/            Qoder Sites 云函数（Deno）
  index.ts            入口：Deno.serve(handler)
  handler.ts          路由：/api/health、/api/analyze
  analyze.ts          调用百炼 qwen3.8-flash，归一化识别结果
src/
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
cp .env.example .env.local   # 填入你自己的 DASHSCOPE_API_KEY，只在本机使用
npm run dev                  # http://localhost:5173 ，/functions/v1/app 由 vite 插件本地代理到同一份 handler
npm test                     # 引擎单元测试
npm run build                # 类型检查 + 打包到 dist/
```

没有 Key 也能开发：首屏示例和真实案例都是本地数据，只有“照我的团购”识图需要 Key。

## 部署到 Qoder Sites

- 静态文件：`dist/`（先 `npm run build`）
- 云函数入口：`functions/index.ts`，公开路径前缀 `/functions/v1/app`
- Secrets：`DASHSCOPE_API_KEY`（必填）、`DASHSCOPE_MODEL=qwen3.8-flash`（可选）
- 部署后访问 `/functions/v1/app/api/health`，应返回 `{"ok":true,"hasKey":true,...}`

**API Key 只放在 Qoder Sites 的 Secrets 里**，不要写进代码、不要提交、不要贴进对话。仓库的 `.gitignore` 已经忽略 `.env*` 和 `*.csv`。

## 隐私

截图只在识别时发给百炼模型，服务端不落盘；所有计算在浏览器里完成。
