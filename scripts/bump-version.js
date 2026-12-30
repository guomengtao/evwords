/**
 * 版本号自增 —— 只加第三位（patch），versionCode 同步 +1。
 *
 * 口径（与 docs/新产品发布-checklist.md 一致，**刻意不学课程表**）：
 *   - 本脚本只挂在 `npm run prerelease` / 手动 `npm run bump`，**不挂 prebuild**
 *     —— 课程表的 prebuild 挂 bump，结果每次调试构建都 +1，versionCode 膨胀到 1600+
 *     且「哪个包对应哪次发布」再也对不上。母版改为「构建只同步、发版才自增」。
 *   - versionCode 只随发版递增，方便和渠道后台的版本历史一一对应。
 *
 * 用法：node scripts/bump-version.js [--minor] [--major]
 *   默认 1.0.0 → 1.0.1；--minor → 1.1.0（patch 归零）；--major → 2.0.0（minor/patch 归零）
 */
var fs = require("fs")
var path = require("path")
var sync = require("./sync-version.js").sync

var manifestPath = path.join(__dirname, "..", "src", "manifest.json")
var manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"))

var argv = process.argv.slice(2)
var parts = String(manifest.versionName).split(".")
var major = parseInt(parts[0], 10)
var minor = parseInt(parts[1], 10)
var patch = parseInt(parts[2], 10)

var oldName = manifest.versionName
var oldCode = manifest.versionCode

if (argv.indexOf("--major") >= 0) {
  major += 1
  minor = 0
  patch = 0
} else if (argv.indexOf("--minor") >= 0) {
  minor += 1
  patch = 0
} else {
  patch += 1
}

manifest.versionName = major + "." + minor + "." + patch
manifest.versionCode = oldCode + 1

fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n")
var r = sync()

console.log("Version bumped: " + oldName + " -> " + manifest.versionName)
console.log("Version code:   " + oldCode + " -> " + manifest.versionCode)
console.log("version.js:     " + (r.changed ? "已同步" : "已是最新"))
