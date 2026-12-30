# Ev单词卡（evwords）

> 小米手环快应用：初中英语单词背诵。按教材分册、分单元推进，一天二十个。
> 为 **小米手环 9（192×490 胶囊屏）** 排版：字号四档 44/30/28/24，无分隔符，单列大字。

- 包名：`com.application.watch.evwords`
- 包体：Vela 快应用（`watch`），`minPlatformVersion: 1050`
- 版本：见 `src/manifest.json`（`versionName` / `versionCode`）
- 产品编号：EV 产品 005（EV Publisher `evwords`）

## 功能

| 页面 | 说明 |
|---|---|
| 首页 `pages/index` | 按词书分组（七上 / 七下）列出单元，每行显示「已背 N / 掌握条」；顶部总掌握率，右上「设置」，页脚「错题库 N」 |
| 背诵 `pages/study` | 单元内逐词自测：先看词回忆释义，翻面揭晓，标记认识 / 不认识 |
| 结果 `pages/result` | 本轮背诵结果与掌握率 |
| 错题库 `pages/wrong` | 答错的词集中复背 |
| 设置 `pages/settings` | 主题、数据重置等 |
| 主题 `pages/theme` | 10 套配色（与 EV 课程表同源色值） |
| 欢迎 `pages/welcome` | 首次进入的单屏引导 |

## 词库

- 范围：**初中英语七年级上 / 七年级下**，共 2 册、612 词、618 条单元引用
- 数据文件：`src/data/books.js`（自动生成，勿手改）、`src/data/words.js`、`src/data/dictstore.js`
- 生成脚本：`scripts/gen-data.js`

## 目录

```
src/
  manifest.json          包名 / 名称 / 版本 / 路由
  app.ux                 入口
  logo.png               图标（design/logo.svg 导出）
  data/
    books.js             词书章节与词 id 索引（自动生成）
    words.js             词条正文与释义
    dictstore.js         词典存储
    wordstore.js         学习进度存储（已背 / 掌握 / 错题）
    product.js           产品元数据（slug/name/package/modules）
    theme.js             10 套主题配色
    version.js           由 manifest 同步生成，勿手改
  pages/                 index / study / result / wrong / settings / theme / welcome
scripts/
  sync-version.js        manifest → version.js
  bump-version.js        版本号自增（仅 prerelease 挂载）
  gen-data.js            词库生成
design/logo.svg          图标母版
screenshots/             281×820 带壳截图及 provenance（emulator xiaomi_band 192×490）
dist/                    本地构建产物（含 release rpk）
```

## 运行与构建

```bash
npm install
npm run build          # 清 build/dist 后 aiot build（prebuild 只同步版本，不自增）
npm run start          # 模拟器热更新
npm run check-version  # 校验 manifest 与 version.js 一致
npm run bump           # 第三位 +1、versionCode +1（发版用）
npm run prerelease     # = bump；正式包用 aiot release --enable-jsc
```

- 包内 `manifest.json` 与 `version.js` 必须一致，`npm run check-version` 校验。
- 调试构建不要自增版本（版本号只随发版递增）。
- 真机/模拟器安装走 `ev-hooks/workbuddy-scripts/ev-install.sh <rpk>`。

## 已知边界

- **仅适配手环 9 胶囊屏**（192×490）。9 Pro 方屏、10 / 10 Pro、11、圆屏 S4 等机型未逐一适配排版；发布器里其余 15 个渠道先备稿，未适配机型不发。
- 高级版（产品 ID 05，2026-12-30 启用）：`modules.activation=true`，含激活页/购买二维码（pages/activation、pages/activation/purchase）、数据备份/恢复（pages/backup-restore）、打赏支持（pages/donate）；购买链接 https://ifdian.net/item/f4674daa040911f299bc52540083324c 。
- 昵称输入、反馈未启用。

## 发布

- 发布器：EV Publisher 产品 `evwords`（serial 005）。
- 渠道包命名：`ev-v<版本>-<渠道码>.rpk`，GitHub Release 资产按此命名上传。
- 图片素材：`screenshots/` 下 281×820 带壳图；发帖素材在 `post-assets/9/`。
- 当前版本：1.0.3 / versionCode 4（Release v1.0.3）。
