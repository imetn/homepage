# yizhe.me 访问统计与博客入口

2026-09-23 接入。独立 Cloudflare Worker `yizhe-analytics` 在现有站点前添加同源统计脚本，不重新发布各站的页面或业务服务。

## Google Analytics

- 账号：FrameFlow（374998517）
- 媒体资源：yizhe.me · 博客与项目（555470532）
- 网页数据流：yizhe.me 全站 · 主站、博客与子域名（15830027165）
- 衡量 ID：`G-Y6S9BHFK07`
- 时区：中国时间 UTC+8；币种：人民币
- [实时报告](https://analytics.google.com/analytics/web/?authuser=0#/a374998517p555470532/realtime/overview)
- [已保存比较对象](https://analytics.google.com/analytics/web/?authuser=0#/a374998517p555470532/admin/savedcomparison)

| 访问入口 | content_group |
| --- | --- |
| yizhe.me、www.yizhe.me | homepage |
| /blog、/zh/blog 及文章 | blog |
| weather.yizhe.me | weather |
| status.yizhe.me | status |
| feishu-lottery.yizhe.me | feishu-lottery |
| aiusage.yizhe.me、token.yizhe.me | aiusage |

在「网页和屏幕」查看页面或内容组，在报告中增加「主机名」区分站点；博客比较对象的条件是网页路径包含 `/blog`。所有站点共用一个数据流，避免把同一访客在子域名之间的访问拆进互不关联的媒体资源。

已保存博客、天气卡片、服务状态、飞书抽奖、AIUsage 主入口和 Token 入口的比较对象。AIUsage 两个域名的数据可以通过内容组 `aiusage` 合看，主机名仍分别保留。

启用滚动、出站点击、视频互动、文件下载。关闭自动历史记录 page_view，由脚本在首次加载、History API 跳转及 Astro 页面加载后去重发送。禁用自动表单与搜索词采集。网址仅保留 UTM 参数，不发送其他查询参数或 fragment；不开启广告个性化和 Google Signals。

## 范围

仅统计浏览器中的顶层公开 HTML 页面。嵌入小组件不单独计数；API、后台、登录、鉴权、简历路径及有 CSP 的页面保留原响应。现有 OpenList 文件服务未接入，以免把文件路径或文件名送入 GA。`weather-worker`、`views` 等后端接口不计为网页访问。

已盘点 Cloudflare Pages、Workers 自定义域名和本地项目的域名引用；Cloudflare DNS 全量记录仍需有 DNS 读取权限的登录会话才能核对。新增公开站点需要同时更新 `worker.js` 的 hosts、客户端分组和 `wrangler.jsonc` 的路由。

GA 从接入时起采集，无法补回过去未埋点的访问。广告拦截、网络限制或未执行 JavaScript 的请求不会计入 GA；它不等同于服务器的全部 HTTP 请求。

## 重定向

`blog.yizhe.me` 作为此 Worker 的自定义域名：

- `/` → `https://yizhe.me/blog`（301）
- `/YYYYMM/slug` → `https://yizhe.me/blog/YYYYMM/slug`
- `/blog/...`、`/zh/blog/...` 保持路径，不重复添加 `/blog`
- 查询参数保留；未知旧文章链接不推测 slug 映射

## FrameFlow 产品页镜像

2026-09-26 接入。`yizhe.me/pinlist`、`/phote`、`/screenoff`（含子路径）由此 Worker 反向代理到 `https://frameflowtech.com` 同路径，地址栏保持 yizhe.me：

- 只允许 GET/HEAD；只转发内容协商与缓存相关请求头，不带 Cookie；去掉上游的 HSTS（其 `includeSubDomains` 不应作用于 yizhe.me）与 Set-Cookie。
- 上游指向产品路径的 301（如去尾斜杠）改写为 yizhe.me 同路径。
- 页脚 `/privacy`、`/terms`、`/support`（含 `/zh/`）改为 frameflowtech.com 绝对地址，法务页只在公司站维护。
- 产品页 CSS 引用公司站根目录 `/_astro/` 的 Inter 字体；yizhe.me 对不存在的 `/_astro/*` 回退为 HTML，此时改从 frameflowtech.com 取。
- canonical、og:url 仍指向 frameflowtech.com，搜索引擎以官网为正本。GA 内容组为 `products`。
- 新增产品路径需同时修改 `worker.js` 的 `productPath` 与 `client.txt` 的分组。

## 验证与维护

```sh
node --test services/analytics/client.test.mjs
wrangler deploy --config services/analytics/wrangler.jsonc --dry-run
wrangler deploy --config services/analytics/wrangler.jsonc
```

客户端 7 项测试覆盖初始/重复初始化、SPA 返回访问、来源参数清理、受保护路径、项目别名和 iframe 排除、产品镜像分组。另已在 workerd 中验证 HTML 注入、API/CSP/简历透传、重定向与脚本响应。

七个域名线上 HTML 均已确认只注入一次脚本；浏览器已确认 Google tag 实际加载。GA 实时报告已收到主站、博客列表、文章、天气、状态页、抽奖页和 AIUsage 访问，以及 page_view、user_engagement、first_visit、session_start、scroll 事件。验证期间的访问会计入新资源的初始数据。博客入口及旧格式文章路径通过独立代理出口验证 301，文章最终返回 200；本机默认网络路径曾出现连接关闭。

回退时移除此 Worker 的七条访问路由即可恢复原站 HTML；不要删除原 Pages/Workers 项目。博客重定向单独由自定义域名承担。

当前线上版本：`e21632c8-3686-412d-9c0d-1fa9f279e439`。本次源文件保留在工作区，尚未 Git 提交或推送。
