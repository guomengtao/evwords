/**
 * 产品元数据 —— 母版被脚手架改写时，只需要动这一个文件 + manifest.json。
 * modules 是「入口开关」：页面代码常驻母版，开关只决定设置页是否显示入口。
 */
module.exports = {
  slug: "evwords",
  name: "EvWords",
  nameZh: "Ev单词卡",
  subtitle: "初中单词，一天二十个",
  package: "com.application.watch.evwords",

  modules: {
    // 必带
    themes: true,
    welcome: true,
    // 高级版：母版尚无 activation 页，先关。开启前置是补激活页 + app-auth 开通商品。
    activation: false,
    // 可选
    feedback: false,
    donate: false,
    nickname: false
  }
}
