# 接口文档

## POST /api/upload

### 说明

上传文件

### 请求

Content-Type：`multipart/form-data`

| 字段      | 类型           | 必填 | 说明       |
| --------- | -------------- | ---- | ---------- |
| file      | file（二进制） | 是   | 上传的文件 |
| file_name | string         | 是   | 文件名     |
| uploader  | string         | 是   | 上传者     |

请求体示例（JSON 格式参考）：

```json
{
  "file_name": "photo.png",
  "uploader": "anonymous"
}
```

### 响应

| 状态码                  | 说明                                       |
| ----------------------- | ------------------------------------------ |
| `201 Created`           | 文件上传成功                               |
| `400 Bad Request`       | 缺少必填字段或字段格式无效                 |
| `413 Content Too Large` | 文件超过允许的最大大小（`MAX_UPLOAD_MIB`） |

所有失败响应都是带 `error` 字段的 `application/json`。multipart 或 JSON 请求体格式错误时返回
`400 Bad Request`；文件超过上限时返回 `413 Content Too Large`。

### 示例

```bash
curl -X POST 'http://localhost:53127/api/upload' \
  -F 'file=@./photo.png' \
  -F 'file_name=photo.png' \
  -F 'uploader=anonymous'
```

---

## GET /api/files

### 说明

获取已上传的文件列表，按上传者分组。

### 请求

无需查询参数或请求体。

### 响应

Content-Type：`application/json`

| 状态码   | 说明             |
| -------- | ---------------- |
| `200 OK` | 成功返回文件列表 |

响应对象以上传者名称为键，值为该上传者的文件对象数组。没有上传记录时返回 `{}`。

| 字段   | 类型   | 必有 | 说明                                                                                  |
| ------ | ------ | ---- | ------------------------------------------------------------------------------------- |
| `name` | string | 是   | 文件名                                                                                |
| `date` | number | 是   | 上传时间，Unix 毫秒时间戳                                                             |
| `type` | string | 是   | 内容类型：`File`、`Text`、`Image`、`TextImage`、`Audio`、`AudioImage` 或 `Multimedia` |
| `hash` | string | 否   | BLAKE3 摘要，64 位小写十六进制                                                        |
| `size` | number | 否   | 文件字节数                                                                            |

`type` 初始为 `File`：文件名对应 `image/*` 媒体类型时更新为 `Image`，字节内容像文本时更新为 `Text`。
文件名为 `.svg`（不区分大小写）且内容是文本时归为 `TextImage`，因为它既可以按文本读取，也可以按图片显示。
文件名对应 `audio/*` 或 `video/*` 时，会用 ffprobe 检查真实流：存在真正的视频轨时是 `Multimedia`，
音频文件的唯一图像流是内嵌封面时是 `AudioImage`，没有图像流的音频是 `Audio`；无法读取时保持 `File`。
`hash` 与 `size` 也异步计算，因此刚上传的文件可能暂时只有 `name`、`date` 和默认的 `type`，完成后的下一次轮询会更新列表。

```json
{
  "anonymous": [
    {
      "name": "photo.png",
      "date": 1795961424857,
      "type": "File",
      "hash": "6437b3ac38465133ffb63b75273a8db548c558465d79db03fd359c6cd5bd9d85",
      "size": 12345
    }
  ],
  "dragon": [
    {
      "name": "report.pdf",
      "date": 1795961424857,
      "type": "File",
      "hash": "e5fb50ba8ea1fcffb7d9877ede5e78f73ecd1c7572e5b4e898ffae236cc996b1",
      "size": 6789
    }
  ]
}
```

### 示例

```bash
curl -i 'http://localhost:53127/api/files'
```

---

## GET /api/download/{uploader}/{name}

### 说明

从指定上传者下载文件。文件名在每个上传者范围内唯一。

### 请求

无需查询参数或请求体。

