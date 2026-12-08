# 架构

LanDropFlash 采用严格的三层架构。

## 模块依赖图

下图的节点与连线来自代码中实际的 `require()` 关系，由 madge 生成，而不是手工维护：

![模块依赖图](../arch.svg)

图中不包含 `test/` 与 `web/`：前者不被运行时引入，后者是静态页面，不参与服务端的模块解析。
图中也不包含 `algorithm/hash-worker.cjs` 与 `algorithm/blake3.cjs`：`hash-async.cjs` 通过 `path.join`
拼出工作线程的路径，madge 无法静态跟踪。

修改 `require()` 关系后请重新生成：

```bash
pnpm arch
```

该命令会把 `index.cjs` 通过静态 `require()` 可达的全部模块画到 `docs/arch.svg`，请把生成结果与改动一同提交。

## 层概览

```mermaid
flowchart TD
    Client["用户端（HTTP）"]
    Controller["controller/"]
    Logic["logic/"]
    Dao["dao/"]

    Client --> Controller
    Controller --> Logic
    Logic --> Dao
```

## 调用链

每个 controller 都只调用对应的 logic 模块，logic 再访问 `dao/memory-store.cjs`。

```mermaid
flowchart LR
    CU["controller/upload.cjs<br/>校验输入，发送 HTTP 响应"]
    LU["logic/upload.cjs<br/>编排业务规则"]
    CF["controller/files.cjs<br/>返回按上传者分组的列表"]
    LF["logic/files.cjs"]
    CD["controller/download.cjs<br/>返回文件字节流"]
    LD["logic/download.cjs"]
    CX["controller/delete.cjs<br/>删除文件，返回 204"]
    LX["logic/delete.cjs"]
    CA["controller/delete-all.cjs<br/>删除全部文件，返回 204"]
    LA["logic/delete-all.cjs"]
    A["algorithm/hash-async.cjs<br/>工作线程计算摘要"]
    P["algorithm/ffprobe.cjs<br/>读取媒体流"]
    D["dao/memory-store.cjs<br/>O(1) 键值操作"]

    CU --> LU --> D
    LU -.-> A
    LU -.-> P
    CF --> LF --> D
    CD --> LD --> D
    CX --> LX --> D
    CA --> LA --> D
```

## 层职责

**Controller** — `controller/`<br>
Express 路由处理器。校验输入，调用 logic 层，发送 HTTP 响应。

**Logic** — `logic/`<br>
业务逻辑。调用 dao 层；不直接接触 HTTP 或存储。

**Structure** — `structure/`<br>
不属于任何层的共享数据类型：`File` 记录与 `FileType` 常量。任何层都可以引用。

**Data-access** — `dao/`<br>
内存键值存储，保存来自 [`structure/file.cjs`](../../structure/file.cjs) 的 `File` 记录
（`buffer`、`date` 毫秒时间戳、`type`（默认 `File`）、`hash`、`size`）。
将可读的错误消息推入 `errors` 数组并返回布尔值。

### 各层模块

| 端点                          | Controller                  | Logic                  | DAO 调用    |
| ----------------------------- | --------------------------- | ---------------------- | ----------- |
| `POST /api/upload`            | `controller/upload.cjs`     | `logic/upload.cjs`     | `add`       |
| `GET /api/files`              | `controller/files.cjs`      | `logic/files.cjs`      | `listFiles` |
| `GET /api/download/:u/:name`  | `controller/download.cjs`   | `logic/download.cjs`   | `get`       |
| `GET /api/cover/:u/:name`     | `controller/cover.cjs`      | `logic/cover.cjs`      | `get`       |
| `DELETE /api/delete/:u/:name` | `controller/delete.cjs`     | `logic/delete.cjs`     | `remove`    |
| `DELETE /api/delete/all`      | `controller/delete-all.cjs` | `logic/delete-all.cjs` | `removeAll` |
| 未匹配路径                    | `controller/not-found.cjs`  | 无                     | 无          |

