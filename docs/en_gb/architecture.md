# Architecture

LanDropFlash follows a strict three-layer architecture.

## Layer overview

```mermaid
flowchart TD
    Client["Client (HTTP)"]
    Controller["controller/"]
    Logic["logic/"]
    Dao["dao/"]

    Client --> Controller
    Controller --> Logic
    Logic --> Dao
```

## Call chain

```mermaid
flowchart LR
    C["controller/upload.cjs<br/>validates input, sends HTTP response"]
    L["logic/upload.cjs<br/>orchestrates business rules"]
    D["dao/memory-store.cjs<br/>O(1) key-value operations"]

    C --> L --> D
```

## Layer responsibilities

| Layer | Directory | Role |
|-------|-----------|------|
| Controller | `controller/` | Express route handlers. Validates input, calls the logic layer, and sends HTTP responses. |
| Logic | `logic/` | Business logic. Calls the data-access layer; never touches HTTP or storage directly. |
| Data-access | `dao/` | In-memory key-value store. Pushes human-readable error messages into an `errors` array and returns a boolean. |

## Rules

- **No cross-layer calls**: a controller must never import from `dao/`; a logic module must never import from `controller/`.
- **Error passing**: the `dao` layer writes errors into the supplied `errors` array and returns a boolean. The caller decides how to handle them.
- **Logger**: [`logger.cjs`](../../logger.cjs) is a shared utility — any layer may import it.
- **Entry point**: [`index.cjs`](../../index.cjs) boots the Express server. Configuration comes from the `.env` file (loaded via `node --env-file`).

## Directory tree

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
