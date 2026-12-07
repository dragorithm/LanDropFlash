# 贡献指南

## 提交规范

本项目遵循 Conventional Commits 规范，提交信息首行格式如下：

```text
<type>(<scope>): <description>
```

- `scope`（作用域）可省略，用于标明受影响的模块，例如 `upload` 或 `api`
- `description`（描述）简要说明本次改动的内容

| 类型       | 用途                           |
| ---------- | ------------------------------ |
| `feat`     | 新增功能                       |
| `fix`      | 修复问题                       |
| `perf`     | 性能优化                       |
| `docs`     | 更新文档                       |
| `refactor` | 重构代码                       |
| `test`     | 新增或修改测试                 |
| `chore`    | 更新依赖、项目配置等维护性工作 |

> **注意**：提交信息应使用英式英语书写。

示例：

```text
feat(upload): support uploading multiple files
fix(upload): allow empty files to be uploaded
docs(api): add an example response for the upload endpoint
chore: update the pnpm version
```

如果改动不向后兼容，请在冒号前加 `!`，并在 `BREAKING CHANGE:` 页脚中说明影响范围及迁移方式：

```text
feat(api)!: rename the upload response field

BREAKING CHANGE: The upload response field `id` has been renamed to
`fileId`. Update clients to read `fileId` instead of `id`.
上传响应中的 `id` 已改名为 `fileId`，客户端需更新字段读取逻辑。
```

## 代码风格

- **缩进**：`.cjs` 和 `.js` 文件使用 4 个空格
- **分号**：不写分号（遵循 `js/ts.format.semicolons`: `remove`）
- **注释**：必须使用英式英语书写
- **尾行**：每个文本文件末尾必须有一个空行
- **行宽**：Markdown 的每行不超过 140 个字符

### 许可证头部

**所有 JavaScript 源文件必须包含 Apache-2.0 许可证头部**，包括 `.cjs` 和 `.js`，以及 `test/` 下的测试文件。头部必须是文件的第一段内容，位于 `require()`、`'use strict'` 等任何语句之前：

```js
/**
 * Copyright (C) 2026  dragorithm <205645484+dragorithm@users.noreply.github.com>
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */
```

头部文案以 [`LICENSE-HEADER`](../../LICENSE-HEADER) 中的模板为准，手工复制或由工具生成均可，只要内容与该模板保持一致。
完整协议文本见 [`COPYING`](../../COPYING)。
`license-check-and-add`（项目开发依赖）会依据 [`license-checker-config.json`](../../license-checker-config.json)
自动补齐缺失的头部：

```bash
pnpm exec license-check-and-add add     # 补齐缺失的头部
pnpm exec license-check-and-add check   # 校验，不合规时以非零状态退出
```

### 模块导出

当模块只导出一个函数时，直接导出该函数，让调用方通过 `require()` 获取函数本身：

```js
module.exports = getFile
```

当模块导出多个成员时，用冻结对象统一导出，防止调用方意外添加、删除或替换导出的成员：

```js
module.exports = Object.freeze({ add, remove, listFiles, get })
```

## 文件列表刷新

页面每 1000 毫秒轮询一次 `GET /api/files`。写入存储的路由只需要完成写入，
所有已打开页面的下一次轮询会自动得到变更。

- **传输层留在 controller**：`dao/` 与 `logic/` 不应知道页面的存在。
- **测试结果而不是通知**：写入之后断言 `GET /api/files` 包含或不再包含目标文件，
  参照现有 controller 测试的写法。

## 开发环境

1. 确保已安装 [Node.js](https://nodejs.org/) 和 [pnpm](https://pnpm.io/)。
2. 克隆仓库并安装依赖：

   ```bash
   git clone <repo-url>
   cd LanDropFlash
   pnpm install
   ```

## 拉取请求

- 保持改动范围聚焦，每次只做一件事。
- 确保提交信息遵循上述规范。
- 修改功能行为时，同步更新 `docs/` 下对应的文档。

架构概览请参见 [architecture.md](./architecture.md)。
