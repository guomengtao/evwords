/* Ev单词卡 i18n：设置页 / 备份页对齐 Ev课程表后，补齐四语切换（简体 / 繁體 / English / 日本語）
   （2026-12-30）接口与 Ev课程表 common/i18n.js 对齐：LOCALES / getT / resolveLang / readPref / writePref
   语言偏好落盘 wd_locale，备份页 data/backup-i18n.js 读同一键。 */
var ST = require("../data/settings-st.js")
var storage = require("@system.storage")

var LOCALES = ["auto", "zh-CN", "zh-TW", "en", "ja-JP"]

/* 任意语言标签 → 四语规范 locale（zh-CN / zh-TW / en / ja-JP）；识别不了返回 '' */
function norm(tag) {
  var s = String(tag || "").toLowerCase()
  if (s === "zh-tw" || s === "zh_tw" || s === "zh-hk" || s === "zh-hant" || s.indexOf("zh-hant") === 0 || s.indexOf("zh-tw") === 0 || s.indexOf("zh-hk") === 0) return "zh-TW"
  if (s.indexOf("zh") === 0) return "zh-CN"
  if (s.indexOf("ja") === 0) return "ja-JP"
  if (s.indexOf("en") === 0) return "en"
  return ""
}

/* 偏好 → 语言。auto 跟随系统语言，读不到或识别不了时兜底简体中文 */
function resolveLang(pref) {
  var p = String(pref || "")
  if (p !== "" && p !== "auto") {
    var n = norm(p)
    if (n) return n
  }
  var sys = ""
  try {
    var c = require("@system.configuration")
    var loc = c.getLocale()
    if (loc && loc.language) {
      sys = String(loc.language) + (loc.country ? "-" + String(loc.country) : "")
    }
  } catch (e) {}
  return norm(sys) || "zh-CN"
}

/* 词表：设置页只取 .st；按四语 locale 精确返回 */
function getT(lang) {
  return { st: ST.getSt(norm(lang) || "zh-CN") }
}

/* 读落盘的语言偏好；识别不了的值回落 auto（跟随系统） */
function readPref(cb) {
  var done = function (raw) {
    var s = String(raw || "auto")
    var clean = s === "auto" ? "auto" : (norm(s) || "auto")
    if (typeof cb === "function") cb(clean)
  }
  try {
    storage.get({
      key: "wd_locale",
      success: function (v) { done(v) },
      fail: function () { done("auto") }
    })
  } catch (e) { done("auto") }
}

function writePref(code, cb) {
  try {
    storage.set({
      key: "wd_locale",
      value: code,
      success: function () { if (typeof cb === "function") cb() },
      fail: function () { if (typeof cb === "function") cb() }
    })
  } catch (e) { if (typeof cb === "function") cb() }
}

module.exports = { LOCALES: LOCALES, getT: getT, resolveLang: resolveLang, readPref: readPref, writePref: writePref }
