# 学习与日常待办清单

一个使用原生网页技术制作的待办小工具，用来管理学习目标和日常事务。

![桌面端预览](./docs/screenshots/desktop.png)

<img src="./docs/screenshots/mobile.png" width="320" alt="手机端预览">

## 功能

- 新增学习或日常任务，并设置低、中、高优先级和可选截止日期
- 标记完成、恢复和删除任务
- 按标题搜索，并与全部、未完成、已完成、学习、日常筛选组合使用
- 自动统计总任务、未完成、已完成和完成率
- 为超过截止日期的未完成任务显示逾期提示
- 在当前浏览器自动保存任务数据
- 支持保存浅色或深色主题偏好
- 适配手机与电脑浏览器，统计区域在手机上自动变为两列

## 本地运行

需要安装 Node.js 20 或更高版本来运行测试；打开网页则只需要浏览器。

1. 在项目文件夹中运行：

   ```powershell
   python -m http.server 4173 --bind 127.0.0.1
   ```

2. 在浏览器打开 `http://127.0.0.1:4173/`。

3. 运行自动测试：

   ```powershell
   npm test
   ```

## 技术栈

- HTML5
- CSS3（响应式布局、CSS 变量和深色主题）
- 原生 JavaScript ES Modules
- 浏览器 localStorage
- Node.js 内置测试运行器

## 数据说明

任务只保存在当前浏览器中。手机和电脑都可以打开这个网页，但两台设备的任务数据不会自动同步；清除浏览器的网站数据后，任务也会被清除。

## 项目结构

```text
index.html              页面结构
style.css               页面样式
src/task-store.js       任务数据与本地保存
src/app.js              页面交互
tests/                  自动测试与浏览器验收清单
docs/screenshots/       项目预览图片
docs/项目记录.md         开发过程和面试讲解记录
```

## 发布到 GitHub Pages

在线演示：[打开学习与日常待办清单](https://nza5.github.io/study-daily-todo/)

本项目通过 GitHub Pages 从 `main` 分支的 `/(root)` 文件夹发布。
