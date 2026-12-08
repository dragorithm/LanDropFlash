# LanDropFlash — Agent Guide

## Before You Start

> Read [`CONTRIBUTING.md`](./CONTRIBUTING.md) first. Commit convention, code
> style, module exports, licence headers, development setup and pull request
> rules live there; this file only adds the project map and agent-specific
> instructions.

## Project Overview

LanDropFlash is a local network (LAN) file sharing application built with
Node.js and Express. It allows devices on the same local network to upload,
download, and share files through a simple web interface.

- **Runtime**: Node.js (CommonJS)
- **Framework**: Express 5
- **Language**: JavaScript
- **Package manager**: pnpm 12
- **Licence**: Apache-2.0

## Key Files

| Path          | Purpose                                                |
| ------------- | ------------------------------------------------------ |
| `README.md`   | Project overview and setup (with Chinese translation)  |
| `index.cjs`   | Entry point: starts the server                         |
| `app.cjs`     | Express application setup                              |
| `config.cjs`  | Validated environment settings                         |
| `logger.cjs`  | Logging utility                                        |
| `algorithm/`  | Stateless helpers (hashing, probing, cover extraction) |
| `structure/`  | Shared file record and type constants                  |
| `dao/`        | Data access layer                                      |
| `controller/` | Route handlers                                         |
| `logic/`      | Business logic                                         |
| `web/`        | Static page served at the site root                    |
| `docs/`       | Documentation                                          |
| `test/`       | Test suites                                            |
| `script/`     | Repository tooling (the directory-tree generator)      |
| `.env`        | Environment variables (port, host, etc.)               |

## Running the Project

```bash
pnpm start        # Start the server
pnpm test         # Run tests (Jest)
pnpm arch         # Redraw docs/arch.svg from the require() graph (madge)
pnpm tree         # Regenerate docs/tree.md after staging new files
pnpm format       # Format code with Prettier
pnpm format:check # Verify formatting without writing
pnpm spellcheck   # Check spelling with the repository CSpell config
```

## Pull Requests

See the pull request rules in [`CONTRIBUTING.md`](./CONTRIBUTING.md).

- **Do not commit unless the user explicitly asks.** Leave finished changes in
  the working tree so they can be reviewed first.

## Architecture

See [docs/en_gb/architecture.md](./docs/en_gb/architecture.md) for the full
architecture overview and [docs/en_gb/feature.md](./docs/en_gb/feature.md) for
the user-facing feature list.

---

_This file is read by AI coding agents (e.g. DeepSeek Harness) to understand
the project. Keep it in sync with actual project conventions._
