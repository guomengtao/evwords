/**
 * 把 src/manifest.json 的版本号同步到 src/data/version.js。
 *
 * 为什么要这一步：快应用运行时读不到 manifest，页面要显示版本只能读一个 js 常量。
 * 两份值一旦不一致，就会出现「设置页显示 1.0.0、安装包其实是 1.0.1」这种查不出原因的
 * 投诉，所以统一由本脚本单向写入（manifest → version.js），任何一处手改都由 --check 抓出来。
 *
 * 用法：
 *   node scripts/sync-version.js          写入
 *   node scripts/sync-version.js --check  只校验，不一致则 exit 1（可挂 CI）
 */
var fs = require("fs")
var path = require("path")

var ROOT = path.join(__dirname, "..")
var manifestPath = path.join(ROOT, "src", "manifest.json")
var versionPath = path.join(ROOT, "src", "data", "version.js")

var HEADER = [
  "/**",
  " * 版本号 —— 运行时读不到 manifest，所以由 scripts/sync-version.js 把值同步进来。",
  " *",
  " * 唯一来源是 src/manifest.json 的 versionName / versionCode。",
  " * ⚠️ 不要手改下面两个值：跑 `npm run sync-version`（build 前会自动跑）。",
  " */",
  ""
].join("\n")

function render(manifest) {
  return HEADER +
    "module.exports = {\n" +
    '  versionName: "' + manifest.versionName + '",\n' +
    "  versionCode: " + manifest.versionCode + "\n" +
    "}\n"
}

function readManifest() {
  return JSON.parse(fs.readFileSync(manifestPath, "utf8"))
}

function sync() {
  var manifest = readManifest()
  var next = render(manifest)
  var prev = ""
  try {
    prev = fs.readFileSync(versionPath, "utf8")
  } catch (e) {
    prev = ""
  }
  if (prev === next) return { changed: false, versionName: manifest.versionName }
  fs.writeFileSync(versionPath, next)
  return { changed: true, versionName: manifest.versionName }
}

function check() {
  var manifest = readManifest()
  var expected = render(manifest)
  var actual = ""
  try {
    actual = fs.readFileSync(versionPath, "utf8")
  } catch (e) {
    console.error("✗ src/data/version.js 不存在")
    return false
  }
  if (actual !== expected) {
    console.error("✗ 版本号不一致：manifest=" + manifest.versionName +
      " / version.js 与 manifest 不同步，请跑 npm run sync-version")
    return false
  }
  console.log("✓ 版本号一致：" + manifest.versionName + "（code " + manifest.versionCode + "）")
  return true
}

module.exports = { sync: sync, check: check, readManifest: readManifest }

if (require.main === module) {
  if (process.argv.indexOf("--check") >= 0) {
    process.exit(check() ? 0 : 1)
  }
  var r = sync()
  console.log((r.changed ? "✔ 已同步 version.js → " : "= version.js 已是最新 → ") + r.versionName)
}
