# 界面多语言（i18n）

项目已完成全量三语本地化，当前支持简体中文（`zh-CN`）、繁体中文（`zh-TW`）与英文（`en`），可在登录首屏右上角或个人中心「系统设置」中切换。语言选择保存在本机，`document.documentElement.lang`、页面标题与字体配置会随语言同步更新（繁体中文与英文模式切换为自托管思源黑体 `@fontsource/noto-sans-tc` / `@fontsource/noto-sans-sc`）。

## 使用方式

- 组件内使用 `useTranslation('<命名空间>')` 取得 `t`；组件外（`hooks/`、`lib/`）通过 `import i18n from '../i18n'` 调用 `i18n.t('<命名空间>:<键>')`。
- 翻译键由 `i18next.d.ts` 参与 TypeScript 类型检查，键名或插值参数错误会导致 `npm run lint` 失败；`src/i18n/index.test.ts` 校验三套语言包的键集合与 `{{...}}` 插值变量完全一致。
- 新增文案必须先写入 `locales/zh-CN/<命名空间>.json`，并同步补齐 `locales/zh-TW/` 与 `locales/en/` 对应键。
- 命名空间在 `locales/<语言代码>/index.ts` 中登记，共 33 个命名空间，与模块或弹窗一一对应。
- 新增语言（例如后续接入的世界观虚构语言）：复制 `locales/zh-CN/` 为新语言目录并完成翻译，在 `src/i18n/index.ts` 的 `resources` 与 `LANGUAGES` 中各增加一项，登录界面与系统设置会自动显示该选项。

## 已完成范围

- **界面与交互文案**：全部页面、弹窗、标签页、提示语与英文窄屏排版适配（`src/index.css` 与各弹窗布局）。
- **数据值与展示分离**：存档和逻辑判断仍使用原有内部值（如性别 `'男'`/`'女'`、状态 `'在世'`/`'已故'`、辈分、日志分类、股票板块、房产类型、岗位分类等），展示层通过映射函数（例如 `src/lib/familyDisplay.ts`）或 `t()` 输出当前语言，兼容已有中文存档。
- **世界观与业务数据**：推演事件、成就、疾病、特质、银行、货币、赛季、阶层、童工、声望、服饰、抽卡、外貌、礼物、传家宝、拍卖会、国家、签证、移民、医院、日历、福利、法院、监狱、驾照车马、文娱休闲、股票、岗位与雇主、房产、亲属关系与家人职业、致谢名单、敏感词提示均已接入三语翻译，专有名词参考阿米诺斯维基译名。
- **人生日志与历史流水动态回译**：
  - `src/lib/lifeLog.ts` 与 `src/lib/lifeLogMigration.ts` 为新日志保存 `i18n`（`key`、`simEvent` 与 `params`），读取旧存档时自动识别并迁移常见历史中文日志，在切换语言时实时解析；无法识别的未知文本原样保留。
  - 银行流水（`src/lib/bank.ts`）、股票成交与盘面快讯（`src/lib/stockMarket.ts`、`src/lib/stockTrading.ts`）、医院就诊记录（`src/lib/hospital.ts`）、出境游历记录（`src/lib/visa.ts`）与法院判决记录（`src/lib/court.ts`）均改为保存结构化翻译键与参数，并在读取旧存档时自动迁移，切换语言后历史记录同步更新。

## 尚未翻译或暂不翻译的内容

### 1. 仅开发环境可见的内容

| 位置 | 内容 |
| --- | --- |
| `components/DevToolsPanel.tsx` | 开发测试面板全部文案 |
| `components/DevTools.tsx`、`App.tsx` | 开发测试回调提示与 `DEV_MOCK_USER`、`VITE_SKIP_AUTH` 调试信息 |
| 各处 `console.warn` / `console.info` | 调试日志 |

上述内容仅在 `npm run dev` 下出现，生产构建不会包含开发测试面板。

### 2. 后续扩展

- 随机人名与固定家族姓氏维持原设定名称。
- 世界观虚构语言（conlang）作为后续独立语言包接入。