删除路由由 `logic/delete.cjs` 调用 DAO 的 `remove`；批量删除路由由 `logic/delete-all.cjs` 调用 `removeAll`。
未匹配的路径由兜底 controller 处理：`/api` 与 `/api/*` 返回 `{ "error": "Not found" }`，
其余路径返回 `web/404.html`，让错误地址也保持站点外观。
到达应用后处理失败的请求由 `controller/error.cjs` 应答：API 路径返回 JSON `{ "error": "..." }`，
其他路径返回纯文本。multer 与 body-parser 的失败会变成 400、413 或 415，而不是 Express 默认的 HTML 错误页。
上传成功后，controller 会在响应发出之后调用 `fillDetails`；
它通过 [`algorithm/hash-async.cjs`](../../algorithm/hash-async.cjs) 把 BLAKE3 计算交给工作线程（`hash-worker.cjs`），事件循环因此不被占用，算完再把类型、摘要与字节数写入记录。
下一次轮询会把结果带到列表。

## 约束

- **禁止跨层调用**：controller 不得直接 import `dao/` 下的模块；logic 不得直接 import `controller/` 下的模块。
- **错误传递**：dao 层将错误写入传入的 `errors` 数组并返回布尔值，由调用方决定如何处理。
- **共享模块**：[`structure/`](../../structure/)（`File` 记录与 `FileType` 常量）、
  [`logger.cjs`](../../logger.cjs)（日志级别由 `LOG_LEVEL` 控制）与 [`algorithm/`](../../algorithm/)
  （无状态算法函数）不属于任何一层，任何层均可使用。
- **入口**：[`index.cjs`](../../index.cjs) 启动 Express 服务，读取 `PORT` 和 `HOST`；[`app.cjs`](../../app.cjs) 负责创建 app、
  注册路由并读取 `MAX_UPLOAD_MIB`（默认 3096 MiB）。
  配置来自 `.env` 文件（通过 `node --env-file` 加载）。

## 前端

`web/` 是纯静态页面，由 `app.cjs` 通过 `express.static` 挂载在站点根路径，访问 `/` 即返回 `index.html`；页面只通过六个 `/api/*` 端点与服务端交互，不引入任何构建步骤或第三方依赖。

文件列表采用轮询：页面立即请求一次 `GET /api/files`，之后每 1000 毫秒再请求一次并整体重绘。
同一时间只有一个请求在飞，因此慢响应不会用旧列表覆盖新列表；请求失败时保留当前行，下一轮重试。

列表上方有一行排序按钮：Type、Size、Uploader、Date、Name。同一时间只有一个按钮生效，
再次点击当前按钮会回到服务端返回的分组顺序。旁边的方向按钮切换升序/降序；未选择排序键时隐藏，
因为没有比较对象时方向没有意义，常驻一个禁用按钮也只会增加界面噪音。

排序刻意放在浏览器内并保持单键：服务端始终返回原来的分组结果，浏览器只改变展示顺序，
单一排序键让状态明确，再次点击该键是回到原始顺序的唯一入口。排序在轮询重绘后保持，
并按原始位置打破平局。

Upload 按钮打开的选择器支持一次选择多个文件。每个文件作为独立请求发送，并拥有自己的进度行，
因此一个文件失败不会中断其余文件；拖拽到页面的文件走同一条路径。

Upload 与 Download all 之间的 **Editor** 按钮会打开一个类似预览的全窗口文本编辑器。
从顶栏打开时它是空白；从 Text 预览打开时会预填该文件。文件名可留空，
留空时使用当前 Unix 毫秒时间戳作为文件名。
提交时通过普通上传接口以 `text/plain` 发送文本，列表轮询会像处理其他上传一样显示结果。
提交后编辑器保持打开：文本留在原位，文件名留空时会填入实际生成的时间戳，状态显示 `Uploaded`
直到下一次编辑。文本区不做自动换行，左侧行号栏随滚动同步，每个逻辑行一个编号。
Ctrl+Enter 提交，Escape 关闭。

顶部栏还提供 **Download all**：它为列表中的每个文件各触发一次下载，间隔 200 毫秒，
因为浏览器会把每次点击当作一次独立下载，并可能询问用户是否允许多个下载。
旁边的 **Delete all** 通过一次请求删除全部已存文件，不设确认步骤；列表为空时两个按钮都保持禁用。