| 字段     | 位置 | 类型   | 必填 | 说明       |
| -------- | ---- | ------ | ---- | ---------- |
| uploader | 路径 | string | 是   | 上传者名称 |
| name     | 路径 | string | 是   | 文件名     |

`uploader` 是 `GET /api/files` 返回的分组键，`name` 是该组中的一个文件名。构造 URL 时需分别对每个路径参数进行 URL 编码。

### 响应

| 状态码                      | 说明                     |
| --------------------------- | ------------------------ |
| `200 OK`                    | 返回文件内容             |
| `206 Partial Content`       | 返回请求的字节区间       |
| `400 Bad Request`           | 路径参数无效             |
| `404 Not Found`             | 指定的上传者下没有该文件 |
| `416 Range Not Satisfiable` | 区间超出文件范围         |

响应体为原始文件字节流。`Content-Type` 设置为文件的媒体类型，未知时使用 `application/octet-stream`。`Content-Disposition` 设置为 `attachment`，并包含原始文件名。

响应会声明 `Accept-Ranges: bytes`。单段 `Range: bytes=start-end`（或 `bytes=-suffix`）请求返回
`206 Partial Content` 与 `Content-Range`；超出文件范围的区间返回 `416`，并带 `Content-Range: bytes */<size>`。

### 示例

```bash
curl --fail --output photo.png \
  'http://localhost:53127/api/download/anonymous/photo.png'
```

---

## GET /api/cover/{uploader}/{name}

### 说明

以 JPEG 返回 AudioImage 文件的内嵌封面。首次请求会提取并缓存，之后的请求复用缓存结果或缓存失败状态。

### 请求

无需查询参数或请求体。

| 字段     | 位置 | 类型   | 必填 | 说明       |
| -------- | ---- | ------ | ---- | ---------- |
| uploader | 路径 | string | 是   | 上传者名称 |
| name     | 路径 | string | 是   | 文件名     |

`uploader` 与 `name` 指向 `GET /api/files` 中列出的文件。构造 URL 时需分别对每个路径参数进行 URL 编码。

### 响应

| 状态码          | 说明                                    |
| --------------- | --------------------------------------- |
| `200 OK`        | 返回封面图片                            |
| `404 Not Found` | 文件不存在、不是 AudioImage，或提取失败 |

`Content-Type` 为 `image/jpeg`。封面在请求时通过 ffmpeg 提取；没有内嵌封面的文件返回 `404 Not Found`。

### 示例

```bash
curl --fail --output cover.jpg \
  'http://localhost:53127/api/cover/anonymous/song.mp3'
```

---

## DELETE /api/delete/{uploader}/{name}

### 说明

删除指定上传者下的文件。文件名在每个上传者范围内唯一。

### 请求

无需查询参数或请求体。

| 字段     | 位置 | 类型   | 必填 | 说明       |
| -------- | ---- | ------ | ---- | ---------- |
| uploader | 路径 | string | 是   | 上传者名称 |
| name     | 路径 | string | 是   | 文件名     |

构造 URL 时需分别对每个路径参数进行 URL 编码。

### 响应

| 状态码            | 说明                     |
| ----------------- | ------------------------ |
| `204 No Content`  | 删除成功，无响应体       |
| `400 Bad Request` | 路径参数无效             |
| `404 Not Found`   | 指定的上传者下没有该文件 |

下一次轮询会反映删除结果。

### 示例

```bash
curl -X DELETE 'http://localhost:53127/api/delete/anonymous/photo.png'
```

---

## DELETE /api/delete/all

### 说明

删除所有已存文件，不区分上传者。该操作幂等：存储为空时调用同样成功。

### 请求

无需路径参数、查询参数或请求体。

### 响应

| 状态码           | 说明               |
| ---------------- | ------------------ |
| `204 No Content` | 全部删除，无响应体 |

下一次轮询会反映删除结果。

### 示例

```bash
curl -X DELETE 'http://localhost:53127/api/delete/all'
```
