# LanDropFlash

[English](../../README.md) | 中文

LanDropFlash 是一个局域网（LAN）文件传输工具。它在一台设备上运行一个很小的
Node.js 服务，并在网页中提供界面：同一网络的其他设备用浏览器打开该页面，即可
上传、预览和下载文件。不需要账号、客户端，也不需要构建步骤。

它支持一次选择或拖入多个文件，按上传者分组列出，并就地预览文本、图片、音频和
视频。文本文件可以编辑，也可以以当前上传者身份另存为副本（Fork）。完整行为见
[功能说明](feature.md)。

## 运行

需要 [Node.js](https://nodejs.org/) 20.6 或更高版本，以及 [pnpm](https://pnpm.io/) 12。

```sh
pnpm install
pnpm start
```

服务默认监听 `0.0.0.0:53127`，并在终端打印地址。在本机打开
`http://localhost:53127`；同一网络的其他设备打开 `http://<设备地址>:53127`。

配置位于 [`.env`](../../.env)：端口、绑定地址、上传大小上限、ffprobe 与 ffmpeg 路径
以及日志级别。每个变量的说明都写在文件里。

`ffprobe` 与 `ffmpeg` 是可选的。它们让页面能区分音频、封面与视频，并提取封面。
没有它们时，上传和下载仍然可用，媒体文件保留通用类型。

## 注意

- 上传的文件保存在内存中；重启服务会清空全部文件。
- 服务没有认证。任何能访问该端口的设备都可以上传、下载或删除文件，且
  **Delete all** 不需要确认。请只在可信网络中使用，或设置 `HOST=127.0.0.1`
  仅限本机访问。

## 文档

- [功能说明](feature.md)：页面能做什么
- [HTTP 接口](interface.md)：端点、状态码与负载
- [架构](architecture.md)：分层、模块图与前端
- [目录树](../tree.md)：由 `git ls-files` 生成
- [贡献指南](CONTRIBUTING.md)：提交规范、代码风格与开发配置
- [English documentation](../en_gb/architecture.md)

## 许可证

LanDropFlash 以 Apache 许可证 2.0 版发布。全文见
[COPYING](../../COPYING)。
