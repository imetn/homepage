---
title: "上架三个 iOS App 后，我用 Ad Hoc 老方案搭了一套自己的发版流程"
date: "2026-12-02"
description: "从 TestFlight 撞到次数限制，到查清 Surge iOS 内置 Tailscale 跑不通 RoamRun 的底层原因，最后回到最老的 Ad Hoc OTA 方案，配合国内静态服务器、Agent Skill 和 T4 Code 做到手机和 iPad 一键秒装。"
lang: zh
tags: ["iOS", "OTA", "AI", "开发工具"]
---

最近一年才开始接触 iOS 开发，从今年 4 月份写第一行代码到现在，已经陆续上架了三个 App。

日常开发时，我比较依赖在远端或出门在外的环境下，直接把刚编好的 App 装到手机上验证。平时会在公司和家里两台 Mac 之间切换，出门在外也经常用手机连回电脑让 AI Agent 改代码，改完就想马上装到真机上看效果。

之前试过不少办法。最早我一直在发企业内部的 TestFlight，省心归省心，但每次上传都要等苹果处理几分钟到十几分钟。更麻烦的是有一次当天改得实在太多，直接把 TestFlight 的测试安装和分发次数干到了限制，后面根本发不出去。

## 试过 RoamRun，最后卡死在两个现实条件上

TestFlight 卡壳之后，我看到了开源工具 RoamRun。它通过 Tailscale 把 Mac 上的 Xcode 无线调试桥接到外网，还能顺带做 OTA 装包和远程控屏。我在公司和家里两台 Mac 上都装好了，真机也配对完成，但放到我自己的环境里实测了一圈，最后还是放弃了。

第一个绕不开的问题是手机上的网络环境。我的 iPhone 上 24 小时开着 Surge，因为我经常使用 Claude 的官方客户端。而 iOS 同一时间只能生效一个系统 VPN，不可能和官方 Tailscale App 同时运行。

