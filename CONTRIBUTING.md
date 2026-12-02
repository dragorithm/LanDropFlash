# CONTRIBUTING

## Commit Convention

This project uses [Conventional Commits](https://www.conventionalcommits.org/).  
Every commit message must start with the following structure:

```text
<type>(<scope>): <description>
```

- `scope` is optional and indicates the affected module, e.g. `upload` or `api`
- `description` is a short summary of the change

| Type       | Usage                                |
| ---------- | ------------------------------------ |
| `feat`     | A new feature                        |
| `fix`      | A bug fix                            |
| `perf`     | A performance improvement            |
| `docs`     | Documentation changes                |
| `refactor` | Code refactoring                     |
| `test`     | Adding or updating tests             |
| `chore`    | Dependency / configuration / tooling |

**Language constraint**: commit messages must be written in **British English (en-GB)**.

Examples:

```text
feat(upload): support uploading multiple files
fix(upload): allow empty files to be uploaded
docs(api): add an example response for the upload endpoint
chore: update the pnpm version
```

### Breaking changes

If a change is not backward-compatible, append `!` before the colon and include a `BREAKING CHANGE:` footer explaining
the impact and migration steps:

```text
feat(api)!: rename the upload response field

BREAKING CHANGE: The upload response field `id` has been renamed to
`fileId`. Update clients to read `fileId` instead of `id`.
```

## Code Style

- **Indentation**: 4 spaces for `.cjs` and `.js` files.
- **Semicolons**: removed (following `js/ts.format.semicolons`: `remove`).
- **Comments**: must be written in **British English (en-GB)**.
- **Trailing newline**: every text file must end with an empty line.
- **Line width**: Markdown lines must not exceed 140 characters.

### Licence headers

**Every JavaScript source file must carry the Apache-2.0 licence header** — this
applies to `.cjs` and `.js` files, including the tests under `test/`. The header
must be the first thing in the file, ahead of any statement such as
`require()` or `'use strict'`:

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

Use the template in [`LICENSE-HEADER`](./LICENSE-HEADER) as the reference. Writing
the header by hand or letting the tool generate it are both fine, as long as the
wording matches that template. The full licence text is in [`COPYING`](./COPYING).
`license-check-and-add` (a dev dependency) fills in
missing headers according to [`license-checker-config.json`](./license-checker-config.json):

```bash
pnpm exec license-check-and-add add     # insert missing headers
pnpm exec license-check-and-add check   # verify, exits non-zero on failure
```

### Module exports

When a module exposes only one function, export it directly so that `require()` returns the function itself:

```js
module.exports = getFile
```

When a module exposes multiple members, export them as a frozen object to prevent the caller from accidentally adding,
deleting or replacing members:

```js
module.exports = Object.freeze({ add, remove, listFiles, get })
```

## Change Broadcasts

The web page never polls. It holds one `EventSource` open on `GET /api/events`
and redraws the list only when the server says it has changed:

> **Every route that writes to the store must call `events.broadcast()` once the
> write has succeeded.** A write without a broadcast leaves every open page
> showing stale data until someone reloads it by hand.

```js
const events = require('../events.cjs')

const remove = (req, res) => {
    const ok = removeFile(name, uploader, errors)
    if (!ok) {
        res.status(404).json({ error: errors.join('; ') })
        return
    }
    events.broadcast()          // after the store changed, before the reply
    res.status(204).end()
}
```

Call it **after** the write succeeds and **before** the response is sent, so a
failed write never announces a change. `broadcast()` is fire-and-forget: it
sends no payload, never reads the store and cannot fail.

### Why the broadcast is needed

The server is the only place that knows the file list changed, and HTTP gives
the browser no way to notice on its own. Without a notification there are only
two alternatives, and both are worse:

| Alternative                                | Problem                                                                             |
| ------------------------------------------ | ----------------------------------------------------------------------------------- |
| The page polls `GET /api/files` on a timer | Wasted requests when nothing changes, and a visible delay before a new file appears |
| The page refetches after its own upload    | Helps only the uploader; everyone else keeps a stale list                           |

A server push fixes both: nobody asks while nothing changes, and every open page
learns within a round trip. `events.cjs` is a registry of open streams, not a
watcher of the store — it cannot detect a change by itself. The write site is
the only code that knows a write just happened, which is why the call belongs
there. Keep it in the **controller**: a controller knows both that the write
succeeded and that HTTP is involved, while `logic/` must not know about the
socket and `dao/` must not know about the transport.

Two smaller rules follow from this:

- **No cross-layer broadcast.** Do not call `events.broadcast()` from `dao/` or
  `logic/`; return success to the controller and announce it there.
- **Test the notification.** A new write route needs a test that connects to
  `GET /api/events` and expects an `event: files` frame, as
  [`test/controller/events.test.cjs`](./test/controller/events.test.cjs) does.

## Development Setup

1. Ensure [Node.js](https://nodejs.org/) and [pnpm](https://pnpm.io/) are installed.
2. Clone the repository and install dependencies:

   ```bash
   git clone <repo-url>
   cd LanDropFlash
   pnpm install
   ```

## Pull Requests

- Keep changes focused and limited to a single purpose.
- Ensure commit messages follow the convention above.
- Update relevant documentation (under `docs/`) when changing behaviour.

See [docs/en_gb/architecture.md](./docs/en_gb/architecture.md) for the project architecture overview.
