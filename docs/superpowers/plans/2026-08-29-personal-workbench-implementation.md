# “我的工作台”第三阶段实施计划

## 目标

在保留现有任务和全部待办功能的基础上，把静态待办页面重构为可配置的本地个人工作台。每一步都先补测试或验收基线，再实现最小功能，并保持可以独立提交和回退。

## 实施原则

- 继续使用原生 HTML、CSS 和 JavaScript，不引入前端框架。
- 保留 `study-daily-todo.tasks`，不破坏现有任务。
- 新数据使用 `personal-workbench.*` 存储键并带版本信息。
- 数据逻辑和 DOM 渲染分离，能用 Node.js 自动测试的逻辑不只依赖手动点击。
- 每完成一组功能运行完整测试，不把多个大改动压在一个提交中。
- 所有公开合并和上传操作继续在最终验收后单独确认。

## 任务 1：建立工作台配置模型

涉及文件：

- 新建 `src/dashboard-store.js`
- 新建 `tests/dashboard-store.test.js`

先写失败测试，覆盖：

1. 第一次打开返回默认标题、主题色和四个组件。
2. 保存标题、主题色、组件显隐和尺寸。
3. 上移、下移会改变数组顺序，边界操作不越界。
4. 恢复默认布局不会删除组件内容数据。
5. 缺失组件自动补齐，重复和未知组件被修复或忽略。
6. 未知尺寸回退到组件默认尺寸。
7. localStorage 损坏时回退默认配置。

实现最小 `DashboardStore`，提供读取配置、更新标题、更新主题色、设置显隐、设置尺寸、移动组件和恢复默认布局的方法。

验证：

```powershell
npm test
node --check src/dashboard-store.js
git diff --check
```

建议提交：`feat: add dashboard configuration store`

## 任务 2：建立工作台外壳和组件注册表

涉及文件：

- 新建 `src/widget-registry.js`
- 新建 `src/widgets/todo-widget.js`
- 修改 `index.html`
- 修改 `src/app.js`
- 修改 `style.css`
- 修改 `tests/manual-browser-checklist.md`

实施内容：

1. 将页面标题改为“我的工作台”，显示当前日期。
2. 建立工作台网格和组件通用卡片结构。
3. 建立只包含可信内置组件的注册表。
4. 把现有待办 DOM 行为移动到 `todo-widget.js`，保持功能和存储键不变。
5. `app.js` 根据工作台配置创建可见组件。
6. 暂时为其余三个组件显示明确占位卡片，为后续任务保留稳定接口。

验收基线先写入手动清单，再运行现有 12 项待办回归测试。重点检查重构前后的新增、完成、删除、搜索、筛选、统计、逾期和主题行为一致。

建议提交：`refactor: turn todo app into dashboard shell`

## 任务 3：实现便签组件

涉及文件：

- 新建 `src/widgets/notes-widget.js`
- 新建 `tests/notes-widget.test.js`
- 修改 `src/widget-registry.js`
- 修改 `style.css`

先写失败测试，覆盖便签默认值、保存、重新读取、清空和存储失败。

实现内容：

- 多行便签输入。
- 短暂延迟自动保存。
- 字数显示。
- 清空前确认。
- 刷新后内容恢复。

建议提交：`feat: add notes widget`

## 任务 4：实现快捷链接组件

涉及文件：

- 新建 `src/widgets/links-widget.js`
- 新建 `tests/links-widget.test.js`
- 修改 `src/widget-registry.js`
- 修改 `style.css`

先写失败测试，覆盖：

1. 新增并保存名称、URL 和创建时间。
2. 名称和 URL 去除首尾空格。
3. 拒绝空名称、空 URL、`javascript:`、`data:` 和其他非 HTTP(S) 协议。
4. 编辑链接。
5. 删除链接。
6. 损坏数据回退为空列表。

页面提供新增表单、链接卡片、编辑和删除操作。外部链接使用新标签页和安全的 `rel` 属性。

建议提交：`feat: add quick links widget`

## 任务 5：实现专注计时器组件

涉及文件：

- 新建 `src/widgets/timer-widget.js`
- 新建 `tests/timer-widget.test.js`
- 修改 `src/widget-registry.js`
- 修改 `style.css`

