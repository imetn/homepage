---
title: "我有我的 Magpie 设置方案"
date: "2026-12-01"
description: "这两天把公司和家里两台 Mac 上的 AI Agent 环境彻底收拾了一遍。如果你只把 Magpie 当成 AI Gateway 用，大概只用到了它三成的能力。这篇记录我如何用 Magpie 统一管理 MCP、Skills、RTK 钩子、Memory 和跨设备同步。"
lang: zh
tags: ["AI", "Magpie", "Agent", "效率"]
authorship: "ai-assisted"
---

这两天花了一点时间，把公司（Work）和家里（Home）两台 Mac 上的 AI Agent 环境彻底收拾了一遍。收拾完回头看，电脑里的 Agent 工具、配置文件和上下文开销比以前清爽太多了，我甚至怀疑很少有人在本地 AI 环境这件事上有这么重的洁癖。

很多人提到 [Magpie](https://usemagpie.ai/)，第一反应还是把它当成一个本地 AI Gateway，用来做模型中转、多账号聚合或者切供应商。我自己刚装上时也是这么用的。但把这两台电脑重新理顺之后，我越来越觉得：**如果只用 Magpie 的 AI Gateway，可能只用到了它 30% 的能力**，甚至把它当成 Gateway 只是附带功能都不过分。

这篇不算标准教程，更像是把我这两天折腾出来的整套本地 AI 管理方案记下来。每个人的工具栈和习惯不一样，直接照抄意义不大，但整体思路是通用的：先把本地环境做减法，再把 MCP、Skills、Hooks 和记忆收拢到 Magpie 里统一分发。

<style>
  .mp-flow {
    --flow-border: color-mix(in oklab, var(--border-subtle) 82%, transparent);
    --flow-panel: color-mix(in oklab, var(--panel-subtle) 76%, transparent);
    --flow-panel-strong: color-mix(in oklab, var(--accent) 9%, var(--panel-subtle));
    --flow-muted: var(--text-secondary);
    margin: 1.6rem 0 2rem;
    border: 1px solid var(--flow-border);
    border-radius: 18px;
    background:
      radial-gradient(circle at top left, color-mix(in oklab, var(--accent) 14%, transparent), transparent 32%),
      var(--flow-panel);
    padding: 1.15rem;
    box-shadow: 0 18px 50px rgba(15, 23, 42, 0.06);
  }

  .mp-flow__title {
    margin: 0 0 1rem;
    color: var(--text-primary);
    font-size: 0.9rem;
    font-weight: 700;
  }

  .mp-flow__grid {
    display: grid;
    grid-template-columns: minmax(0, 1.05fr) auto minmax(0, 1.15fr) auto minmax(0, 1.1fr);
    align-items: stretch;
    gap: 0.75rem;
  }

  .mp-flow__grid--two {
    grid-template-columns: minmax(0, 1fr) auto minmax(0, 1.25fr);
  }

  .mp-flow__grid--three {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .mp-flow__node {
    min-width: 0;
    border: 1px solid var(--flow-border);
    border-radius: 14px;
    background: color-mix(in oklab, var(--background) 78%, transparent);
    padding: 0.9rem;
  }

  .mp-flow__node--strong {
    background: var(--flow-panel-strong);
    border-color: color-mix(in oklab, var(--accent) 34%, var(--flow-border));
  }

  .mp-flow__kicker {
    display: block;
    margin-bottom: 0.28rem;
    color: var(--flow-muted);
    font-size: 0.72rem;
  }

  .mp-flow__name {
    color: var(--text-primary);
    font-size: 0.96rem;
    font-weight: 800;
    line-height: 1.3;
  }

  .mp-flow__desc {
    margin-top: 0.35rem;
    color: var(--flow-muted);
    font-size: 0.75rem;
    line-height: 1.55;
  }

  .mp-flow__arrow {
    align-self: center;
    color: var(--accent);
    font-weight: 800;
    font-size: 0.85rem;
    line-height: 1;
    white-space: nowrap;
  }

  .mp-flow__stack {
    display: grid;
    gap: 0.55rem;
  }

  .mp-flow__pills {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
    margin-top: 0.6rem;
  }

  .mp-flow__pill {
    border: 1px solid color-mix(in oklab, var(--accent) 26%, var(--flow-border));
    border-radius: 999px;
    color: var(--text-primary);
    background: color-mix(in oklab, var(--accent) 8%, transparent);
    padding: 0.18rem 0.52rem;
    font-size: 0.72rem;
    line-height: 1.3;
  }

  .mp-flow__caption {
    margin: 0.9rem 0 0;
    color: var(--flow-muted);
    font-size: 0.75rem;
    line-height: 1.55;
  }

  @media (max-width: 720px) {
    .mp-flow {
      padding: 1rem;
      border-radius: 16px;
    }

    .mp-flow__grid,
    .mp-flow__grid--two,
    .mp-flow__grid--three {
      grid-template-columns: 1fr;
    }

    .mp-flow__arrow {
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 1.4rem;
      margin: -0.1rem 0;
      font-size: 0;
    }

    .mp-flow__arrow::after {
      content: "↓";
      color: var(--accent);
      font-size: 1.05rem;
      line-height: 1;
    }
  }
</style>

## 先做减法，把本地环境收拾干净

在折腾任何统一管理方案之前，第一步一定是清理。这半年各种 AI 客户端、命令行工具和实验项目层出不穷，看到有意思的就装一个，试两天吃灰，结果它们留在电脑里的后台进程、备份目录和配置残留越积越多。

这次我先给两台 Mac 定了一条很清楚的留存线。桌面编排我主力用自己维护的 T4 Code，日常高频跑的命令行工具只保留五个：Codex、Claude Code、Grok、Cursor CLI 和 Antigravity（`agy`），再配一个默认复用登录态的 Agent 浏览器 Ego Lite，以及作为整个中枢的 Magpie。除了工作必需的内部 CLI 和少数顺手的辅助工具，其余尝鲜装过、长期不开的客户端和 CLI 统统卸载。

动手盘点的时候，翻出来的历史垃圾比预想中夸张得多：

- **被遗忘的超大残留**：公司电脑上，一个快四个月没开过的配置切换工具，备份目录单独就吃掉了 10 GB；之前早已卸载掉的旧版 IDE 和桌面客户端，在 `~/Library/Application Support` 和家目录里还留着将近 10 GB 的缓存。家里电脑更紧，460 GB 的硬盘只剩 65 GB，一查发现是一个重复的旧版 Xcode（3.6 GB）、已经结项的 9 个旧 worktree（7.4 GB）和 Claude 桌面端没用过的本地 VM 镜像（12 GB）占了大头。
- **静默堆积的配置脏数据**：`~/.codex/config.toml` 里七成以上的项目信任记录指向的都是早就删掉的临时目录；`~/.claude.json` 里也有六七十条过期项目记录；家目录下还有几十个旧主机名留下的 `.zcompdump*` 补全缓存和几个早已失效的 LaunchAgent。
- **跨工具的隐蔽强依赖**：清理前一定要先查清依赖关系，不能看名字眼生就直接删。我这次核对出三个容易踩坑的地方：T4 Code 底层直接复用 `~/.t3` 和 `t3code-v2` 目录；Antigravity 的数据实际上存在 `~/.gemini/` 下面，哪怕卸载了 `gemini-cli` 也绝对不能删 `~/.gemini`；还有一条本机每日定时任务硬编码调用了 `~/.codex/skills/` 里的脚本，盲目迁移会直接把定时任务搞挂。

把这些废弃 App、僵尸 CLI、历史大块残留和脏配置清完之后，公司电脑可用空间从 50 GiB 涨到了 111 GiB，家里电脑也从 65 GiB 回血到了 87 GiB。底座干净了，后面用 Magpie 接管才不会把一堆垃圾一起同步走。

## 把 Magpie 当成整个本地 AI 的中枢

理顺之后，我这台电脑上的结构变成了一层清晰的收口：所有配置、能力、记忆和压缩钩子都维护在 Magpie 里，再由 Magpie 统一分发给各个 Agent。

<div class="mp-flow">
  <p class="mp-flow__title">我现在的结构：Magpie 作为统一中枢，向下分发给各主力 Agent</p>
  <div class="mp-flow__grid">
    <div class="mp-flow__stack">
      <div class="mp-flow__node">
        <span class="mp-flow__kicker">工具与能力源</span>
        <div class="mp-flow__name">17+ MCP 服务</div>
        <div class="mp-flow__desc">GitHub、Notion、Cloudflare、Figma、RevenueCat 等。</div>
      </div>
      <div class="mp-flow__node">
        <span class="mp-flow__kicker">技能与钩子</span>
        <div class="mp-flow__name">102 Skills + RTK</div>
        <div class="mp-flow__desc">高频直连，其余按需路由；RTK 统一接管命令行压缩。</div>
      </div>
    </div>
    <div class="mp-flow__arrow">统一纳管 →</div>
    <div class="mp-flow__node mp-flow__node--strong">
      <span class="mp-flow__kicker">核心中枢</span>
      <div class="mp-flow__name">Magpie</div>
      <div class="mp-flow__desc">MCP Router、Skill Router、Memory、OAuth 代理，以及每 3 分钟一次的 WebDAV 跨机同步。</div>
      <div class="mp-flow__pills">
        <span class="mp-flow__pill">MCP Router</span>
        <span class="mp-flow__pill">Skill Router</span>
        <span class="mp-flow__pill">Memory</span>
        <span class="mp-flow__pill">WebDAV</span>
      </div>
    </div>
    <div class="mp-flow__arrow">按需分发 →</div>
    <div class="mp-flow__node">
      <span class="mp-flow__kicker">主力执行端</span>
      <div class="mp-flow__name">五大 CLI + 编排端</div>
      <div class="mp-flow__pills">
        <span class="mp-flow__pill">Codex</span>
        <span class="mp-flow__pill">Claude Code</span>
        <span class="mp-flow__pill">Grok</span>
        <span class="mp-flow__pill">Cursor CLI</span>
        <span class="mp-flow__pill">Antigravity (agy)</span>
        <span class="mp-flow__pill">T4 Code</span>
      </div>
      <div class="mp-flow__desc">每个客户端只接一个 magpie MCP 入口，用户技能精简到十几条。</div>
    </div>
  </div>
  <p class="mp-flow__caption">Work 和 Home 两台 Mac 连同一个 WebDAV，除 Claude 登录态刻意隔离外，整套能力配置保持同步。</p>
</div>

这套结构里，真正让我觉得 Magpie 远不止一个 AI Gateway 的，主要是下面四块能力。

## MCP 路由：授权只做一次，各家只留一个入口

以前每装一个新的远程 MCP，比如 Notion、Cloudflare 或者 GitHub，都得去 Codex 改一遍 `config.toml`，再去 Claude Code、Cursor、Grok 各自加一遍配置，碰到需要 OAuth 登录的服务，换一个 Agent 还得重新走一遍浏览器授权。更麻烦的是，MCP 一多，每次开新会话就要塞进去几十上百个工具定义，上下文还没开始干活先被吃掉一截。

把所有 MCP 收进 Magpie 资源库并打开 **MCP Router** 之后，体验直接换了一个维度。新增、更新、卸载和 OAuth 登录都只在 Magpie 里做一次。比如这次我把 GitHub、Notion、Cloudflare、RevenueCat 等十几个服务都加进 Magpie 统一授权，勾选要分发的目标 Agent，Magpie 就会自动替你改好各家的配置文件。

打开 MCP Router 之后，Magpie 会把纳入路由的独立条目收拢成一个统一的 `magpie` 入口（指向本机 `/mcp/magpie/hub/<agent>`）。我复查了一遍本机配置，Grok、Cursor、Antigravity 的 MCP 列表里现在真的只剩一个 `magpie` 条目，Codex 和 Claude Code 也只额外留了各自本机原生的组件。工具变成按需检索和调用，不用每次请求把几十个工具 Schema 全带在身上。

对于个别有特殊要求的服务，比如远程版 Figma MCP 需要客户端自己完成直连授权，Magpie 也支持单独把它设为 `direct`（直连），不经过统一路由，灵活性够用。

## Skill 中心和路由：把上下文爆炸按下去

如果说 MCP 路由解决的是配置重复和工具过多，那 **Skill Hub + Skill Router** 解决的就是多 Agent 时代最容易被忽视的一个坑：技能数量爆炸导致的上下文截断。

### 优化前到底有多糟

这次盘点之前，我一直以为自己把技能放在 `~/.agents/skills` 里靠软链接共享就已经很整齐了。用脚本把所有目录扫了一遍，才发现每次开新会话，系统提示词早就被技能列表撑得变形了：

- **强行截断**：Codex 初始目录里塞了 **146 条**技能（含用户、系统与内置插件），光用户和 `.system` 这 116 条的完整描述就有 **41,740 字符（超过 1 万 tokens）**。为了不撑爆提示词，Codex 渲染时被迫把每条描述拦腰截断，硬压到 **30,605 字符**。很多技能的触发边界写到一半就没了，模型看着半截说明根本拿不准该不该用。
- **超预算被直接踢出**：T4 Code 里的 Antigravity 对系统提示词里的 Skills 区域有硬预算上限，之前才塞进 51 条就已经触发了裁剪，超出的技能会被整条移出提示词，模型完全不知道它存在。而独立的 `agy` CLI 会一口气同时扫 5 个目录，原始扫描高达 164 次，去重后仍有 **107 条 / 37,756 字符（近 1 万 tokens）**。
- **开局空耗上下文**：Claude Code 和 Cursor CLI 也分别背着 **71 条（24,926 字符，约 6.2k tokens）** 和 **85 条（29,748 字符，约 7.4k tokens）**。每次新开对话，活还没干，光报一遍技能目录就先吃掉六千到一万 tokens。
- **目录本身也在失控**：各家目录里一共堆了 **120 多条断链**，还有某些 CLI 安装器把 26 个技能以实体副本的形式分别拷进 8 个目录，光重复副本就有两百多个文件夹。加上 Codex、Cursor 和 `agy` 都会在读自己目录的同时自动去扫 `~/.agents/skills`，多入口叠加让数量越滚越大。

这也是我放弃手工维护 `~/.agents/skills` 外链、彻底切到 Magpie Skill Router 的原因。手工管理只能两头堵：把技能留在公共目录里，所有 Agent 一起上下文爆炸；把低频技能挪进冷库文件夹，Agent 又完全失明，除非你自己贴路径。

### 切到 Magpie 路由，把入口改成 `skills-hub`

Magpie 的解法刚好落在中间点上。先用 `magpie library skill where agents` 把技能统一收进 `~/.config/magpie/library/skills/` 并彻底清空 `~/.agents/skills`，断绝多入口叠加扫描；再开启 `magpie library skill router on`，只把十来个每天都会用到的高频技能设为 `direct`（直连），其余 **91 个低频技能**全部折叠进**一个聚合入口**。

这个聚合入口最早固定叫 `magpie-skills`。当时我有点顾虑：我们自己知道 Magpie 是什么，但其他 AI 模型未必熟悉这个产品名，换成更直白的语义名称会更顺眼。顺手给 Magpie 提了这个需求，支持用户自定义合并后技能的名称，现在我已经直接把它重命名为 **`skills-hub`**。它的 frontmatter 里直接写明了这是用户的技能索引，并压缩列出了折叠技能的名称（实测仅 **1,053 字符**，远低于 Claude Code 等工具约 1,536 字符的描述上限）。

<div class="mp-flow">
  <p class="mp-flow__title">Skills 分层策略：清空公共共享目录，只留高频直连 + 一个 skills-hub 路由入口</p>
  <div class="mp-flow__grid mp-flow__grid--two">
    <div class="mp-flow__node">
      <span class="mp-flow__kicker">Magpie 唯一真源（102 个有效技能）</span>
      <div class="mp-flow__name">高频直连 vs 按需折叠</div>
      <div class="mp-flow__desc">彻底清空 ~/.agents/skills，删掉不用的大套件和 120+ 断链，避免撑爆描述窗口。</div>
      <div class="mp-flow__pills">
        <span class="mp-flow__pill">10～11 个高频直连（direct）</span>
        <span class="mp-flow__pill">91 个低频折叠（routed）</span>
      </div>
    </div>
    <div class="mp-flow__arrow">同步下发 →</div>
    <div class="mp-flow__node mp-flow__node--strong">
      <span class="mp-flow__kicker">每个主力 Agent 实际看到的入口</span>
      <div class="mp-flow__name">10～11 个直连 + 1 个 skills-hub</div>
      <div class="mp-flow__desc">日常高频技能（如 ego-browser、roamrun、check、lark-doc、lark-im）零跳转直接触发；其余全部收进 skills-hub 按需读取。</div>
    </div>
  </div>
</div>

### 修完之后的效果和实测

改造完之后，最直观的变化不只是条数变少，而是**截断和超预算裁剪彻底消失了**：

- **零截断，反而更省字**：在 Codex 上我之前做过一次半吊子对照测试，只把 70 条大套件收进路由、剩下 77 条时，目录字符数反而从 30.6k 涨到了 37.5k，因为条目减少后 Codex 放宽了截断阈值，把剩下技能的描述展开了。真正把直连压到十几条之后，Codex 不但不再截断任何一条描述，总字符数还直接掉到了 **10.3k**，比之前截断版还省了三分之二（同时 Magpie 自动保留了 70 多个 `-slash` 存根，手打 `$skill-name` 显式调用照常可用）。
- **不再被预算挤出**：T4 Code Antigravity 从原来 51 条触发硬裁剪，降到只看十几条用户入口，不仅彻底告别预算裁剪，反而能通过 `skills-hub` 查到全量 102 个技能。
- **开局上下文砍掉七八成**：Claude Code、Grok 和 Cursor 统一收敛到 12～13 条（约 7.8k 字符，不到 2k tokens），全盘断链归零。

公司电脑改造前后的实测对照如下（改造后 10 个核心直连 + 1 个路由入口 + 1 个纯手动斜杠技能，后续同步家里个人技能后各家稳定在 13 条）：

| CLI 工具 | 改造前（条数 / 描述字符） | 改造后（条数 / 描述字符） | 实际变化 |
| --- | :---: | :---: | :---: |
| **`agy` CLI**（含 16 个内置） | 107 条 / 37.8k | **28 条**（用户 12 + 内置 16）/ 14.6k | 少 79 条（-74%），字符 -61% |
| **T4 Code Antigravity**（含 16 个内置） | 51 条 / 15.8k（超预算硬裁剪） | **28 条**（用户 12 + 内置 16）/ 14.6k | 零裁剪，反增全量可查 |
| **`Codex` CLI**（含 6 个 `.system`） | 116 条 / 41.7k（截断到 30.6k） | **18 条**（用户 12 + 系统 6）/ 10.3k | 少 98 条（-84%），零截断 |
| **`Claude Code` CLI** | 71 条 / 24.9k | **12 条** / 7.8k | 少 59 条（-83%），字符 -69% |
| **`Grok` / `Cursor` CLI** | 42 条 / 85 条 | **12 条** / **12 条** | 分别少 71% / 86% |

把 91 个技能收进 `skills-hub` 之后，我最担心的是「藏进去以后模型会不会找不到、调用变笨」。做完后我专门拿被收进路由的技能跑了一次实测：在 Claude Code 里开一个新会话，不提任何技能名，只问它如果要把一个 iOS App 发到 TestFlight 会怎么处理。它直接通过 `skills-hub` 定位到了被折叠的 `ethan-apple-release`，顺着索引里的绝对路径读完了 `SKILL.md`，连里面“优先走 App Store Connect API Key、先只读预检再按渠道发布”的核心规则都准确复述了出来，整个过程没有走弯路。

实操里还有两条顺手记下的边界。一条是**别把根本不用的大套件硬塞进 `skills-hub`**，因为前面提到的 1,536 字符描述上限会截断超出部分，我把二十多个用不上的旧套件删掉之后，常用技能的名字才能完整露在 frontmatter 里。另一条是**被外部脚本硬编码路径引用的技能必须留直连**：像我家里电脑有一条定时任务直接调用了 `~/.codex/skills/ethan-seo-growth/scripts/run-daily.sh`，迁入 Magpie 后把它设为 `direct`，软链接路径保持原样，定时任务才不会断。

## RTK 钩子：交给 Magpie 统一看管，别自己重复加

日常跑 Coding Agent，最费 Token 的往往不是写代码，而是执行一条测试、构建或 `git` 命令后吐出来几千行终端输出。我两台电脑都在用 [RTK](https://rtk-ai.app/) 做命令输出压缩。

这次查了一遍才发现，家里电脑的 RTK 还停留在很老的 `0.50.0`，而且只开了 Codex，Claude Code、Cursor 和 Antigravity 全是关着的。通过 `magpie library rtk` 面板，可以一眼看到每家 Agent 的开关状态和累计省下来的 Token 数，也能直接走 `magpie library rtk upgrade` 和 `magpie library rtk on <agent>` 把两台电脑统一升到 `1.3.0`，把支持的五个 CLI（Claude Code、Codex、Cursor、Copilot、Antigravity）全部打开。

按现在的统计，两台电脑靠 RTK 跑了几万条命令，累计省下了接近一千万级别的 Token，平均每次命令输出压缩在 23% 左右。

这里有一个容易犯的错：不要看到 Magpie 里有自定义 Hooks 功能，就自己再手工加一条 RTK 钩子进去。Magpie 对 RTK 是内置专用管理的，会按各家不同的协议分别调用 RTK 原生安装器。再往通用 Hooks 里手动叠一条，同一条命令就会被双重改写。

## 双机同步、Memory 和刻意留白的隔离

把 Work 整理完之后，我原本以为家里那台 Home 电脑还得重头再来一遍，结果连上去一看，之前配好的 WebDAV 同步已经自动把 Magpie 资源库拉过去了。

目前我开启了 Magpie 每 3 分钟一次的 WebDAV 自动同步，覆盖范围包括：

- 供应商和 API Key、模型路由配置、用量统计；
- 全部 102 个 Skills 和 17+ 个 MCP 配置；
- **Magpie Memory**：我在两台电脑上都开了记忆功能，现在库里已经有三十多条跨会话沉淀下来的记忆卡片，通过 WebDAV 自动按条合并，不用在两台电脑之间重新教一遍自己的习惯。

不过同步并不是越彻底越好，**刻意留白同样重要**。

我两台电脑对 Claude Code 的用法完全不同：家里直接登录自己的 Claude 官方订阅账号，公司则走本机网关。如果把 Claude Code 的登录和模型选择也一起同步，两边来回切一次就会把对方冲掉。

解决办法是在 Magpie 里把 Claude Code 单独排除出登录同步（`signInsExcept: ["claude"]`），再在两台电脑的 Claude Code 菜单里勾选「不把选择同步到其他电脑」。设好之后，Home 安心跑订阅，Work 安心跑网关，但两边的 Skills、MCP 和 Memory 依然保持完全一致。

家里电脑上顺手把独有的 7 个个人技能 `hand-over` 进 Magpie 并推送到 WebDAV，几秒钟后在公司电脑跑一句 `magpie webdav now`，两边立刻对齐到完全相同的 102 个技能。

## 以后换一台新 Mac，怎么十分钟复刻整套环境

这套配置真正让我觉得值回票价的地方，其实是想明白了一件事：以后再买一台新电脑，整个 AI 环境应该怎么装。

以前换新 Mac，装软件本身花不了多久，真正磨人的是把过去一年攒下来的几十个 Skill、十几个 MCP、OAuth 授权、模型配置和个人偏好一点点搬过去。现在把中枢全收进 Magpie 之后，一台全新 Mac 的开箱流程压缩成了三步：

<div class="mp-flow">
  <p class="mp-flow__title">新 Mac 开箱复刻路径：装壳子、拉同步、点三处本机开关</p>
  <div class="mp-flow__grid mp-flow__grid--three">
    <div class="mp-flow__node">
      <span class="mp-flow__kicker">第一步 · 约 10 分钟</span>
      <div class="mp-flow__name">装基础软件和 CLI</div>
      <div class="mp-flow__desc">装 Magpie、T4 Code、Xcode、Ego Lite、RTK 和五个主力命令行工具，先不管任何配置。</div>
    </div>
    <div class="mp-flow__node mp-flow__node--strong">
      <span class="mp-flow__kicker">第二步 · 几十秒</span>
      <div class="mp-flow__name">连上 Magpie WebDAV</div>
      <div class="mp-flow__desc">自动拉回 102 个 Skills、17+ MCP 清单、Magpie Memory、供应商配置和路由策略。</div>
    </div>
    <div class="mp-flow__node">
      <span class="mp-flow__kicker">第三步 · 约 2 分钟</span>
      <div class="mp-flow__name">本机开关与补登授权</div>
      <div class="mp-flow__desc">打开 MCP / Skill Router 和 RTK，单登 Claude Code 并补点 OAuth 授权即可开工。</div>
    </div>
  </div>
</div>

具体到每一项，哪些自动带走、哪些还需要手动点一下，边界也很明确：

- **连上 WebDAV 后自动到位的**：全部 102 个 Skills 及各自的直连/折叠规则、17+ 个 MCP 清单和分发设置、三十多条跨机沉淀的 Magpie Memory、供应商 API Key、模型路由策略、用量统计，以及除 Claude 外的账号登录态。
- **新机上需要手动点开的本机开关**：MCP Router 总开关、Skill Router 总开关，以及运行一次 `magpie library rtk on` 把各家命令压缩钩子挂好。
- **需要单独登录的授权**：被刻意排除同步的 Claude Code（按这台新机的用途独立决定登官方订阅还是接网关），以及 GitHub、Notion、Cloudflare、RevenueCat、Figma 这几个走 OAuth 的远程 MCP，需要在新机浏览器里点一次重新授权。
- **极少数不归 Magpie 管的基础项**：1Password、SSH 密钥、`~/.zshrc`，以及各自本地的 `AGENTS.md` / `CLAUDE.md` 指令文件。如果后面把公共规则也收进 Magpie 统一指令，连指令文件这一小块都能顺手省掉。

而且就算这最后一点零碎配置不归 Magpie 直接管，只要新电脑一装好并接入 T4 Code 的跨设备联动，我就可以直接坐在老电脑前（甚至在手机上）让已有环境的 Agent 远程去操控、排查和配置那台新电脑。这次我整理家里那台 Home Mac，从磁盘摸底、清掉二十多 GB 残留、升级 RTK 到同步 Skills，全程就是从公司电脑和手机上通过 T4 Code 远程遥控干完的，确实省事太多。

装完壳子、连上 WebDAV、点开两个路由开关，一台刚拆封的新电脑就能和主力机保持完全一致的 AI 战斗力，不需要再对着旧电脑逐个翻隐藏目录抄配置。

## 现在还不完美的地方

用了这么久，这套方案肯定也不是满分，有三个小毛病目前还没彻底解决：

1. **外部新装的 Skill 不能自动收编**。现实里不可能所有技能都从 Magpie 界面里装，很多还是通过 `npx skills`、公司内部 CLI 或者用 `skill-creator` 直接建在 `~/.agents/skills/` 或某个 Agent 目录里的。现在这些新技能不会自动进 `skills-hub` 路由，留在 `~/.agents/skills/` 里反而会让 Codex、Cursor 和 `agy` 绕过路由直接扫出来，只能偶尔手动跑一下 `magpie library skill hand-over` 收编。如果以后 Magpie 能支持监听外部目录自动发现、一键接管，并配一套默认分发 Agent 规则，日常维护就真省心了。
2. **本机开关和 OAuth 仍要逐台点一遍**。像前面新机流程里提到的，MCP / Skill Router 总开关和远程 MCP 的 OAuth 授权目前都跟着单台机器走。两台电脑还好，以后机器再多起来还是略显繁琐。
3. **直连和折叠的界面入口还不够直观**。单条 Skill 设 `direct` 在命令行里一句话就能切，但在 UI 列表里一眼看不太出哪些是直连、哪些是折叠的。

至于 Magpie 里的「统一全局指令」功能，我现在还空着，暂时没强行填满。等后面哪天觉得在 Claude、Codex 和 Antigravity 里重复维护浏览器规则、模型委派规则太烦了，再把公共部分收进去也不迟。

## 一点感受

这两天把两台电脑从头理到尾，前前后后清出了几十个 GB 的空间，也把五个主力 CLI 的技能列表压回了十几条。以前装一堆 Agent 工具总有一种越用越重、配置到处漏风的感觉，现在所有能力都收在 Magpie 一层，每个客户端轻装上阵，换设备也不用再焦虑。

如果你也在多台电脑之间同时用好几个 Coding Agent，而且目前只拿 Magpie 当模型中转站，真的可以试试把它的 MCP Router、Skill Router、RTK 管理和 WebDAV 同步用起来。先从清理断链和重复副本开始，把最常用的十来个技能留直连，其余全收进路由，跑两天你就能感觉到差别。
