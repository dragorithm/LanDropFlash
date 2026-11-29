# CONTRIBUTING

## 提交规范

本项目使用 Conventional Commits, 提交消息的首行格式如下:

```text
<type>(<scope>): <description>
```

- `scope` 可省略, 用于标明受影响的模块, 例如 `upload` 或 `api`
- `description` 简要说明本次改动

| 类型       | 用途                         |
| ---------- | ---------------------------- |
| `feat`     | 新增功能                     |
| `fix`      | 修复问题                     |
| `docs`     | 更新文档                     |
| `refactor` | 重构代码                     |
| `test`     | 新增或修改测试               |
| `chore`    | 更新依赖, 项目配置等维护工作 |

约束: 提交语言使用英式英语

示例:

```text
feat(upload): support uploading multiple files
fix(upload): allow empty files to be uploaded
docs(api): add an example response for the upload endpoint
chore: update the pnpm version
```

如果改动不向后兼容, 在冒号前加 `!`, 并在 `BREAKING CHANGE:` 页脚说明影响和迁移方式

```text
feat(api)!: rename the upload response field

BREAKING CHANGE: The upload response field `id` has been renamed to
`fileId`. Update clients to read `fileId` instead of `id`. 上传响应中的 id 改为 fileId, 客户端需更新字段读取逻辑
```

## 代码风格

- **缩进**: `.cjs` 和 `.js` 文件使用 4 个空格
- **分号**: 移除 (遵循 `js/ts.format.semicolons`: `remove`)
- **注释**: 必须使用英式英语
- **标点**: 中文文档使用英文标点, 末尾不加句号
- **尾行**: 每个文本文件必须以空行结尾

### 模块导出

模块只公开一个函数时, 直接导出该函数, 让调用方通过 `require()` 取得函数本身:

```js
module.exports = getFile
```

模块公开多个成员时, 用冻结对象统一导出, 防止调用方意外添加, 删除或替换导出成员:

```js
module.exports = Object.freeze({ add, remove, listFiles, get })
```

## 开发环境

1. 确保已安装 [Node.js](https://nodejs.org/) 和 [pnpm](https://pnpm.io/)
2. 克隆仓库并安装依赖:

   ```bash
   git clone <repo-url>
   cd LanDropFlash
   pnpm install
   ```

## 拉取请求

- 保持改动聚焦且单一用途
- 确保提交消息遵循上述约定
- 修改行为时同步更新 `docs/` 下的相关文档

架构概览请见 [docs/zh_cn/architecture.md](./zh_cn/architecture.md)
