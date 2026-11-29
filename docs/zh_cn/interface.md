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
  "fileName": "photo.png",
  "uploader": "anonymous"
}
```

### 响应

| 状态码                  | 说明                                       |
| ----------------------- | ------------------------------------------ |
| `201 Created`           | 文件上传成功                               |
| `400 Bad Request`       | 缺少必填字段或字段格式无效                 |
| `413 Content Too Large` | 文件超过允许的最大大小（`MAX_UPLOAD_MIB`） |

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

响应对象以实际的上传者名称为键，以该上传者的文件名数组为值。没有上传记录时返回 `{}`。

```json
{
  "anonymous": ["photo.png", "notes.txt"],
  "dragon": ["report.pdf"]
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

| 状态码            | 说明                     |
| ----------------- | ------------------------ |
| `200 OK`          | 返回文件内容             |
| `400 Bad Request` | 路径参数无效             |
| `404 Not Found`   | 指定的上传者下没有该文件 |

响应体为原始文件字节流。`Content-Type` 设置为文件的媒体类型，未知时使用 `application/octet-stream`。`Content-Disposition` 设置为 `attachment`，并包含原始文件名。

### 示例

```bash
curl --fail --output photo.png \
  'http://localhost:53127/api/download/anonymous/photo.png'
```
