# LanDropFlash — Agent Guide

## Before You Start

> Read [`CONTRIBUTING.md`](./CONTRIBUTING.md) first — it defines the commit convention, code
> style, module export rules, development setup, and pull request guidelines that
> every change must follow.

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
| `index.cjs`   | Entry point: starts the server                         |
| `app.cjs`     | Express application setup                              |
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

## Development Conventions

### Commit Convention

Follow the [Conventional Commits](https://www.conventionalcommits.org/) format,
with the project-specific type list below (`security` and `defect` replace the
conventional `fix` type):

```
<type>(<scope>): <description>
```

- `scope` is optional and indicates the affected module, e.g. `upload` or `api`
- `description` is a short summary of the change

| Type       | Usage                                |
| ---------- | ------------------------------------ |
| `feat`     | A new feature                        |
| `security` | Security fixes and hardening         |
| `defect`   | A defect fix                         |
| `perf`     | A performance improvement            |
| `docs`     | Documentation changes                |
| `refactor` | Code refactoring                     |
| `test`     | Adding or updating tests             |
| `chore`    | Dependency / configuration / tooling |

`security` and `defect` replace the usual `fix` type: use `security` for security fixes and hardening, and `defect` for ordinary bug fixes.

**Language constraint**: commit messages must be written in **British English (en-GB)**.

Examples:

```text
feat(upload): support uploading multiple files
defect(upload): allow empty files to be uploaded
docs(api): add an example response for the upload endpoint
chore: update the pnpm version
```

#### Breaking Changes

If a change is not backward-compatible, append `!` before the colon and include
a `BREAKING CHANGE:` footer explaining the impact and migration steps:

```text
feat(api)!: rename the upload response field

BREAKING CHANGE: The upload response field `id` has been renamed to
`fileId`. Update clients to read `fileId` instead of `id`.
```

### Code Style

- **Indentation**: 4 spaces for `.cjs` and `.js` files; JSON, YAML and Markdown
  use 2 spaces.
- **Semicolons**: removed (following `js/ts.format.semicolons`: `remove`).
- **Increment**: use `i++` and `i--` as standalone statements instead of
  `+= 1` / `-= 1`.
- **Formatting**: run `pnpm format` to write Prettier formatting and
  `pnpm format:check` to verify it. Markdown prose and tables are formatted, but
  fenced code blocks are left as written.
- **Tables**: Prettier counts ambiguous-width characters such as `—`, `–` and
  curly quotes as one column even though many fonts render them two. Use plain
  punctuation such as `:` or `-` in cells.
- **Spelling**: run `pnpm spellcheck`; project words live in the dictionaries
  under [`.cspell/`](./.cspell/).
- **Comments**: must be written in **British English (en-GB)**.
- **Trailing newline**: every text file must end with a newline.
- **Line width**: Markdown lines must not exceed 140 characters.

#### Module Exports

When a module exposes only one function, export it directly so that `require()`
returns the function itself:

```js
module.exports = getFile
```

When a module exposes multiple members, export them as a frozen object to
prevent the caller from accidentally adding, deleting or replacing members:

```js
module.exports = Object.freeze({ add, remove, list, get })
```

Inside a multi-member module, method names must not repeat what the module name
already says: `store.list()` rather than `store.listFiles()`, `upload.add()`
rather than `upload.addFile()`.

### Development Setup

1. Ensure [Node.js](https://nodejs.org/) and [pnpm](https://pnpm.io/) are installed.
2. Clone the repository and install dependencies:

   ```bash
   git clone <repo-url>
   cd LanDropFlash
   pnpm install
   ```

### Running the Project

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

- Keep changes focused and limited to a single purpose.
- Ensure commit messages follow the convention above.
- Update relevant documentation (under `docs/`) when changing behaviour.
- **Do not commit unless the user explicitly asks.** Leave finished changes in
  the working tree so they can be reviewed first.

## Architecture

See [docs/en_gb/architecture.md](./docs/en_gb/architecture.md) for the full
architecture overview.

---

_This file is read by AI coding agents (e.g. DeepSeek Harness) to understand
the project. Keep it in sync with actual project conventions._
