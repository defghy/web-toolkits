# 用 DSH Health 插件实现「资源管理台」——可行性调研

> 调研对象：一个带界面的资源管理产品（GitHub PAT 绑定、跨设备拉取、上传资源、更新资源、资源列表及详情）。
> 调研目标：判断能否用 DeepSeek Harness（下称 DSH）插件实现，以及怎么实现、卡点在哪。
> 调研基线为本机 Windows Desktop `0.2.2-rc.5`。已核对安装包和对应源码。安装、选目录及私有库读写仍需在开发验证中实测。

---

## 0. 结论摘要

**可以用一个 DSH bundle 实现。** 首版面向 Windows Desktop，使用 GitHub REST 拉取文件并提交变更，插件内提供一个可随插件安装和移除的 Skill。

| 部分 | 作用 | DSH 机制 |
|---|---|---|
| Host 插件（Node） | GitHub REST、PAT 保管、文件导入、拉取、提交及归档会话 | Cordis 插件、`ctx.connection` 通用 RPC、Session Controller |
| Client 插件（浏览器） | 侧边栏入口 + 主面板（列表页/详情页）、PAT 输入、上传/更新按钮 | `slots`（`sidebar.panellist` + `main` keyed slot） |
| Skill（md + scripts + references） | “更新资源”时的识别、分类、归档规则 | 随 bundle 交付 1 个 Skill，由 Host 加载时通过 `ctx.skills.register()` 注册，卸载时撤销 |

**跨设备以 GitHub 默认分支为准。** 新机器可绑定已有仓库并下载到本机。任一机器用普通 Git 推送后，其他机器可在插件中点「拉取更新」，同步新增、修改和删除。插件维护本地文件镜像，GitHub 保存提交历史。

