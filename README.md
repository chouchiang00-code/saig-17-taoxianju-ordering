# SAIG #17 · 陶仙居扫码点单

[SQLite 数据库版启动与数据说明](DATABASE.md)

顾客选餐、核价后提交，后厨按取餐号接单，店主可维护菜单、标记售罄并模拟全额退款。问答在本机按菜名、别名、预算和供应状态匹配。

## 同一仓库的其他订单

每单都有独立分支、启动说明和源码包。下表中的下载链接只包含对应订单。

| 订单 | 源码 | 下载 |
| --- | --- | --- |
| #18 语音记账与备料 | [查看分支](https://github.com/chouchiang00-code/saig-17-taoxianju-ordering/tree/order-18-ledger) | [下载 ZIP](https://github.com/chouchiang00-code/saig-17-taoxianju-ordering/archive/refs/heads/order-18-ledger.zip) |
| #19 评价回复助手 | [查看分支](https://github.com/chouchiang00-code/saig-17-taoxianju-ordering/tree/order-19-replies) | [下载 ZIP](https://github.com/chouchiang00-code/saig-17-taoxianju-ordering/archive/refs/heads/order-19-replies.zip) |
| #20 门店海报和图文 | [查看分支](https://github.com/chouchiang00-code/saig-17-taoxianju-ordering/tree/order-20-poster) | [下载 ZIP](https://github.com/chouchiang00-code/saig-17-taoxianju-ordering/archive/refs/heads/order-20-poster.zip) |

## 启动

顾客端与店主端默认使用 9137 与 9237。冲突时两个端口一起切换至 9537 与 9637，之后每次加 200。二维码使用实际顾客端地址。以启动窗口显示的网址为准。

准备 Node.js 24，在仓库根目录运行 `node server.js`。无需安装 npm 包。

1. 进入[店主端](http://127.0.0.1:9237/)和[后厨屏](http://127.0.0.1:9237/kitchen)。
2. 在[顾客菜单](http://127.0.0.1:9137/s)试试“两碗鱼籽面加一份烧卖”，确认后在后厨完成取餐。
3. 如需手机扫码，停止原服务，在可信私有局域网运行 `node server.js --lan`。顾客端将接受同网人员的模拟订单，请勿开放到公网。

按 Ctrl+C 停服。运行 `node --test test/orders.test.js` 检查核价、库存、退款和重复提交等逻辑。

## 数据与依赖

独立账本位于 `.local/order17.sqlite`。仅使用虚构数据，未接入真实支付。菜单和价格供演示，参考[老店采访](https://www.thepaper.cn/newsDetail_forward_18296690)和[人物报道](https://www.sohu.com/a/760392148_121106908)，实际供应请向店主核实。插图由 SVG 代码绘制。二维码组件 qrcode-generator 1.4.4 采用 [MIT 许可](vendor/LICENSE.txt)。

## 开源许可

本项目原创代码采用 [MIT 许可证](LICENSE)。第三方组件、模型和素材遵循各自许可。 店名和商标不在代码许可范围内。
