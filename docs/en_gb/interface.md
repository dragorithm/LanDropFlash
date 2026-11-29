# Interface

## POST /api/upload

### Description

Upload a file.

### Request

Content-Type: `multipart/form-data`

| Field       | Type   | Required | Description         |
| ----------- | ------ | -------- | ------------------- |
| `file_name` | string | yes      | Name of the file    |
| `uploader`  | string | yes      | Uploader identifier |

```json
{
  "fileName": "photo.png",
  "uploader": "anonymous"
}
```

### Response

| Status Code             | Description                             |
| ----------------------- | --------------------------------------- |
| `201 Created`           | File uploaded successfully              |
| `400 Bad Request`       | Missing required fields or invalid data |
| `413 Content Too Large` | File exceeds size limit                 |

### curl

```bash
curl -X POST 'http://localhost:53127/api/upload' \
  -F 'file=@./photo.png' \
  -F 'file_name=photo.png' \
  -F 'uploader=anonymous'
```

## GET /api/files

### Description

Retrieve the list of uploaded files, grouped by uploader.

### Request

No query parameters or request body required.

### Response

Content-Type: `application/json`

| Status Code | Description                  |
| ----------- | ---------------------------- |
| `200 OK`    | File list returned           |

The response object uses uploader names as keys and arrays of file names as values. Returns `{}` when no uploads exist.

```json
{
  "anonymous": ["photo.png", "notes.txt"],
  "dragon": ["report.pdf"]
}
```

### curl

```bash
curl -i 'http://localhost:53127/api/files'
```
