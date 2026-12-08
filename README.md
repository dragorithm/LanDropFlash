# LanDropFlash

English | [中文](docs/zh_cn/README.md)

LanDropFlash is a local network (LAN) file transfer tool. A small Node.js server
runs on one device and serves a web page; every other device on the same network
opens it in a browser to upload, preview and download files. No account, no
client application and no build step are involved.

It accepts several files at once from a picker or a drop anywhere on the page,
lists them grouped by uploader, and previews text, images, audio and video in
place. A text file can be edited, or forked into a copy under the current
uploader. See the [feature list](docs/en_gb/feature.md) for the full behaviour.

## Run

Requires [Node.js](https://nodejs.org/) 20.6 or newer and [pnpm](https://pnpm.io/) 12.

```sh
pnpm install
pnpm start
```

The server listens on `0.0.0.0:53127` and prints its address. Open
`http://localhost:53127` on the same machine, or `http://<device-address>:53127`
from another device on the network.

Settings live in [`.env`](.env): port, bind address, upload limit, ffprobe and
ffmpeg paths, and log level. Each variable is documented in the file.

`ffprobe` and `ffmpeg` are optional. They let the page tell audio, cover art and
video apart, and extract cover art. Without them, uploads and downloads still
work and media keeps a generic type.

## Notes

- Uploaded files are held in memory; restarting the server clears every file.
- There is no authentication. Any device that can reach the port can upload,
  download or delete files, and **Delete all** needs no confirmation. Run it on
  a trusted network, or set `HOST=127.0.0.1` to keep it on one machine.

## Documentation

- [Feature list](docs/en_gb/feature.md): what the page does
- [HTTP interface](docs/en_gb/interface.md): endpoints, status codes and payloads
- [Architecture](docs/en_gb/architecture.md): layers, module graph and front end
- [Directory tree](docs/tree.md): generated from `git ls-files`
- [Contributing](CONTRIBUTING.md): commit convention, code style and setup
- [Agent guide](AGENT.md): project map for AI coding agents
- [中文文档](docs/zh_cn/README.md)

## Licence

LanDropFlash is licensed under the Apache License 2.0. See [COPYING](COPYING) for the full text.
