# Architecture

LanDropFlash follows a strict three-layer architecture.

## Module graph

The nodes and edges below come from the `require()` calls in the code. madge
generates the file, so the diagram cannot drift from the source:

![Module graph](../arch.svg)

`test/` and `web/` are absent: the first is never loaded at run time, and the
second is a static page that takes no part in the server's module resolution.
`algorithm/hash-worker.cjs` and `algorithm/blake3.cjs` are absent as well:
`hash-async.cjs` starts the worker through a `path.join` path, which madge
cannot follow statically.

Regenerate it after changing any `require()` relation:

```bash
pnpm arch
```

The command draws every module that static `require()` calls reach from
`index.cjs` into `docs/arch.svg`. Commit the regenerated file with the change.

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

Each controller calls only its matching logic module, which then calls
`dao/memory-store.cjs`.

```mermaid
flowchart LR
    CU["controller/upload.cjs<br/>validates input, sends HTTP response"]
    LU["logic/upload.cjs<br/>orchestrates business rules"]
    CF["controller/files.cjs<br/>returns files grouped by uploader"]
    LF["logic/files.cjs"]
    CD["controller/download.cjs<br/>returns raw file bytes"]
    LD["logic/download.cjs"]
    CX["controller/delete.cjs<br/>deletes a file, answers 204"]
    LX["logic/delete.cjs"]
    CA["controller/delete-all.cjs<br/>deletes every file, answers 204"]
    LA["logic/delete-all.cjs"]
    A["algorithm/hash-async.cjs<br/>hashes on a worker thread"]
    P["algorithm/ffprobe.cjs<br/>reads media streams"]
    D["dao/memory-store.cjs<br/>O(1) key-value operations"]

    CU --> LU --> D
    LU -.-> A
    LU -.-> P
    CF --> LF --> D
    CD --> LD --> D
    CX --> LX --> D
    CA --> LA --> D
```

## Layer responsibilities

**Controller** — `controller/`<br>
Express route handlers. Validates input, calls the logic layer, and sends HTTP responses.

**Logic** — `logic/`<br>
Business logic. Calls the data-access layer; never touches HTTP or storage directly.

**Structure** — `structure/`<br>
Shared data types that no layer owns: the `File` record and the `FileType`
constants. Any layer may import them.

**Data-access** — `dao/`<br>
In-memory key-value store holding `File` records from
[`structure/file.cjs`](../../structure/file.cjs) (`buffer`, `date` as epoch
milliseconds, `type` (default `File`), `hash`, `size`). Pushes human-readable
error messages into an `errors` array and returns a boolean.

### Modules per layer

| Endpoint                      | Controller                  | Logic                  | DAO call    |
| ----------------------------- | --------------------------- | ---------------------- | ----------- |
| `POST /api/upload`            | `controller/upload.cjs`     | `logic/upload.cjs`     | `add`       |
| `GET /api/files`              | `controller/files.cjs`      | `logic/files.cjs`      | `listFiles` |
| `GET /api/download/:u/:name`  | `controller/download.cjs`   | `logic/download.cjs`   | `get`       |
| `GET /api/cover/:u/:name`     | `controller/cover.cjs`      | `logic/cover.cjs`      | `get`       |
| `DELETE /api/delete/:u/:name` | `controller/delete.cjs`     | `logic/delete.cjs`     | `remove`    |
| `DELETE /api/delete/all`      | `controller/delete-all.cjs` | `logic/delete-all.cjs` | `removeAll` |
| Unmatched paths               | `controller/not-found.cjs`  | none                   | none        |

The delete route calls the DAO's `remove` through `logic/delete.cjs`; the bulk
route calls `removeAll` through `logic/delete-all.cjs`. Unmatched paths end at
the catch-all controller: `/api` and `/api/*` get `{ "error": "Not found" }`,
everything else gets `web/404.html`, so a wrong URL keeps the look of the site.

Requests that reach the app but fail are answered by `controller/error.cjs`:
API paths get a JSON `{ "error": "..." }` body, other paths get plain text.
Multer and body-parser failures become 400, 413 or 415 instead of Express's
default HTML error page.

After a successful upload the controller defers a `fillDetails` call with
`setImmediate`, once the response is sent, and writes the BLAKE3 digest, byte
count and content kind into the record. The next poll brings those details to
the list.

## Rules

