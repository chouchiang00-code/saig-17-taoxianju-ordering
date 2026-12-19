# SAIG #18 · 陶仙居过早账本

[SQLite 数据库版启动与数据说明](DATABASE.md)

店主用文字或语音录入销售和进货，核对后入账。可按日、周或近 30 天看收支，根据历史销量、天气和售罄情况试算明日备料。

## 文字记账

默认端口 9238，冲突时每次加 100，跳过联动端口 9438。以启动窗口显示的网址为准。

使用 Node.js 24，在仓库根目录运行 `node server.js`，进入[本机账本](http://127.0.0.1:9238/)。首次启动自动生成模拟流水。输入“热干面卖了八碗，买糯米花了五十元”，点「核对明细」后确认。文字模式无需安装额外依赖。

按 Ctrl+C 停服。运行 `node --test app.test.js` 检查解析、报表、补差额和并发入账。

## 启用离线中文语音

1. 推荐 Windows 10 或 11 x64 和 Node.js 24 x64。在仓库根目录执行 `npm ci --ignore-scripts`，安装锁定的 sherpa-onnx-node 2.0.4 和本机依赖。
2. 下载 [Paraformer 中文小型版 2024-03-09](https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-paraformer-zh-small-2024-03-09.tar.bz2)。在仓库根目录新建 `models/`，将压缩包里的 `model.int8.onnx` 和 `tokens.txt` 直接放入该目录。首次识别时 [asr.js](asr.js) 会校验这两个文件的 SHA-256。
3. 重启服务。用 Chrome 或 Edge 录音，或导入浏览器支持的短音频。「试用合成语音」另需 Windows PowerShell 和系统普通话语音包。转写需人工核对。

仓库不含模型、原生运行库及真实录音。相关第三方声明见 [Apache 2.0](third-party/Apache-2.0.txt)、[ONNX Runtime 许可](third-party/ONNXRuntime-LICENSE.txt)和[第三方说明](third-party/ONNXRuntime-ThirdPartyNotices.txt)。

## 使用限制

本机独立账本默认存于 `.local/`，会保存已确认的转写和明细，数据库未加密。只用虚构数据。菜名和历史参考价取自[老店采访](https://www.thepaper.cn/newsDetail_forward_18296690)和[人物报道](https://www.sohu.com/a/760392148_121106908)。菜单、销量与备料系数为演示假设，系统不会自动采购。

## 开源许可

本项目原创代码采用 [MIT 许可证](LICENSE)。第三方组件、模型和素材遵循各自许可。 店名和商标不在代码许可范围内。
