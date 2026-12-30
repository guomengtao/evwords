#!/usr/bin/env node
/**
 * 把 ../data/words-g7/{words,books}.json 转成快应用可 require 的紧凑模块。
 *
 * 为什么不直接 import json：aiot 编译链对 .json 引入的支持不稳定，
 * 而 JS 模块是确定可用的；同时这里做一次字段压缩，包体更小：
 *   id → i, en[] → e(空格斜杠拼接), ipa[] → ip, cn, pos → p, type → t(1=短语)
 *
 * 覆盖式生成，不要手改产物。改数据请改 ../data/words-g7/source.tsv 后重跑 build.js。
 *
 * 用法：node scripts/gen-data.js
 */
const fs = require('fs')
const path = require('path')

const SRC = path.resolve(__dirname, '../../../data/words-g7')
const OUT = path.resolve(__dirname, '../src/data')

const wordsRaw = JSON.parse(fs.readFileSync(path.join(SRC, 'words.json'), 'utf8'))
const booksRaw = JSON.parse(fs.readFileSync(path.join(SRC, 'books.json'), 'utf8'))
const W = Array.isArray(wordsRaw) ? wordsRaw : wordsRaw.words
const B = Array.isArray(booksRaw) ? booksRaw : booksRaw.books

if (!W || !B) throw new Error('源数据解析失败：words/books 不是数组')

// 主词表：612 条
const words = W.map((w) => ({
  i: w.id,
  e: (w.en || []).join(' / '),
  ip: (w.ipa || []).filter((x) => x).join(' / '),
  cn: w.cn,
  p: w.pos || '',
  t: w.type === 'phrase' ? 1 : 0
}))

// 编排表：按 册 → 单元 分组，单元名带 A/B 段后缀
const books = {}
const order = []
for (const row of B) {
  const bookKey = row.v === '七上' ? 'g7a' : 'g7b'
  if (!books[bookKey]) {
    books[bookKey] = { n: row.v, u: [] }
    order.push(bookKey)
  }
  const unitName = row.unit + (row.part ? ' ' + row.part : '')
  let unit = books[bookKey].u.find((x) => x.k === unitName)
  if (!unit) {
    unit = { k: unitName, ids: [] }
    books[bookKey].u.push(unit)
  }
  unit.ids.push(row.wordId)
}

// 校验：主词表 id 与编排引用必须双向闭合
const idSet = new Set(words.map((w) => w.i))
const missing = new Set()
let refTotal = 0
for (const bk of order) {
  for (const unit of books[bk].u) {
    refTotal += unit.ids.length
    for (const id of unit.ids) if (!idSet.has(id)) missing.add(id)
  }
}
if (missing.size) throw new Error('编排引用了不存在的主词条：' + [...missing].slice(0, 10).join(','))
if (refTotal !== 618) throw new Error('编排引用数应为 618，实际 ' + refTotal)

const banner = '// 自动生成，勿手改。源：data/words-g7/  words=' + words.length + ' refs=' + refTotal + '\n'

fs.writeFileSync(
  path.join(OUT, 'words.js'),
  banner + 'module.exports = ' + JSON.stringify(words) + '\n'
)
fs.writeFileSync(
  path.join(OUT, 'books.js'),
  banner + 'module.exports = ' + JSON.stringify({ order, books }) + '\n'
)

// 体检输出：短语数 / 释义最长 / 音标覆盖
const phr = words.filter((w) => w.t).length
const noIpa = words.filter((w) => !w.ip).length
const maxCn = words.reduce((a, w) => Math.max(a, w.cn.length), 0)
const kb = (s) => (Buffer.byteLength(s) / 1024).toFixed(1) + 'KB'
console.log('words.js  ' + kb(fs.readFileSync(path.join(OUT, 'words.js'))))
console.log('books.js  ' + kb(fs.readFileSync(path.join(OUT, 'books.js'))))
console.log('主词条 ' + words.length + ' / 短语 ' + phr + ' / 缺音标 ' + noIpa + ' / 释义最长 ' + maxCn + ' 字')
console.log('册 ' + order.map((k) => k + ':' + books[k].u.length + '个单元').join(' '))