- **No cross-layer calls**: a controller must never import from `dao/`; a logic module must never import from `controller/`.
- **Error passing**: the `dao` layer writes errors into the supplied `errors` array and returns a boolean. The caller
  decides how to handle them.
- **Shared modules**: [`structure/`](../../structure/) (the `File` record and
  `FileType` constants), [`logger.cjs`](../../logger.cjs) (log level controlled
  by `LOG_LEVEL`) and [`algorithm/`](../../algorithm/) (stateless algorithm
  functions) belong to no layer; any layer may import them.
- **Entry point**: [`index.cjs`](../../index.cjs) boots the Express server and reads `PORT` and `HOST`.
  [`app.cjs`](../../app.cjs) creates the app, registers the routes and reads `MAX_UPLOAD_MIB` (default 3096 MiB).
  Configuration comes from the `.env` file (loaded via `node --env-file`).

## Front end

`web/` is a static page served by `app.cjs` through `express.static` at the site
root, so `/` returns `index.html`. It talks to the server only through the six
`/api/*` endpoints and needs no build step or third-party dependency.

The file list is polled: the page fetches `GET /api/files` immediately and then
again every 1000 ms, and redraws from each response. Only one request runs at a
time, so a slow response cannot draw an older list over a newer one; a failed
poll keeps the current rows and the next attempt retries.

Above the list, a sort row offers Type, Size, Uploader, Date and Name. Only one
key can be active; clicking the active button again returns to the server's
grouped order. A direction button toggles ascending and descending; it is
hidden until a key is active because a direction has no meaning without a
comparison, and a permanently disabled button would only add noise.

The design is deliberately client-side and single-key: the server keeps its
grouped response, the browser only changes presentation order, and one active
key keeps the state unambiguous. Clicking it again is the only route back to
the original order. Sorting survives polling redraws and keeps the original
position as the tie-breaker.

The Upload button opens a picker that accepts one or more files. Every selected
file is sent as its own request and gets its own progress row, so one failure
does not stop the rest; files dropped on the page take the same path.

The **Editor** button between Upload and Download all opens a full-window text
editor styled like the preview. Opened from the top bar it starts blank; opened
from a Text preview it is prefilled with that file. The name field is optional,
and a blank name uses the current Unix timestamp in milliseconds. Submit sends
the textarea through the normal upload endpoint as `text/plain`, so the list
poll shows the result like any other upload. Submitting keeps the editor open:
the text stays in place, a blank name is filled with the timestamp that was
generated, and the status shows `Uploaded` until the next edit. The textarea
does not soft-wrap and keeps a synced line-number gutter, one number per logical
line. Ctrl+Enter submits and Escape closes the editor.

The top bar also carries **Download all**. It starts one download per listed
file, spaced 200 ms apart, because browsers treat each click as a separate
download and may still ask the user to allow more than one. The button stays
disabled while the list is empty.

Next to it, **Delete all** removes every stored file in one request, with no
confirmation step, and is disabled while the list is empty.

Clicking **Text** opens the numbered text view. Clicking **Image** opens the
picture; an image cell only becomes clickable after the browser has decoded a
probe, so a file it cannot display keeps its plain `Image` label. A
**TextImage** (a text SVG) opens on the text view and keeps Text/Image tabs in
the bar, so the same file can be read or rendered without closing it. Switching
tabs keeps the current image zoom; opening a file starts at 100%, and Reset
returns to it. The image view
zooms with the buttons, the wheel or `+`/`-`, and pans by dragging. It can
be enlarged up to 256x the fitted view, and once magnified the browser shows
hard pixel blocks instead of smoothing them.

A Text file whose uploader matches the name currently in the top bar gets an
**Editor** button in the preview bar. It opens the full-window editor with the
file name and content already filled in; submitting overwrites that file,
because the upload endpoint uses the same uploader and name.

Audio, AudioImage and Multimedia rows carry an always-visible player with
play/pause, an editable current-time field, total time and a seek bar. A
Multimedia row uses the same bar to play the file in place, but the home page
never shows a picture; the video view belongs to the preview. The preview
borrows the row's video element, so its position and pause state survive
opening and closing the dialog. Players are reused across list redraws, so
playback continues while the list refreshes, and the
download route serves byte ranges so the bar can seek. Clicking an
**AudioImage** label opens a single preview: the cover fills the stage and the
audio player, including its seek bar, sits in the bar. There is no Image/Audio
view switch. The preview borrows the row's audio element, so playback position
and pause state carry over when it opens and after it closes.

