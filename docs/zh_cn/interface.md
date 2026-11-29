# Interface

## POST /api/upload

### description

上传文件

### request

Content-Type: `multipart/form-data`

| 字段      | 类型   | 必填 | 说明   |
| --------- | ------ | ---- | ------ |
| file_name | string | yes  | 文件名 |
| uploader  | string | yes  | 上传者 |

```json
{
  "fileName": "photo.png",
  "uploader": "anonymous"
}
```

### response

| 状态码                  | 说明                       |
| ----------------------- | -------------------------- |
| `201 Created`           | 文件上传成功               |
| `400 Bad Request`       | 缺少必填字段或字段格式无效 |
| `413 Content Too Large` | 文件超过大小限制           |


### curl

```bash
curl -X POST 'http://localhost:53127/api/upload' \
  -F 'file=@./photo.png' \
  -F 'file_name=photo.png' \
  -F 'uploader=anonymous'
```