我本来指望用 Surge 内置的 Tailscale 功能来解决，也照着手册打开了 `allow-peer-access = true` 允许 Tailnet 里的 Mac 连进来，结果依然不通。抓包和查日志后才搞明白原因：官方 Tailscale iOS App 会创建系统级的 `utun` 虚拟网卡，Mac 发过来的数据包带着真实 IP 直接进 iOS 内核，苹果的无线调试守护进程 `remotepairingdeviced` 可以正常响应。而 [Surge 内置的 Tailscale](https://manual.nssurge.com/policies/tailscale.html#incoming-connections) 走的是应用层代理，收到入站流量后会自己终结 TCP，再以回环地址 `127.0.0.1` 重新连向本机端口。

iOS 17 之后的 `remotepairingdeviced` 会直接拒绝来自 `127.0.0.1` 的配对握手。我们拿真实的 `RPPairing` 握手包做过对照：直连手机的 Wi-Fi 局域网 IP 49152 端口，能正常收到 128 字节的回包；经过 Surge 内置 Tailscale 转到 `127.0.0.1:49152`，TCP 三次握手能过，一发应用层握手包，iOS 立刻返回 0 字节 EOF 掐断连接。Surge 官方目前只对苹果屏幕共享的 5900 端口做了不经代理的原样透传，远程调试端口没有这个特例，靠改规则解不了。

第二个卡点其实更致命：**手机不可能 24 小时连着 Wi-Fi**。就算愿意在调试时临时关掉 Surge、切去官方 Tailscale App，RoamRun 的无线桥接在纯 5G 蜂窝网络下也根本起不来。iOS 只有在连着 Wi-Fi 时才会暴露 `RemotePairing`，RoamRun 里的蜂窝保活选项只能给已经在异网 Wi-Fi 下建好的桥接续命，断了或重启后还是得找 Wi-Fi。我在外面大部分时间就是 5G 数据网，这个前提直接把最常用的场景堵死了。

另外还有签名覆盖的问题。`roamrun run` 或 Xcode Run 默认打的是 `Apple Development` 证书、带 `get-task-allow = true` 的开发包，而 OTA 走的是 `Apple Distribution` 证书的 Ad Hoc 包，两者装在同一台手机上没法直接覆盖，混用经常得卸载重装。

## 回到最老的 Ad Hoc OTA，再补上顺手的工作流

其实排查完上面的问题后，我先试过 RoamRun 自带的 `roamrun ota`。它不需要入站握手，是手机 Safari 主动出站拉包，既不挑 5G 也不和 Surge 冲突，一下就通了。但紧接着又遇到两个麻烦：`roamrun ota` 要靠 Mac 常驻和 `tailscale serve`，两台 Mac 各自一套入口；而且 Tailscale 在国内没有官方 DERP 中继，5G 下容易绕到海外节点，拉几十 MB 的包很慢。

拆开来看，OTA 装包这件事本身并没有什么黑魔法。底层就是苹果用了十来年的 **Ad Hoc + `itms-services://`**，非常老的方案，做过 iOS 开发的人基本都知道、也都会搭，完全谈不上什么技术创新。

我自己做的只是把这条老链路里碍事的中间层全拿掉：不要 RoamRun，不要 Tailscale，不要本机常驻服务。服务器端只需要一台现成的国内 Nginx 静态 HTTPS 站点，Mac 这边只靠系统自带的 `ssh`、`rsync`、`unzip`、`plutil`、`security` 和 `xcrun`，加上几百行 Node 脚本，打包、校验、上传全部直接推到这台静态服务器上。

日常发版也顺手分成了两条线，各做各的事：

| 场景 | 方式 | 签名类型 | 适用场合 |
|---|---|---|---|
| 日常高频真机自测 | 自建 `ios-ota`（静态 HTTPS + SSH/rsync） | Ad Hoc（`release-testing`） | 5G/Wi-Fi 秒装，不碰 VPN，不占 TestFlight 额度 |
| 团队内测与正式提审 | `asc` CLI + App Store Connect API Key | App Store Connect | 免网页后台，区分内部测试组、外测与送审 |

## 手机上为什么装得很快

手机上点安装之所以很爽，核心原因其实很简单：安装包直接托管在国内高带宽服务器上直连分发，既不用绕代理，也不用走海外中继。

我专门在这台国内 200M 带宽的服务器上测了一下拉取 **54.8 MB** 的 `.ipa` 安装包：两次连续下载分别耗时 **1.61 秒**和 **1.79 秒**，平均速度 **30.7 到 34.1 MB/s**。翻看 Nginx 里的真实日志，iPhone 走 5G 蜂窝通过 `com.apple.appstored` 拉同一个 54.8 MB 的包，从 `HEAD` 到 `GET` 完成也就 1 到 2 秒。在手机上点完安装切回桌面，图标进度条几乎眨眼就走完了。

## 几个值得提前处理的小坑

虽然底层是老方案，但真要拿来每天发十几个包、在两台 Mac 之间混用，有几个细节处理好之后会省心很多。

上传前先在本地拆 `.ipa` 验签名。`itms-services://` 协议拒绝 Development 包，也拒绝 App Store 签名包。脚本在上传前会解出 `embedded.mobileprovision`，用系统自带的 `security cms -D` 核对签名类型、过期时间和设备列表，签错了在 Mac 本地直接报错拦住，免得传上去以后手机才弹「完整性无法验证」。

网页里显示 App 图标时，直接从 `.ipa` 里解出来的 PNG 是苹果私有的 CgBI 格式，浏览器打不开。用 Xcode 自带的 `pngcrush` 转一道就能变成标准 PNG，不需要额外装图片库：

```bash
xcrun pngcrush -q -revert-iphone-optimizations raw.png decoded.png
```

多台 Mac 共用一个分发页时，目录按 `<bundleID>/<version>-<build>-<timestamp>/` 隔离。每次发布只 `rsync` 当前构建目录，清理旧包也只动当前 App，最后统一读取远端所有 App 的 `meta.json` 重建共享 `index.html`，再用临时文件 `mv -f` 原子替换。这样公司 Mac 和家里 Mac 随时并发发不同的 App，不会互相覆盖。

服务器挂在公网上，入口用 128-bit 随机路径，Nginx 加上 `X-Robots-Tag: noindex, nofollow, noarchive` 防收录，再把存放元数据的 `*.json` 全部返回 404，避免暴露构建信息。每个 App 只保留最近几个可下载的 `.ipa`，老包自动删掉安装包只留记录，长期跑下来硬盘几乎不涨。

## 配合 T4 Code 和桌面网页 App 的日常体验

把这套脚本和 App Store Connect 发布分别写成 Agent Skill 之后，平时基本不用自己记命令。

尤其是现在用上 T4 Code 之后，出门在外随时可以同时控制家里的 Mac 和公司的 Mac。不管哪台电脑改完代码、编译哪个 App，最后都走同一个 `ios-ota` 渠道推到同一个静态分发页。

我甚至不需要 Agent 每次把安装链接发回聊天窗口。直接用手机和 iPad 的 Safari 把这个分发页「添加到主屏幕」，桌面上就多了一个跟普通 App 一样的图标。平时 Agent 跑完构建说发好了，我直接点开桌面这个网页 App，点一下最新版就能在 iPhone 或 iPad 上覆盖安装，全程几十秒，既不挑网络，也不受代理影响。

## 缺点也很明确：不适合需要远程调试的人

最后把这套方案做不到的地方写清楚，免得误导。

**最关键的缺点是无法远程真机调试。**它只负责把安装包最快装到手机上，不像 RoamRun 那样可以把 Xcode 桥接到远端真机。电脑连不上手机，看不到实时的 `os_log` 控制台，打不了断点，也没法让电脑上的 Agent 直接看到手机里具体报了什么错。遇到闪退或难以复现的问题，还是得靠 App 自己落日志，或者回到电脑前插线用 Xcode 查。

如果你出门在外有明确的远程调试需求，需要电脑直接连着手机定位具体问题，这套静态 OTA **并不适合你**，还是应该想办法把 RoamRun 这类无线调试工具跑通。

另外 Ad Hoc 方案本身有苹果的固定限制：每个付费开发者账号每年最多登记 100 台测试设备 UDID，新设备首次安装前需要在系统设置里打开开发者模式。它只适合开发者自己和小范围核心设备高频自测，要发给外部测试用户，还是得走 TestFlight。

对我来说，真需要下断点排查的复杂问题，本来也会坐回电脑前处理。人在外面的时候，绝大多数需求就是把刚改好的版本装到手机或 iPad 上看一眼效果。把这一件事做到 5G 秒装、不挑网、不和 Surge 打架，就已经够顺手了。
