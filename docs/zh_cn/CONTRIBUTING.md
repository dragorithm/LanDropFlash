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

## 变更广播

网页不做轮询。它保持一条 `GET /api/events` 的 `EventSource` 连接，只在服务端说"变了"时才重绘列表：

> **任何写入存储的路由，都必须在写入成功后调用 `events.broadcast()`。**
> 写入却不广播，所有已打开的页面都会一直显示旧数据，直到有人手动刷新。

```js
const events = require('../events.cjs')

const remove = (req, res) => {
    const ok = removeFile(name, uploader, errors)
    if (!ok) {
        res.status(404).json({ error: errors.join('; ') })
        return
    }
    events.broadcast()          // 存储已变更，响应之前广播
    res.status(204).end()
}
```

调用位置应在**写入成功之后、发送响应之前**，这样写入失败时不会误报变更。`broadcast()` 发完即忘：不携带数据，不读取存储，也不会失败。

### 为什么需要广播

服务端是唯一知道文件列表发生变化的地方，而 HTTP 没有办法让浏览器自己察觉这一点。若不推送，只有两种选择，且都更差：

| 替代方案                      | 问题                                               |
| ----------------------------- | -------------------------------------------------- |
| 页面定时轮询 `GET /api/files` | 没有变化时也在浪费请求，并且新文件要等下一轮才出现 |
| 页面只在自己上传后重新拉取    | 只对上传者有效，其他人看到的仍是旧列表             |

服务端推送同时解决这两点：没变化时无人发问，每个打开的页面在一个往返内就能得知变更。`events.cjs` 只是"打开的连接"的登记表，并不监视存储，它自己无法发现变更；写入存储的那段代码才是唯一知道"刚刚写过"的地方，所以调用要放在那里。
并且应放在 **controller**：
controller 既知道写入成功，也知道涉及 HTTP，
而 `logic/` 不该知道 socket，`dao/` 不该知道传输层。

由此还有两条小规则：

- **禁止跨层广播**：不要在 `dao/` 或 `logic/` 里调用 `events.broadcast()`，应把成功结果返回给 controller，由它广播。
- **为通知写测试**：新增写路由时需要一条连接 `GET /api/events` 并断言收到 `event: files` 的测试，
  写法参照 [`test/controller/events.test.cjs`](../../test/controller/events.test.cjs)。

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
