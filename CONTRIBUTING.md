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

If a change is not backward-compatible, append `!` before the colon and include a `BREAKING CHANGE:` footer explaining the impact and migration steps:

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

### Module exports

When a module exposes only one function, export it directly so that `require()` returns the function itself:

```js
module.exports = getFile
```

When a module exposes multiple members, export them as a frozen object to prevent the caller from accidentally adding, deleting or replacing members:

```js
module.exports = Object.freeze({ add, remove, listFiles, get })
```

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
