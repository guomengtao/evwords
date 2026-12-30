/**
 * 版本号 —— 运行时读不到 manifest，所以由 scripts/sync-version.js 把值同步进来。
 *
 * 唯一来源是 src/manifest.json 的 versionName / versionCode。
 * ⚠️ 不要手改下面两个值：跑 `npm run sync-version`（build 前会自动跑）。
 */
module.exports = {
  versionName: "1.0.3",
  versionCode: 4
}