**现成 GitHub 集成可供参考。** 官方 Forge 处理 PR 和工作树，Webhook 处理入站事件。社区的 `dsh-github-ops` 提供建库和本地 Git 工具。资源页、同步和归档流程由本 bundle 实现。 [官方 Forge](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.2-rc.5/packages/experimental/forge-bundle/README.zh.md) · [社区 dsh-github-ops](https://github.com/slowhiring/dsh-github-ops)

**工作量预估：** 先做 1–2 天 spike 验证通道，MVP 约 **11–14 人天**（含 spike 与打磨），熟悉 DSH 插件开发后可压缩到 8–10 天。

---

## 1. 调研依据

- 运行环境：`DSH_PROFILE=desktop`，`DSH_INSTALL_DIR=...\app.asar\dsh\node_modules\@deepseek-ai\dsh`，Web GUI `http://127.0.0.1:55769`。
- Windows PATH 未找到 `git.exe`、`gh.exe` 或 `node.exe`。WSL 中的命令可用于开发，Windows Desktop 插件使用 DSH 的宿主运行时。
- 本机 profile 只装了 `@deepseek-ai/dsh-base` 和 `@deepseek-ai/dsh-web-app` 两个 bundle，没有第三方插件。
- 依据的文档/源码（均在安装包内，只读）：
  - `skills/dsh-doc/references/{plugin-development,ui-plugin,practices,user-actions,configuration,packages}.md`
  - `@deepseek-ai/dsh-client-ui-plugin-manager/{README.md,src/client/index.ts}`
  - `@deepseek-ai/dsh-client-ui-layout/README.md`、`@deepseek-ai/dsh-client-ui-sidebar/README.md`
  - `@deepseek-ai/dsh-client-connection/{README.md,src/index.ts,src/rpc-host.ts}`
  - `@deepseek-ai/dsh-typert-protocol/README.md`、`@deepseek-ai/dsh-typert-registry/README.md`
  - `@deepseek-ai/dsh-agent/README.md`、`@deepseek-ai/dsh-skill/README.md`、`@deepseek-ai/dsh-skill-filesystem/README.md`
  - `@deepseek-ai/dsh-credentials-local/README.md`、`@deepseek-ai/dsh-client-file-upload/README.md`
  - `@deepseek-ai/dsh-workspace-changes/README.md`、`@deepseek-ai/dsh-shell-env/README.md`

---

## 2. 现成能力盘点

### 2.1 DSH 插件体系已经给的（直接复用）

| 需求 | 现成机制 | 说明 |
|---|---|---|
| 侧边栏入口 | `sidebar.panellist` | 注册 `{ id, order, label, icon }`，自动出现在左侧导航 |
| 独立主页面（列表/详情） | `main` keyed slot | `{ name: 'main', key: PANEL_ID }`，`ctx.layout.selectPanel(id)` 跳转；Plugins 页就是这么做的 |
| 页面内二级视图 | 页面自己的 React 状态 | 列表 ↔ 详情切换不需要路由框架 |
| UI ↔ Host 调用 | `ctx.connection` 通用 RPC | Host `ctx.connection.rpc.handle()`，Client `ctx.connection.rpc.call()` |
| 密钥保管 | Host 内存，或 Windows 系统凭据库 | 验证版在当前运行期间持有 PAT。若实现跨重启保留，使用系统保护的凭据存储 |
| 目录选择 | Desktop 原生目录选择器 | 从插件页触发选择，再由 Host 复制本机文件。自定义页面接入点在 S0 验证 |
| 拉起 agent 跑 skill | Session Controller 创建会话并发送用户消息 | 创建入口接收 `workspaceId` 或 `cwd`，以用户消息显式调用 `/health-archiver` |
| 注入 skill | `ctx.skills.register()` | 将 bundle 中的 `health-archiver` 注册到当前 DSH profile 的 Skill 目录，注册随 Host 插件生命周期结束 |
| 主题/国际化 | `--dsw-alias-*` token、`ctx.locale` | 必须遵守，否则暗色模式和中文会露馅 |
| 安装分发 | Plugins → Add plugin（本地 bundle） | 在当前 profile 安装和启用 |

### 2.2 GitHub 相关：没有能直接用的

| 包 | 能力 | 为什么不够 |
|---|---|---|
| `@deepseek-ai/dsh-experimental-forge-github` | 通过 `gh` CLI 集成 GitHub PR | 面向代码审阅，资源导入和同步需要另做 |
| `@deepseek-ai/dsh-webhook-github` | 校验并接收 GitHub 入站 webhook | 方向相反，只负责"GitHub → 新建会话" |
| `dsh-github-ops` | 建库、文件操作和本地 Git 工具 | 适合参考 GitHub 能力，资源页和跨设备同步仍需开发 |

结论：GitHub 写操作（建私有库 / 下载仓库 / 提交 / 推送）**必须自己实现**，但都是 `api.github.com` 的标准 REST，工作量可控。

### 2.3 本机环境事实（影响方案选型）

| 事实 | 影响 |
|---|---|
| Windows PATH 未找到 `git`、`gh` | 首版通过 REST 完成同步和提交 |
| Desktop Host 有 Node/Electron 运行时 | 可用 `fetch` 和 Node 文件 API。包内 JS 脚本由 Host 加载 |
| WSL 网络和 Windows Desktop Host 是不同运行环境 | S0 从插件 Host 验证到 `api.github.com` 的网络、代理和认证 |

---

## 3. 需求 → 实现映射（逐条）

| # | 需求 | 实现方式 | 可行性 | 备注 |
|---|---|---|---|---|
| 1 | PAT 输入框 | 面板内 password input → RPC → Host 验证并保管 PAT | ✅ | 校验完成后清空输入框，Host 只回传账号和连接状态 |
| 2 | 引导打开 GitHub 建 PAT 页 | `<a target="_blank">` → `https://github.com/settings/tokens/new?scopes=repo&description=...` | ✅ | 同时给 fine-grained 的入口和所需权限说明 |
| 3 | 校验 PAT | `GET /user` 验证身份，实际建库及读写请求判断仓库权限 | ✅ | 细粒度 PAT 按端点权限和仓库授权范围判断 |
| 4 | 创建 private 仓库 | `POST /user/repos { name, private: true, auto_init: true }` | ✅ | 需处理重名（422） |
| 5 | 绑定已有仓库并拉取到本地 | 输入 `owner/repo`，读取默认分支并下载该提交对应的文件树 | ✅ | 首次同步和「拉取更新」走同一流程，处理新增、修改和删除 |
| 6 | 仓库下建 `raw/`、`users/` | 建两个 `.gitkeep` blob，一次 commit | ✅ | 幂等：已存在就跳过 |
| 7 | 选设备文件夹并导入 `raw/` | Host 递归复制普通文件，保留相对路径，再批量提交 | ✅ | 明确报告同名、超限和不支持的文件，避免静默覆盖 |
| 8 | 提交并推送 | 基于已拉取的 commit 和 tree 创建新提交，以 `force: false` 更新分支 | ✅ | 远端先更新时保留本地待提交内容，提示先拉取并检查冲突 |
| 9 | 「更新资源」按钮跑 skill | RPC 触发 Host：同步仓库 → 绑定工作区的会话显式调用 `/health-archiver` → 收集归档结果 | ⚠️ | 验证按钮发出的会话消息确实显式加载了 Skill |
| 10 | skill 识别/分类/归档 raw 下资源 | `SKILL.md` + `scripts/`（扫描、去重、哈希、抽元数据）+ agent 判断 | ✅ | 建议"脚本做确定性工作，模型只做模糊归类" |
| 11 | 移动/修改仓库文件 | Agent 提供归档清单，Host 校验、展示预览并应用变更 | ✅ | 资源变更和索引使用同一个提交 |
| 12 | 读仓库 JSON 展示列表/详情 | Host 读取本地镜像里的 `.index/index.json` 和 `.index/items/<id>.json` | ✅ | 列表和详情使用最近一次完整同步的版本 |
| 13 | 表格/卡片等可视化 | 纯 React + 主题 token | ✅ | 不要 iframe、不要引 UI 库 |
| 14 | 安装后增加 1 个 Skill，移除插件时一并移除 | 随 bundle 发布 Skill 文件，Host 加载时注册，卸载生效后从目录撤销 | ✅ | 安装、卸载和重装都以 DSH 的 `/` 菜单和新会话实际调用结果验收 |

### 3.1 S0 验证范围

在 Windows Desktop `0.2.2-rc.5` 用最小 bundle 打通面板、RPC、原生目录选择、私有库读写和工作区会话。用一个只返回固定归档结果的 Skill 验证按钮调用，以及安装、卸载、重装的目录变化。然后从另一台机器或测试工作副本推一次新增、修改和删除，在插件中验证拉取。 [Desktop 目录选择](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.2-rc.5/packages/client/ui-directory-picker-native/README.zh.md) · [Session 创建与消息入口](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.2-rc.5/packages/api/session-controller/src/commands.ts)

---

## 4. 推荐架构

```
┌───────────────────────────── 浏览器（Client 插件） ─────────────────────────────┐
│  sidebar.panellist「Health」                                                    │
│  main keyed slot: PANEL_ID                                                      │
│   ├─ 列表页：搜索 / 分类筛选 / 卡片·表格 / 状态徽标                              │
│   ├─ 详情页：字段表 / 预览 / 来源 raw 文件 / 操作记录                            │
│   └─ 头部：PAT 状态 · 拉取更新 · 上传资源 · 更新资源                              │
└───────────────┬─────────────────────────────────────────────────────────────────┘
                │ ctx.connection RPC（JSON）
┌───────────────▼──────────────── Host 插件（Node/Cordis） ───────────────────────┐
│  health 服务                                                               │
│   ├─ Credentials   由 Host 保管 PAT、校验账号和仓库权限                           │
│   ├─ GitHubClient  REST：建库/树/提交/引用/内容，重试与限流                     │
│   ├─ Mirror        工作区内仓库镜像：下载、diff、上传                            │
│   ├─ Files         选目录、拷贝、大小/哈希                                       │
│   ├─ Runner        建会话 → 显式调用 Skill → 收集变更                            │
│   └─ Skill         从 bundle 读取并注册 health-archiver                    │
└───────────────┬─────────────────────────────────────────────────────────────────┘
                │ 文件系统（工作区内）
┌───────────────▼─────────────────────────────────────────────────────────────────┐
│ <workspace>/.health/repo/     仓库镜像（raw/ users/ .index/）                │
└─────────────────────────────────────────────────────────────────────────────────┘
```

### 4.1 工作区与文件夹

- 用户选一个本机目录作为 Workspace，镜像放到其中的 `.health/repo/`。归档会话绑定该 Workspace。
- 「上传资源」另选导入源目录。Host 复制普通文件到仓库的 `raw/`，保留相对路径。导入时跳过并报告符号链接、越界路径和插件自己的镜像目录。
- Agent 读取待处理资源并返回归档清单。Host 校验源路径、目标路径、文件冲突和索引；应用变更时以本次任务的基准提交为准。

### 4.2 页面骨架照抄 Plugins 页

`@deepseek-ai/dsh-client-ui-plugin-manager/src/client/index.ts` 是现成模板：

```ts
// 主面板
yield ctx.slots.inject('main', function* () {
  yield ctx.slots.register({ name: 'main', key: PANEL_ID, locale: NS }, HealthPanel)
  yield ctx.layout.panelInfo.subscribe(...)          // 切走时回列表页
})
// 侧边栏入口（同一个 id 才能联动）
yield ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
  name: 'sidebar.panellist', id: PANEL_ID, order: 0, label: () => t('panel'), locale: NS,
}, HealthIcon))
```

细节规则（来自 `practices.md`，别踩）：

- 不要 `require('@deepseek-ai/dsh-client-ui-primitives')`；按钮/弹窗/表格自己写，CSS 只用 `--dsw-alias-*`。
- 不要 iframe 塞 Host 渲染的 HTML（拿不到主题、语言、暗色切换）。
- 文案走 `ctx.locale`，容器和控件继承主题。
- 资源（定时器、监听）用 `ctx.effect` / `ctx.on` 注册并返回清理函数。

### 4.3 GitHub 层：无 git 的纯 REST 实现

| 动作 | 端点 | 说明 |
|---|---|---|
| 校验身份 | `GET /user` | 验证登录账号。各后续端点负责验证实际访问权限 |
| 创建或绑定私有库 | `POST /user/repos` 或 `GET /repos/{owner}/{repo}` | 创建时设置 `private: true`、`auto_init: true`。绑定旧库时获取默认分支 |
| 拉取 | 分支 ref → commit → tree → 变动的 blob | 首次下载全量，后续按路径和 blob SHA 增量同步 |
| 建目录 | `raw/.gitkeep`、`users/.gitkeep` | 一次 tree + commit |
| 提交 | `POST /git/trees` → `POST /git/commits` → `PATCH /git/refs/heads/{branch}` | 同一基准提供 `base_tree` 和父 commit，更新 ref 时设置 `force: false` |
| 读 JSON | 直接读本地镜像 | 拉取完成后刷新列表和详情，支持离线读取 |

**拉取规则**

1. 记录已同步的 commit SHA。拉取时读取默认分支 HEAD，将本批文件固定到该 commit。新增、修改、重命名和删除都按该版本更新。
2. 先下载并校验，再一起发布镜像和对应的同步标记。网络、路径或文件校验失败时继续使用上一份完整镜像。远端树的 `truncated: true` 用非递归方式逐子树读取。
3. 导入或归档过程中保留待提交变更。同一仓库串行执行拉取和写入。提交前检查远端 HEAD，若已变化则保留本地待提交内容，拉取后重新校验或生成预览。并发发生在检查之后时，由非强制更新 ref 拒绝覆盖。结合 HTTP 状态和响应信息区分冲突、权限和分支规则错误。

**凭据和资源**

- PAT 从输入框一次性提交给 Host，由 Host 使用，避免进入会话历史、日志和普通配置。`ctx.credentials` 的默认文件提供方无法用文件权限隔离同一身份运行的 Agent。验证版可只在 Host 内存中保留 PAT，重启后重新输入。如要求跨重启保留，使用系统保护的凭据存储并实现断开连接清除凭据。 [DSH 凭据说明](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.2-rc.5/packages/credentials/credentials-local/README.zh.md)
- 限制并发、文件数量和单文件大小，按 GitHub 限流信息退避。超过首版支持范围的文件应在导入时说明原因。

[GitHub Git trees](https://docs.github.com/en/rest/git/trees#get-a-tree) · [GitHub 更新 ref](https://docs.github.com/en/rest/git/refs#update-a-reference)

### 4.4 Agent 层：按钮 → 会话 → skill

```
点击「更新资源」
  → RPC updateResources()
  → ① 拉取远端最新（或确认镜像是最新）
  → ② 在仓库所属工作区创建会话，通过用户消息发送：
        /health-archiver 处理 .health/repo/raw 下的资源，
        识别、去重、归档并更新资源索引。
  → ③ Host 校验归档清单，展示移动、修改和索引预览
  → ④ 用户确认后，检查远端基准，打包文件与索引并提交
  → ⑤ 分支更新成功后刷新面板，显示提交链接
```

- 包内 JS 脚本由 Host 运行，负责扫描、哈希和生成索引。Agent 做内容识别和分类，产出有明确结构的归档清单。会话空闲只表示可以检查本次结果，提交前仍要校验清单。

#### Skill 随插件安装和移除

- 在 bundle 内打包 `skills/health-archiver/{SKILL.md,scripts/,references/}`。`SKILL.md` 定义分类规则、目录约定和 JSON 格式，脚本负责扫描、哈希和生成索引。Skill 文件由插件包持有。
- 安装后，Host 插件在 DSH profile 加载时调用一次 `ctx.skills.register()`，将 `health-archiver` 注册为用户可调用的 Skill，并通过 `resourceBase` 指向包内目录。用户可以在 DSH 的 `/` 菜单里找到它，「更新资源」按钮也调用同一个 Skill。
- 移除插件后，Cordis 释放注册并使 Skill 目录缓存失效。卸载生效后，`/` 菜单和新会话的 Skill 目录都移除该条目。若当前 profile 将移除延迟到重启，重启后验收。

[DSH 0.2.2-rc.5 Skill 注册与释放](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.2-rc.5/docs/subsystems/skills.zh.md)

### 4.5 数据展示层

首版使用两份索引文件，由 Host 根据归档清单生成。

```
.index/index.json        # [{ id, title, category, tags, source, updatedAt, cover }]
.index/items/<id>.json   # 详情字段
```

列表页读 `.index/index.json`，详情页读单个 item。索引和文件随同一个提交发布。另一台机器只改了 `raw/` 时，「拉取更新」会拿到新文件，列表内容在归档生成索引后变化。

---

## 5. 关键风险与规避

| 风险 | 影响 | 规避 |
|---|---|---|
| 远端和本地同时改动 | 覆盖远端提交或丢失本地变更 | 固定基准提交，保留待提交内容，使用非强制 ref 更新 |
| PAT 泄露 | 授权范围内的仓库可能受影响 | Host 保管、日志脱敏、断开时清除。通过 GitHub 撤销失效或泄露的 PAT |
| 自定义页面的宿主接口 | 目录选择或会话消息接入返工 | 在 Windows Desktop 用 S0 覆盖真实路径 |
| API 限流 / 大仓库 | 同步慢、失败 | 按 blob 增量同步，并限制并发、文件大小和数量 |
| Windows 路径与编码 | 大小写冲突、中文文件名、长路径、安全范围越界 | 写入前按 Windows 规则检查路径，发现无法映射的文件时报告冲突 |
| Agent 返回不完整结果 | 归档或索引更新不完整 | Host 校验操作清单，用户预览确认后才更新远端 |

---

## 6. MVP 拆分与工作量

| 阶段 | 内容 | 预估 |
|---|---|---|
| S0 Spike | 在当前 Windows Desktop 打通 §3.1 的最小链路，包括选目录、跨设备拉取、推送和 Skill 安装卸载 | 1–2 天 |
| S1 数据面 | 创建或绑定已有仓库、完整镜像切换、增量拉取、列表及详情 | 3 天 |
| S2 写入面 | 建 `raw/`、`users/`、上传拷贝、tree/commit/ref 推送、冲突提示 | 3 天 |
| S3 Agent | 随包 Skill、工作区会话、归档清单校验和预览确认 | 2–3 天 |
| S4 打磨 | 空态/错误态/加载态、暗色、中英文、图标、详情文档、安装验证 | 2–3 天 |

合计暂估 **11–14 人天**（含 spike）。S0 实测后重估，设计稿与真实资源集调参另计。

**验收口径**（建议）：

1. 完成 PAT 绑定后显示 GitHub 账号，可创建私库，也可在第二台机器绑定已有的同一个私库。
2. 选本机目录导入一批普通文件，GitHub 上的提交包含 `raw/` 文件及正确的相对路径。
3. A 机器用普通 Git 推送新增、修改和删除，B 机器点「拉取更新」，本地镜像反映该提交。拉取中途断网时，B 仍可打开上次成功同步的列表和详情。
4. B 生成归档预览后，A 先推一个新提交。B 提交时保留待提交变更，并提示同步后重新检查。
5. 点击「更新资源」，预览归档动作并确认后，同一提交包含归档文件及 `.index/` 变更，页面显示更新结果。
6. 断开 GitHub 会清除插件持有的 PAT。验证配置、日志、会话历史和卸载后的本地存储无明文 PAT。
7. 安装并启用插件后，DSH 的 `/` 菜单新增 1 个 `health-archiver`，可以手动运行，也可以通过「更新资源」调用。移除生效后该 Skill 从菜单消失，新会话无法加载它。重装后只出现 1 条。

---

## 7. 备选方案对比

| 方案 | 优点 | 缺点 | 建议 |
|---|---|---|---|
| **A. 自研 DSH bundle（推荐）** | 体验原生、可离线、agent 深度集成 | 要写 Host + Client + skill | ✅ 主路径 |
| B. 只做 skill + 手工命令行 | 最快 | 没有界面，不满足需求 | 作为 A 的内部实现 |
| C. 接 GitHub MCP server | 支持远端 GitHub 工具，也提供托管服务 | 本机目录选择、镜像同步和资源页仍需实现 | 现阶段由 Host 直接处理仓库操作 |
| D. 独立 Electron/Web 应用 | 不受插件约束 | 用不上 DSH 的会话/skill/主题，重复造轮子 | ❌ |

---

## 8. 建议的下一步

1. **先做 §3.1 S0 验证**。用一个小测试库，先让按钮、文件和 GitHub 提交串起来。
2. 进入 S1 前，用一组真实资源确认 `raw/`、`users/` 和 `.index/` 的内容约定，定下索引字段与归档结果格式。
3. 前端复用 Plugins 页的主面板注册方式，按 §6 验收安装、拉取和卸载。

---

## 9. 追问补充：`git clone` 与"插件里装 gh"

### 9.1 REST 同步和提交

| 做法 | 端点 | 拿到什么 | 适合 |
|---|---|---|---|
| 归档快照 | `GET /repos/{o}/{r}/zipball/{ref}`（或 tarball） | 一份压缩包，**没有 `.git`** | 一次性导入；私有库同样可用 |
| 逐文件快照 | `GET /git/trees/{sha}?recursive=1` + `GET /git/blobs/{sha}` | 每个文件的原始内容（base64） | 要做增量、比对、只拉部分文件 |
| 服务端提交 | `POST /git/trees`（`base_tree`）→ `POST /git/commits` → `PATCH /git/refs/heads/{branch}` | 一个新的 commit，**不需要本地 `.git`** | 提交与推送 |

首版采用逐文件快照和服务端提交。插件内的「拉取更新」读取 GitHub 的默认分支，普通 Git 客户端也能拉取插件创建的提交。

两个坑：
- zipball 返回 **302 到临时签名 URL**（私有库也一样）。规范上跨源重定向会剥离 `Authorization`，但别依赖这个行为；稳妥做法是手动取 `Location` 再匿名下载。
- `trees?recursive=1` 在超过 10 万条或 7 MB 上限时会截断（返回 `truncated: true`）。遇到截断改用非递归方式逐子树读取。 [GitHub Git trees](https://docs.github.com/en/rest/git/trees#get-a-tree)

真 clone（带历史、分支、`git log`）走的是 **git smart HTTP 协议，不是 REST**，必须有 git 实现——见 9.2。

### 9.2 能不能在插件里装 `gh` / `git`：能，但分三档

| 档位 | 做法 | 可行性 | 代价 |
|---|---|---|---|
| ✅ npm 依赖 | bundle 的 `package.json` 声明，`install_bundle` 用 pnpm 装 | 最干净 | 体积；离线装不了 |
| ⚠️ 运行时下载二进制 | Host 插件有用户权限，可把 `gh.exe` 下到插件数据目录 | 技术可行 | 校验/更新/代理/杀软误报/卸载清理全要自己做 |
| ❌ 调包管理器静默装 | `winget install GitHub.cli` / scoop / choco | 不推荐 | 弹 UAC、改系统、难回滚；DSH 的审批只管工具调用，不管插件自己 spawn 的安装器 |

两个具体可用的 npm 包：

- **`isomorphic-git`**：纯 JS 的 git 实现，Node 下直接 `clone / commit / push`，私有库用 `onAuth` 返回 `{ username, password: token }` 即可（[认证文档](https://isomorphic-git.org/docs/en/next/authentication)）。体积小、跨平台、无需管理员。代价是不支持全部 git 特性（子模块、部分 clone 等），超大仓库偏慢。
- **`dugite`**：GitHub Desktop 团队维护的 npm 封装，**安装时下载对应平台的 git 二进制**，Windows 下是 `cmd/git.exe`（[dugite](https://github.com/desktop/dugite)）。等于"插件自带 git"，能力完整。代价是包大（几十 MB）、`postinstall` 要下二进制——DSH 安装对话框有 install-script 审批，用户得点同意；企业网络可能下不动。

首版无需分发 CLI 或 Git 实现。如果以后增加可由其他本地 Git 工具直接打开的工作副本，再评估这些选项。

### 9.3 选型建议

| 方案 | 依赖 | 能力 | 建议 |
|---|---|---|---|
| REST 快照 + Git Data API | 0 | 同步、提交、推送 | **v1 默认** |
| isomorphic-git | npm ~1MB | 真 clone / push / 分支 | 需要历史或分支时升级 |
| dugite | npm + 原生 git | 完整 git | 要直接跑 git 命令时 |
| 系统 git | 用户自装 | 完整 | 只做"检测不到就提示" |

---

## 10. 一句话回答

首版使用一个 DSH bundle。GitHub REST 负责跨设备拉取和提交，Host 负责本机文件操作，单个归档 Skill 随插件安装和卸载。开工先做 Windows Desktop 上的 S0 验证。
