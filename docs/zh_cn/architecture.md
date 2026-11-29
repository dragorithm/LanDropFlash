# 架构

LanDropFlash 采用严格的三层架构.

## 层概览

```mermaid
flowchart TD
    Client["用户端 (HTTP)"]
    Controller["controller/"]
    Logic["logic/"]
    Dao["dao/"]

    Client --> Controller
    Controller --> Logic
    Logic --> Dao
```

## 调用链

```mermaid
flowchart LR
    C["controller/upload.cjs<br/>校验输入, 发送 HTTP 响应"]
    L["logic/upload.cjs<br/>编排业务规则"]
    D["dao/memory-store.cjs<br/>O(1) 键值操作"]

    C --> L --> D
```

## 层职责

| 层 | 目录 | 职责 |
|---|---|---|
| Controller | `controller/` | Express 路由处理器.校验输入,调用 logic 层,发送 HTTP 响应. |
| Logic | `logic/` | 业务逻辑.调用 dao 层;不直接接触 HTTP 或存储. |
| Data-access | `dao/` | 内存键值存储.将可读的错误消息推入 `errors` 数组并返回布尔值. |

## 约束

- **禁止跨层调用**: controller 不得直接 import `dao/` 下的模块;logic 不得直接 import `controller/` 下的模块.
- **错误传递**: `dao` 层将错误写入传入的 `errors` 数组并返回布尔值,由调用方决定如何处理.
- **日志**: [`logger.cjs`](../../logger.cjs) 是共享工具,任何层均可用.
- **入口**: [`index.cjs`](../../index.cjs) 启动 Express 服务,配置来自 `.env` 文件(通过 `node --env-file` 加载).

## 目录树

```text
$ eza -T -I '.git|node_modules|pnpm-lock.yaml'
.
├── app.cjs
├── CONTRIBUTING.md
├── controller
│   └── upload.cjs
├── COPYING
├── dao
│   └── memory-store.cjs
├── docs
│   ├── en_gb
│   │   ├── architecture.md
│   │   └── interface.md
│   └── zh_cn
│       ├── architecture.md
│       ├── CONTRIBUTING.md
│       └── interface.md
├── index.cjs
├── logger.cjs
├── logic
│   └── upload.cjs
├── package.json
└── test
    ├── controller
    │   └── upload.test.cjs
    ├── dao
    │   └── memory-store.test.cjs
    └── logic
        └── upload.test.cjs
```
