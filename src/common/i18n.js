/* Ev单词卡 i18n 兼容层：本产品暂未多语言，接口与 Ev课程表 common/i18n.js 对齐，
   供设置页（st 词表 / 语言行）使用（2026-12-30） */
var ST = require("../data/settings-st.js")
var LOCALES = ["auto", "zh-CN"]
function getT(lang) { return { st: ST.getSt(lang) } }
function resolveLang(pref) { return "zh-CN" }
function readPref(cb) { if (typeof cb === "function") cb("auto") }
function writePref(code, cb) { if (typeof cb === "function") cb() }
module.exports = { LOCALES: LOCALES, getT: getT, resolveLang: resolveLang, readPref: readPref, writePref: writePref }