Clicking a **Multimedia** label opens the video in the same dialog. The video
itself has no native controls; the same transport controls as AudioImage sit in
the bar, so play/pause, the editable current time and the seek bar drive the
video. Opening another file or closing the dialog hands a borrowed video back
to its row, so playback carries on there; a preview-owned fallback video is
stopped and discarded.

Image, AudioImage and Multimedia previews also have a **Fullscreen** button.
It is viewport fullscreen, not the browser's Fullscreen API: browser tabs and
the address bar stay visible while the dialog fills the page area. The stage
drops its padding and turns black, and the picture scales to the viewport with
`object-fit: contain`, so no page-coloured frame is left. The bar slides out of
the layout; moving the pointer into the top 72 pixels brings it back with a
semi-transparent background (75% opacity). Escape leaves fullscreen first and
closes the dialog on the next press. Text and TextImage previews do not show
the button.

AudioImage and Multimedia previews also take keyboard shortcuts: Space toggles
play/pause, Up and Down change the volume by 5%, and Left seeks back 3 seconds
immediately. A short tap on Right seeks forward 3 seconds when it is released,
while holding Right past 350 ms switches to 3x playback without seeking and
releasing restores the old rate. Either forward action resumes playback when
the media was paused. The shortcuts yield to a focused form control. Outside
these previews Space keeps its native button activation; inside them it toggles
playback instead of pressing the focused button, so the override is scoped to
the place where the shortcut would actually conflict.

**`web/index.html`**<br>
Page structure: the always-visible top bar (uploader name, theme toggle, Upload,
Editor, Download all and Delete all), the sort row and the file list, plus the
editor and preview overlays.

**`web/script/`**<br>
Front-end ES modules. `main.js` wires the modules, delegates list clicks, runs
the bulk actions and polls; `api.js` wraps the `/api/*` requests; `list.js`
renders and sorts the file list and probes images; `player.js` builds the shared
transport controls and owns the inline players; `preview.js` is the dialog shell
(bar, tabs, shortcuts and focus), while `preview/` holds the text, image and
media views, their shared regions and the media key handler; `zoom.js`
implements image zoom; `uploads.js` handles the picker, drag and drop and upload
progress; `editor.js` owns the full-window text editor and submits its contents
as a text file; `theme.js` owns the day/night theme and `helpers.js` holds
escaping, formatting, the current uploader name and the status line.

**`web/styles/`**<br>
Stylesheets split by responsibility, loaded in this order: `common.css` (theme
variables, page shell and form-control base), `files.css` (top bar, file list and
status line), `player.css` (inline and preview players), `uploads.css` (upload
progress), `preview.css` (preview dialog) and `editor.css` (text editor). The 404 page loads only `common.css`. The
night palette follows VS Code Dark Modern (`#1f1f1f` background, `#cccccc` text,
`#3c3c3c` borders), buttons fill green on hover.

## Directory tree

```text
$ eza -T -I '.git|node_modules|pnpm-lock.yaml'
.
├── AGENT.md
├── algorithm
│   ├── blake3.cjs
│   ├── cover.cjs
│   ├── ffprobe.cjs
│   ├── hash-async.cjs
│   └── hash-worker.cjs
├── app.cjs
├── CONTRIBUTING.md
├── controller
│   ├── cover.cjs
│   ├── delete-all.cjs
│   ├── delete.cjs
│   ├── download.cjs
│   ├── error.cjs
│   ├── files.cjs
│   ├── not-found.cjs
│   └── upload.cjs
├── COPYING
├── dao
│   └── memory-store.cjs
├── docs
│   ├── arch.svg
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
│   ├── cover.cjs
│   ├── delete-all.cjs
│   ├── delete.cjs
│   ├── download.cjs
│   ├── files.cjs
│   └── upload.cjs
├── package.json
├── pnpm-workspace.yaml
├── structure
│   ├── file-type.cjs
│   └── file.cjs
├── test
│   ├── algorithm
│   │   ├── blake3.test.cjs
│   │   ├── ffprobe.test.cjs
│   │   └── hash-async.test.cjs
│   ├── controller
│   │   ├── cover.test.cjs
│   │   ├── delete-all.test.cjs
│   │   ├── delete.test.cjs
│   │   ├── download.test.cjs
│   │   ├── errors.test.cjs
│   │   ├── files.test.cjs
│   │   ├── helpers.cjs
│   │   ├── not-found.test.cjs
│   │   └── upload.test.cjs
│   ├── dao
│   │   └── memory-store.test.cjs
│   ├── integration
│   │   └── media-formats.test.cjs
│   ├── logic
│   │   ├── delete-all.test.cjs
│   │   ├── delete.test.cjs
│   │   ├── download.test.cjs
│   │   ├── files.test.cjs
│   │   └── upload.test.cjs
│   └── structure
│       └── file-type.test.cjs
└── web
    ├── 404.html
    ├── index.html
    ├── script
    │   ├── api.js
    │   ├── editor.js
    │   ├── helpers.js
    │   ├── list.js
    │   ├── main.js
    │   ├── player.js
    │   ├── preview
    │   │   ├── image.js
    │   │   ├── keys.js
    │   │   ├── media.js
    │   │   ├── regions.js
    │   │   └── text.js
    │   ├── preview.js
    │   ├── theme.js
    │   ├── uploads.js
    │   └── zoom.js
    └── styles
        ├── common.css
        ├── editor.css
        ├── files.css
        ├── player.css
        ├── preview.css
        └── uploads.css
```

