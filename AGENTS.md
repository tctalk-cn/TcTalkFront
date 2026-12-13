# TcTalkFront 前端开发约定

Vue 3（`<script setup lang="ts">` 组合式 API）+ Vite + Pinia（`defineStore` options 写法 + persist）+ vue-router（hash）+
Vant4 / ElementPlus / IconPark，axios 封装在 `src/utils/http.ts`，类型在 `src/models/*`，接口在 `src/api/**`，全局状态在 `src/stores/*`。

> 本文件是仓库内的 Agent 指令：生成的代码要“可读、可维护”，注释是硬性要求之一。
> 原则：解释“为什么/业务口径/坑点”，不复述“是什么”。

## 注释总则
1. **api 函数、store 的 action/getter、导出的公共函数/类型/组合式函数**：必须有注释，说明用途、关键入参、返回含义。
2. **接口实现处也要注释**：`api/*.ts` 写“调哪个后端、返回哪种包装”；`stores/*.ts` 对应 action 写“做了哪些副作用”（缓存、乐观更新、埋点）。
3. **非直觉得逻辑必须写行注释**：单位换算（分/元、毫秒/秒）、时间格式化与时区、分页游标（`beginXxxId`、升/降序）、
   防抖/节流/轮询上限、`computed` 的兜底、为什么用可选链/空值合并、Vant 版本相关的坑（如 `van-badge` 需在 `main.ts` 注册、
   tab 结构不能开 scrollspy）、跨接口字段名差异（`result` vs `data`）等。
4. 不写废话注释；注释与代码不一致时**改注释**。
5. 注释用**中文**，与现有页面风格一致。组件 `<template>` 里对“非直觉的绑定/条件渲染”加简短注释。

## api 层细则（对齐后端返回）
- 每个请求函数上方一行说明：做什么 + 命中的后端路径要点。示例：
  ```ts
  /**
   * 课程购买：取/初始化 learn bizSku 对应的 OMS sku（价格以 talk-learn 为准，前端不传价）。
   * 返回 CommonResult.data = LearnSkuResp
   */
  ```
- 注意后端包装不统一：多数是 `{code,message,data}`，个别老接口是 `{code,message,result}`。
  封装函数要在 api 层**归一化**（如 `body.result ?? body.data ?? null`）并在注释里点明，避免调用方 `const {data}` 静默拿到 undefined。
- 标注是否需要登录（header 带 memberId / token）、以及 `code` 判定口径（`'200'` 字符串 vs 数字 0）。

## store / 组件 / 类型
- `defineStore` 的每个 action 一句话说明副作用；持久化 `persist.paths` 说明为何持久/为何排除某些字段。
- `models/*.ts` 的 interface/class 字段：单位、枚举值、可空语义要注释（金额单位、状态码含义、时间格式）。
- 复杂 `<script setup>`：分块注释（数据加载、事件处理、轮询/清理）；`onMounted/onUnmounted` 的定时器/监听器务必注释“为何清理”。
- 路由 `pages.ts` 枚举、新增路由：给非直觉项加注释。

## UI 口径（产品向）
- 参照喜马拉雅等成熟商业产品，但**页面职责单一、不与其它页面堆重复入口**；
  新增内容一律用**真实数据/真实路由**，不留死链占位；拿不到数据时给明确空态/提示，而不是假按钮。

## 自测与提交
- 改动后用 `npx vue-tsc --noEmit` 与 Vite 编译（dev 端口见运行环境）确认无报错再算完成。
- 改动聚焦，不顺手重构无关代码；涉及后端接口的，说明依赖哪个服务/接口、是否需要后端重启。
