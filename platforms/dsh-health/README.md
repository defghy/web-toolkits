# DSH Health 插件

这是 DeepSeek Harness 的 Health 插件，包名为 `@local/dsh-health`，按 DSH `0.2.2-rc.5` 的 bundle 格式编写。在左侧栏打开「Health」，点击「测试弹窗」会弹出「DSH 插件运行成功！」。按钮和弹窗文案跟随 DSH 的中英文设置。

## 本地安装

1. 打开 DSH 的「插件」，选择「添加插件」并安装第三方插件。
2. 输入 `platforms/dsh-health` 的绝对路径（其中包含 `package.json`）。在 Windows Desktop 中，从 Windows 盘符路径安装，例如 `D:\dev\dsh-health`。源码在 WSL 时，先把插件目录复制到 Windows 盘。
3. 安装完成后点击「立即启用」，也可以在「已安装插件」中启用「Health」。如果 DSH 提示需要重启，重启后再试。
4. 在侧边栏打开「Health」，点击「测试弹窗」并确认提示内容。要移除插件，可以在「插件」页卸载它。

这个 bundle 直接使用 DSH 提供的 React 运行时，可以直接安装源码目录。

### 安装时报 `cannot resolve profile bundle`

通过 `\\wsl.localhost\…` 安装时，Windows pnpm 生成的目录联接可能无法读取插件的 `package.json`。把插件目录复制到 Windows 盘，再从带盘符的路径重新安装。DSH 会链接到这个目录，后续开发时把新的文件同步到该目录即可。

## 文件说明

- `package.json` 声明 bundle 补丁、Host 入口和浏览器入口。
- `cordis.patch.yml` 向 DSH 注册 `dsh-health` 插件行。
- `index.js` 提供 Host 入口，按钮交互由浏览器端处理。
- `client.js` 通过 `sidebar.panellist` 和 `main` 注册导航入口和面板，按钮调用 `window.alert()`。
- `locale/` 和 `icon.svg` 提供插件管理页的本地化信息及图标。

开发时直接修改 `client.js`。修改后重启 DSH Host 并重新打开界面，以便重新加载本地插件代码。

参考 [DSH bundle 文档](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.2-rc.5/packages/preset/agent-preset/skills/dsh-doc/references/host-plugin.md)和 [DSH UI 插件文档](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.2-rc.5/packages/preset/agent-preset/skills/dsh-doc/references/ui-plugin.md)。