The `test/integration` suite builds its media fixtures with ffmpeg and skips
itself when ffmpeg or ffprobe is not on `PATH`.

Hidden dotfiles such as `.cspell/`, `.cspell.json`, `.editorconfig`, `.prettierignore`,
`.prettierrc.json`, `.vscode/`, `.env`, `.gitattributes` and `.gitignore` are omitted because
`eza` hides them by default. Their purpose and the spelling word categories are described in
[`CONTRIBUTING.md`](../../CONTRIBUTING.md).

## Dependencies

Versions follow `pnpm-lock.yaml`. The `COPYING` column holds each dependency's
own licence identifier; this project's licence text is in [`COPYING`](../../COPYING)
and the per-file header template in [`LICENSE-HEADER`](../../LICENSE-HEADER).

| name             | version | COPYING           | FOSS                        |
| ---------------- | ------- | ----------------- | --------------------------- |
| `blake3-wasm-rs` | 0.6.7   | MIT or Apache-2.0 | yes                         |
| `express`        | 5.3.0   | MIT               | yes                         |
| `istextorbinary` | 9.5.0   | Artistic-2.0      | yes                         |
| `multer`         | 2.5.0   | MIT               | yes                         |
| `jest`           | 30.5.2  | MIT               | yes (CC-BY-4.0 data inside) |
| `madge`          | 8.0.0   | MIT               | yes (MPL-2.0 inside)        |
| `prettier`       | 3.10.2  | MIT               | yes                         |
| `cspell`         | 9.8.0   | MIT               | yes                         |

`mime-types` is not listed: [`logic/upload.cjs`](../../logic/upload.cjs) resolves it
through Express's own dependency with `createRequire`, so it needs no entry in
`package.json`.

`ffprobe` is an external runtime tool, not an npm dependency. It must be on
`PATH`, or `FFPROBE_PATH` must point at it; without it media detection falls
back to `File`.

`ffmpeg` is another external runtime tool, used only to extract cover art for
AudioImage previews. It must be on `PATH`, or `FFMPEG_PATH` must point at it;
without it the cover endpoint returns 404 while audio playback still works.

The table lists the direct dependencies from `package.json`. `FOSS` says whether
the package's whole dependency tree uses only free/open-source licences, that is,
it contains no proprietary package. All eight are `yes`: the `istextorbinary` tree is entirely Artistic-2.0, and the `jest` tree carries the
CC-BY-4.0 data licence of `caniuse-lite` and the `madge` tree carries MPL-2.0, an
OSI-approved weak copyleft; both still count as free/open. `jest`, `madge`,
`prettier` and `cspell` are development-only; the other four are used at run time.

Two prebuilt native binaries arrive through the dependency tree, both via `jest`:
`@parcel/watcher-linux-x64-glibc` and `@unrs/resolver-binding-linux-x64-gnu`. `@parcel/watcher` itself ships an install
script (it picks the binary for the
current platform), which is why [`pnpm-workspace.yaml`](../../pnpm-workspace.yaml)
explicitly allows it to run; without that, a fresh `pnpm install` fails with
`ERR_PNPM_IGNORED_BUILDS`. Such platform-specific package names change per
operating system, so never reference them from code.
