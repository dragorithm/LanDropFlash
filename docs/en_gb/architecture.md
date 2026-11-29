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

Each controller module forwards only to its matching logic module, which then
calls `dao/memory-store.cjs`:

```mermaid
flowchart LR
    CU["controller/upload.cjs<br/>validates input, sends HTTP response"]
    LU["logic/upload.cjs<br/>orchestrates business rules"]
    CF["controller/files.cjs<br/>returns files grouped by uploader"]
    LF["logic/files.cjs"]
    CD["controller/download.cjs<br/>returns raw file bytes"]
    LD["logic/download.cjs"]
    D["dao/memory-store.cjs<br/>O(1) key-value operations"]

    CU --> LU --> D
    CF --> LF --> D
    CD --> LD --> D
```

## Layer responsibilities

| Layer       | Directory     | Role                                                                                                          |
| ----------- | ------------- | ------------------------------------------------------------------------------------------------------------- |
| Controller  | `controller/` | Express route handlers. Validates input, calls the logic layer, and sends HTTP responses.                     |
| Logic       | `logic/`      | Business logic. Calls the data-access layer; never touches HTTP or storage directly.                          |
| Data-access | `dao/`        | In-memory key-value store. Pushes human-readable error messages into an `errors` array and returns a boolean. |

### Modules per layer

| Endpoint                     | Controller                | Logic                | DAO call    |
| ---------------------------- | ------------------------- | -------------------- | ----------- |
| `POST /api/upload`           | `controller/upload.cjs`   | `logic/upload.cjs`   | `add`       |
| `GET /api/files`             | `controller/files.cjs`    | `logic/files.cjs`    | `listFiles` |
| `GET /api/download/:u/:name` | `controller/download.cjs` | `logic/download.cjs` | `get`       |

`logic/upload.cjs` also exports `removeFile` (backed by the DAO's `remove`), but
no route currently uses it.

## Rules

- **No cross-layer calls**: a controller must never import from `dao/`; a logic module must never import from `controller/`.
- **Error passing**: the `dao` layer writes errors into the supplied `errors` array and returns a boolean. The caller decides how to handle them.
- **Logger**: [`logger.cjs`](../../logger.cjs) is a shared utility — any layer may import it. The log level is controlled by `LOG_LEVEL`.
- **Entry point**: [`index.cjs`](../../index.cjs) boots the Express server and reads `PORT` and `HOST`. [`app.cjs`](../../app.cjs) creates the app, registers the routes and reads `MAX_UPLOAD_MIB` (default 3096 MiB). Configuration comes from the `.env` file (loaded via `node --env-file`).

## Front end

`web/` is a static page served by `app.cjs` through `express.static` at the site
root, so `/` returns `index.html`. It talks to the server only through the three
`/api/*` endpoints and needs no build step or third-party dependency.

| File             | Responsibility                                                   |
| ---------------- | ---------------------------------------------------------------- |
| `web/index.html` | Page structure: the always-visible tab bar and the file list      |
| `web/render.js`  | Reads the DOM, renders the file list and binds the interactions   |
| `web/network.js` | Wraps requests to `/api/files`, `/api/upload` and `/api/download` |
| `web/style.css`  | Minimal black-and-white styling                                   |

## Directory tree

```text
$ eza -T -I '.git|node_modules|pnpm-lock.yaml'
.
├── app.cjs
├── CONTRIBUTING.md
├── controller
│   ├── download.cjs
│   ├── files.cjs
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
├── LICENSE-HEADER
├── logger.cjs
├── logic
│   ├── download.cjs
│   ├── files.cjs
│   └── upload.cjs
├── package.json
├── test
│   ├── controller
│   │   ├── download.test.cjs
│   │   ├── files.test.cjs
│   │   ├── helpers.cjs
│   │   └── upload.test.cjs
│   ├── dao
│   │   └── memory-store.test.cjs
│   └── logic
│       ├── download.test.cjs
│       ├── files.test.cjs
│       └── upload.test.cjs
└── web
    ├── index.html
    ├── network.js
    ├── render.js
    └── style.css
```