将时间计算写成可传入当前时间的纯逻辑，先测试：

1. 25 分钟和 5 分钟预设。
2. 1 至 180 分钟整数校验。
3. 开始时保存结束时间。
4. 暂停时保存剩余秒数。
5. 继续时根据剩余秒数生成新结束时间。
6. 刷新后根据结束时间恢复。
7. 时间到达零后停止且不出现负数。
8. 重置恢复当前选择的完整时长。

页面按秒刷新显示，但剩余时间始终由结束时间计算，不依赖累计 `setInterval` 次数。

建议提交：`feat: add focus timer widget`

## 任务 6：实现自定义工作台面板

涉及文件：

- 修改 `index.html`
- 修改 `src/app.js`
- 修改 `src/dashboard-store.js`
- 修改 `style.css`
- 扩展 `tests/dashboard-store.test.js`
- 修改 `tests/manual-browser-checklist.md`

功能：

- 修改并保存工作台名称。
- 选择预设主题色。
- 显示、隐藏组件。
- 上移、下移组件。
- 选择小、中、大尺寸。
- 恢复默认布局并确认。

视觉规则：

- 电脑端小、中、大分别占四、八、十二列。
- 平板端减少并排数量。
- 390px 手机端全部单列。
- 全部组件隐藏时显示引导空状态。

无障碍验收：面板标题、按钮名称、焦点进入与返回、Escape 关闭和禁用的边界排序按钮都正确。

建议提交：`feat: add dashboard customization panel`

## 任务 7：迁移主题并实现数据导入导出

涉及文件：

- 新建 `src/backup-service.js`
- 新建 `tests/backup-service.test.js`
- 修改 `src/app.js`
- 修改 `tests/manual-browser-checklist.md`

先写失败测试，覆盖：

1. 没有新主题键时读取并迁移旧主题键。
2. 导出包含格式标识、版本、时间和所有允许的数据。
3. 活跃倒计时不作为跨设备运行状态导出。
4. 正确备份可以完整解析。
5. 错误格式、错误版本、错误组件和危险链接被拒绝。
6. 任一部分失败时不写入任何数据。

页面增加导出按钮、隐藏文件选择框和导入确认流程。导入成功后重新载入工作台；取消或失败时保持原数据。

建议提交：`feat: add workbench backup and restore`

## 任务 8：整体视觉、文档和发布前验收

涉及文件：

- 修改 `README.md`
- 修改 `docs/项目记录.md`
- 修改 `tests/manual-browser-checklist.md`
- 更新 `docs/screenshots/desktop.png`
- 更新 `docs/screenshots/mobile.png`
- 按需要新增工作台截图

文档说明：

- 项目已从待办清单演进为个人工作台。
- 四个组件分别解决什么问题。
- 自定义配置和数据如何保存在浏览器。
- 为什么不同设备不会自动同步。
- 导入文件会覆盖数据，使用前应先导出备份。
- 面试时如何讲组件注册、数据迁移、计时恢复和原子导入。

最终自动验证：

```powershell
npm test
node --check src/app.js
node --check src/dashboard-store.js
node --check src/widget-registry.js
node --check src/backup-service.js
git diff --check
git status --short
```

最终浏览器验证：

1. 使用示例任务、便签、链接和计时器检查四个组件。
2. 检查显示、隐藏、顺序、三档尺寸、标题和主题色持久化。
3. 导出数据，修改内容，再导入并确认恢复。
4. 使用损坏文件确认数据不变化。
5. 检查浅色、深色以及各预设主题色。
6. 检查 1280px、平板和 390px 视口，并目视检查截图。
7. 保留“真实手机点击仍需发布后确认”的验证边界。

建议提交：`docs: document personal workbench release`

## 分支与发布流程

实施时从 `main` 创建独立功能分支和项目内工作树，例如：

```text
branch: feature/personal-workbench
worktree: .worktrees/personal-workbench
```

完成后先在功能分支和合并后的 `main` 分别运行完整验证。最终是否合并、是否重命名仓库、是否上传 GitHub，都由用户再次明确确认。
