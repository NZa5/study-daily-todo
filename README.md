# 学习与日常待办清单

一个使用原生网页技术制作的待办小工具，用来管理学习目标和日常事务。

![桌面端预览](./docs/screenshots/desktop.png)

## 功能

- 新增学习或日常任务
- 标记完成、恢复和删除任务
- 按全部、未完成、已完成、学习、日常筛选
- 在当前浏览器自动保存任务数据
- 适配手机与电脑浏览器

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
- CSS3（响应式布局）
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
```

## 发布到 GitHub Pages

完成 GitHub 上传后，在仓库中进入 **Settings → Pages**，选择 **Deploy from a branch**，然后选择 **main** 分支和 **/(root)** 文件夹。GitHub 生成链接后，把它补充到本节即可。