点击 **Text** 打开带行号的文本视图；点击 **Image** 打开图片。只有浏览器能成功解码探测图时，
Image 单元格才会变成可点击按钮，否则保持普通的 `Image` 文本。**TextImage**（内容为文本的 SVG）
默认打开文本视图，并在顶部保留 Text/Image 两个 tab，可直接切换；切换 tab 会保留当前图片缩放，
打开文件时从 100% 开始，Reset 也会回到 100%。图片视图可用按钮、滚轮或 `+`/`-` 缩放，
放大后可拖拽平移；最大可放到适配视图的 256 倍，放大后按最近邻显示硬像素，不做平滑。

Text 文件的 uploader 与顶栏当前名字一致时，预览栏会显示 **Editor** 按钮。点击后打开全窗口编辑器，
文件名和内容已自动填好；提交会用相同的 uploader 和文件名上传，因此会覆盖原文件。

Audio、AudioImage 与 Multimedia 行会常驻显示播放器：播放/暂停、可编辑的当前时间、总时长和可拖动的进度条。
Multimedia 行用同一个播放条就地播放，但首页不显示画面；视频画面只在预览中出现。预览复用该行的 video 元素，
因此打开和关闭预览前后的播放位置与暂停状态保持一致。
当前时间可以直接输入并跳转；列表重绘时播放器会被复用，下载路由支持字节区间，因此进度条可以真正 seek。
点击 **AudioImage** 会打开单一预览：封面铺满主区域，音频播放器（含进度条）位于顶部栏。
没有 Image/Audio 视图切换。预览复用列表行的 audio 元素，因此打开和关闭前后的播放位置与暂停状态保持一致。

点击 **Multimedia** 会在同一个预览中打开视频。视频本身不带原生控件，顶部栏使用与 AudioImage 相同的
播放器：播放/暂停、可编辑的当前时间和进度条都作用于视频。打开其他文件或关闭预览时，借用的视频会还给列表行并继续播放；
预览自己创建的兜底视频则会停止并丢弃源地址。

Image、AudioImage 与 Multimedia 预览还提供 **Fullscreen** 按钮。它做的是页面视口内全屏，
不调用浏览器 Fullscreen API，因此标签栏和地址栏保持可见，预览只填满页面区域。
进入后主区域去掉内边距并改为黑色背景，画面用 `object-fit: contain` 缩放到视口大小，
不再留下页面底色的边框；顶部栏移出布局。光标移到顶部 72 像素内时，顶部栏以 75% 半透明背景重新出现。
Escape 先退出全屏，再按一次才关闭预览。Text 与 TextImage 预览不显示该按钮。

AudioImage 与 Multimedia 预览还支持键盘操作：Space 播放/暂停，Up / Down 调整 5% 音量，Left 立即后退 3 秒；
Right 短按在松开时前进 3 秒，按住超过 350ms 则改为 3 倍速播放、不跳转，松开后恢复原速。
媒体处于暂停状态时，两种快进都会自动开始播放。
焦点在表单控件内时这些快捷键让位给控件。Space 在媒体预览之外保留按钮的原生激活行为；
在媒体预览内则优先播放/暂停，不会点击当前按钮，因此只在真正冲突的范围内覆盖，而非全局禁用。

**`web/index.html`**<br>
页面结构：常驻的顶部栏（上传者名称、主题切换、Upload、Editor、Download all 与 Delete all）、
排序行和文件列表，以及编辑器和预览两个覆盖层。

**`web/script/`**<br>
前端 ES modules。`main.js` 负责模块装配、列表事件委托、批量操作与轮询；`api.js` 封装
`/api/*` 请求；`list.js` 渲染并排序文件列表、探测图片；`player.js` 构建共享播放控件并管理内联播放器；
`preview.js` 是预览外壳（顶部栏、标签页、快捷键与焦点），`preview/` 存放文本、图片和媒体视图、
共享区域以及媒体按键处理；`zoom.js` 负责图片缩放；`uploads.js` 处理选择文件、拖放与上传进度；
`editor.js` 负责全窗口文本编辑器并把内容作为文本文件上传；`theme.js` 负责昼夜主题，
`helpers.js` 提供转义、格式化、当前上传者名称与状态行。

