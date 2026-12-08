# CONTRIBUTING

## Commit Convention

This project follows the [Conventional Commits](https://www.conventionalcommits.org/)
message format, but uses a project-specific type list: `security` and `defect`
replace the conventional `fix` type. Every commit message must start with the
following structure:

```text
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

### Breaking changes

If a change is not backward-compatible, append `!` before the colon and include a `BREAKING CHANGE:` footer explaining
the impact and migration steps:

```text
feat(api)!: rename the upload response field

BREAKING CHANGE: The upload response field `id` has been renamed to
`fileId`. Update clients to read `fileId` instead of `id`.
```

## Code Style

- **Indentation**: 4 spaces for `.cjs` and `.js` files; JSON, YAML and Markdown
  use 2 spaces.
- **Semicolons**: removed (following `js/ts.format.semicolons`: `remove`).
- **Increment**: use `i++` and `i--` as standalone statements instead of
  `+= 1` / `-= 1`.
- **Formatting**: run `pnpm format` to write Prettier formatting and
  `pnpm format:check` to verify it. Markdown prose and tables are formatted, but
  fenced code blocks are left as written.
- **Tables**: Prettier aligns columns by Unicode width, counting ambiguous-width
  characters such as `—`, `–` and curly quotes as one column even though many
  fonts render them two. Use plain punctuation such as `:` or `-` in cells.
- **Spelling**: run `pnpm spellcheck`; project words live in the dictionaries
  under [`.cspell/`](./.cspell/), configured by [`.cspell.json`](./.cspell.json).
- **Comments**: must be written in **British English (en-GB)**.
- **Trailing newline**: every text file must end with a newline.
- **Line width**: Markdown lines must not exceed 140 characters.

#### Spelling dictionaries

`pnpm spellcheck` reads [`.cspell.json`](./.cspell.json), which sets `en-GB` and registers four word
lists. Add a word to the list that matches its purpose, one word per line:

| File                     | Use                                                                        |
| ------------------------ | -------------------------------------------------------------------------- |
| `.cspell/project.txt`    | Project, product and content-type names, e.g. `LanDropFlash`, `AudioImage` |
| `.cspell/technology.txt` | Third-party tools, libraries and technical vocabulary                      |
| `.cspell/terms.txt`      | Ordinary words missing from the `en-GB` dictionary                         |
| `.cspell/test-data.txt`  | Fixed strings used by tests, such as fixture identifiers                   |

Prefer fixing a real typo or rewording to adding a common English word. `terms.txt` is for dictionary
gaps only, and `test-data.txt` is only for values that tests need verbatim. Generated files, the
lockfile and the licence texts are excluded through `ignorePaths`.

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

Use the template in [`LICENSE-HEADER`](./LICENSE-HEADER) as the reference, and
copy its wording exactly. The full licence text is in [`COPYING`](./COPYING).

### Module exports

When a module exposes only one function, export it directly so that `require()` returns the function itself:

```js
module.exports = getFile
```

When a module exposes multiple members, export them as a frozen object to prevent the caller from accidentally adding,
deleting or replacing members:

```js
module.exports = Object.freeze({ add, remove, list, get })
```

Inside a multi-member module, method names must not repeat what the module name already says:
`store.list()` rather than `store.listFiles()`, `upload.add()` rather than `upload.addFile()`.

## File List Refresh

The page polls `GET /api/files` every 1000 ms. A route that writes to the store
only has to make the change; the next poll of every open page picks it up.

- **Keep the transport in the controller.** `dao/` and `logic/` must not know
  that a page is watching the list.
- **Test the result, not a notification.** After a write, assert that
  `GET /api/files` contains or omits the affected file, as the controller tests
  do.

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