**`web/styles/`**<br>
按职责拆分的样式表，必须按以下顺序加载：`common.css`（主题变量、页面基线与表单控件基础）、
`files.css`（顶栏、文件列表与状态行）、`player.css`（内联与预览播放器）、`uploads.css`
（上传进度）、`preview.css`（预览对话框）和 `editor.css`（文本编辑器）。404 页只加载 `common.css`。夜间配色参考
VS Code Dark Modern（`#1f1f1f` 背景、`#cccccc` 文字、`#3c3c3c` 描边），按钮悬停时填充绿色。

## 目录树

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

`test/integration` 使用 ffmpeg 生成测试媒体；当 `ffmpeg` 或 `ffprobe` 不在 `PATH` 中时，该套件会自动跳过。

隐藏的点文件（例如 `.cspell/`、`.cspell.json`、`.editorconfig`、`.prettierignore`、`.prettierrc.json`、
`.vscode/`、`.env`、`.gitattributes` 与 `.gitignore`）未出现在树中，因为 `eza` 默认不显示点文件。
它们的作用以及拼写词表的分类见 [`CONTRIBUTING.md`](../../CONTRIBUTING.md)。

## 依赖

版本以 `pnpm-lock.yaml` 为准。`COPYING` 列记录各依赖自身的许可证标识；本项目的协议全文见 [`COPYING`](../../COPYING)，逐文件头部模板见 [`LICENSE-HEADER`](../../LICENSE-HEADER)。

| name             | version | COPYING           | FOSS                    |
| ---------------- | ------- | ----------------- | ----------------------- |
| `blake3-wasm-rs` | 0.6.7   | MIT 或 Apache-2.0 | 是                      |
| `express`        | 5.3.0   | MIT               | 是                      |
| `istextorbinary` | 9.5.0   | Artistic-2.0      | 是                      |
| `multer`         | 2.5.0   | MIT               | 是                      |
| `jest`           | 30.5.2  | MIT               | 是（含 CC-BY-4.0 数据） |
| `madge`          | 8.0.0   | MIT               | 是（含 MPL-2.0）        |
| `prettier`       | 3.10.2  | MIT               | 是                      |
| `cspell`         | 9.8.0   | MIT               | 是                      |

`mime-types` 不在表中：[`logic/upload.cjs`](../../logic/upload.cjs) 通过 `createRequire`
从 Express 自身的依赖中解析它，因此无需加入 `package.json`。

`ffprobe` 是外部运行时工具，不是 npm 依赖：它需要在 `PATH` 中，或用 `FFPROBE_PATH`
指定路径；缺失时媒体检测回退为 `File`。

`ffmpeg` 也是外部运行时工具，仅用于提取 AudioImage 预览的封面。它需要在 `PATH` 中，
或用 `FFMPEG_PATH` 指定路径；缺失时封面接口返回 404，音频播放仍然可用。

上表是 `package.json` 中的直接依赖。`FOSS` 列表示该包的**整棵依赖树**是否只使用自由/开源许可，即不含专有许可证的包。
八项均为「是」：`istextorbinary` 的树全部是 Artistic-2.0，`jest` 的树里包含 `caniuse-lite` 的 CC-BY-4.0 数据许可，
`madge` 的树里包含 MPL-2.0（OSI 认可的弱 copyleft），两者仍属自由/开源许可。
其中 `jest`、`madge`、`prettier` 与 `cspell` 仅用于开发，其余四项在运行时使用。

传递依赖里有两个预编译的原生二进制，都由 `jest` 引入：`@parcel/watcher-linux-x64-glibc` 与 `@unrs/resolver-binding-linux-x64-gnu`。
`@parcel/watcher` 本身带有安装脚本（用于挑出对应平台的二进制），
因此 [`pnpm-workspace.yaml`](../../pnpm-workspace.yaml) 显式允许它运行；否则全新 `pnpm install` 会因 `ERR_PNPM_IGNORED_BUILDS` 失败。
这类平台限定包的名称随操作系统变化，不要在代码中直接引用。
