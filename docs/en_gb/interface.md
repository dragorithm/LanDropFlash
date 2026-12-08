# Interface

## POST /api/upload

### Description

Upload a file.

### Request

Content-Type: `multipart/form-data`

| Field       | Type          | Required | Description                |
| ----------- | ------------- | -------- | -------------------------- |
| `file`      | file (binary) | yes      | The file content to upload |
| `file_name` | string        | yes      | Name of the file           |
| `uploader`  | string        | yes      | Uploader identifier        |

```json
{
  "file_name": "photo.png",
  "uploader": "anonymous"
}
```

### Response

| Status code             | Description                                              |
| ----------------------- | -------------------------------------------------------- |
| `201 Created`           | File uploaded successfully                               |
| `400 Bad Request`       | Missing required fields or invalid data                  |
| `413 Content Too Large` | File exceeds the maximum allowed size (`MAX_UPLOAD_MIB`) |

Every failure uses `application/json` with an `error` field. A malformed
multipart or JSON body returns `400 Bad Request`; a file above the limit
returns `413 Content Too Large`.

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

| Status code | Description        |
| ----------- | ------------------ |
| `200 OK`    | File list returned |

The response object uses uploader names as keys and arrays of file objects as values. Returns `{}` when no uploads exist.

| Field  | Type   | Required | Description                                                                 |
| ------ | ------ | -------- | --------------------------------------------------------------------------- |
| `name` | string | yes      | File name                                                                   |
| `date` | number | yes      | Upload time, Unix timestamp in milliseconds                                 |
| `type` | string | yes      | `File`, `Text`, `Image`, `TextImage`, `Audio`, `AudioImage` or `Multimedia` |
| `hash` | string | no       | BLAKE3 digest, 64 lowercase hex characters                                  |
| `size` | number | no       | File size in bytes                                                          |

`type` starts as `File` and may become `Image` when the file name maps to an `image/*` media type, or `Text`
when the bytes look like text. A text file whose name ends in `.svg` (in any case) becomes `TextImage`,
because it can be read as text and displayed as a picture. For names whose media type is `audio/*` or
`video/*`, ffprobe inspects the real streams: a real video track gives `Multimedia`, audio whose only
image stream is attached cover art gives `AudioImage`, audio with no image gives `Audio`, and a file
it cannot read keeps `File`.
`hash` and `size` are computed asynchronously too, so a freshly uploaded file may list only `name`,
`date` and the default `type` at first; the next poll brings the details in.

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

### curl

```bash
curl -i 'http://localhost:53127/api/files'
```

## GET /api/download/{uploader}/{name}

### Description

Download a file from the specified uploader. File names are unique per uploader.

### Request

No query parameters or request body are required.

| Field    | Location | Type   | Required | Description       |
| -------- | -------- | ------ | -------- | ----------------- |
| uploader | path     | string | yes      | The uploader name |
| name     | path     | string | yes      | The file name     |

`uploader` is the group key returned by `GET /api/files`, and `name` is a file name in that group. URL-encode each path
parameter separately when constructing the URL.

### Response

| Status code                 | Description                                            |
| --------------------------- | ------------------------------------------------------ |
| `200 OK`                    | Returns the file contents                              |
| `206 Partial Content`       | Returns the requested byte range                       |
| `400 Bad Request`           | A path parameter is invalid                            |
| `404 Not Found`             | The specified uploader has no file with the given name |
| `416 Range Not Satisfiable` | The range lies outside the file                        |

The response body contains the raw file bytes. `Content-Type` is set to the file's media type, or
`application/octet-stream` if it is unknown. `Content-Disposition` is set to `attachment` and includes the original file
name.

The response advertises `Accept-Ranges: bytes`. A single `Range: bytes=start-end` (or `bytes=-suffix`) request
returns `206 Partial Content` with `Content-Range`; a range outside the file returns `416` with
`Content-Range: bytes */<size>`.

### curl

```bash
curl --fail --output photo.png \
  'http://localhost:53127/api/download/anonymous/photo.png'
```

---

## GET /api/cover/{uploader}/{name}

### Description

Return the embedded cover art of an AudioImage file as a JPEG. The first
request extracts and caches it; later requests reuse the cached image or the
cached failure.

### Request

No query parameters or request body are required.

| Field    | Location | Type   | Required | Description       |
| -------- | -------- | ------ | -------- | ----------------- |
| uploader | path     | string | yes      | The uploader name |
| name     | path     | string | yes      | The file name     |

`uploader` and `name` identify a file listed by `GET /api/files`. URL-encode
each path parameter separately.

### Response

| Status code     | Description                                                        |
| --------------- | ------------------------------------------------------------------ |
| `200 OK`        | Returns the cover art                                              |
| `404 Not Found` | Missing file, a file that is not AudioImage, or extraction failure |

`Content-Type` is `image/jpeg`. The cover is extracted on demand with ffmpeg;
a file with no attached picture returns `404 Not Found`.

### curl

```bash
curl --fail --output cover.jpg \
  'http://localhost:53127/api/cover/anonymous/song.mp3'
```

---

## DELETE /api/delete/{uploader}/{name}

### Description

Delete one file stored for an uploader. A file name is unique within its
uploader.

### Request

No query parameters or request body are required.

| Field    | Location | Type   | Required | Description   |
| -------- | -------- | ------ | -------- | ------------- |
| uploader | path     | string | yes      | Uploader name |
| name     | path     | string | yes      | File name     |

Encode each path parameter separately when building the URL.

### Response

| Status code       | Description                                  |
| ----------------- | -------------------------------------------- |
| `204 No Content`  | Deleted; the response has no body            |
| `400 Bad Request` | A path parameter is invalid                  |
| `404 Not Found`   | The uploader has no file with the given name |

The next poll reflects the deletion.

### curl

```bash
curl -X DELETE 'http://localhost:53127/api/delete/anonymous/photo.png'
```

---

## DELETE /api/delete/all

### Description

Delete every stored file, regardless of uploader. The operation is idempotent:
deleting an empty store still succeeds.

### Request

No path parameters, query parameters or request body are required.

### Response

| Status code      | Description                 |
| ---------------- | --------------------------- |
| `204 No Content` | Everything deleted; no body |

The next poll reflects the removal.

### curl

```bash
curl -X DELETE 'http://localhost:53127/api/delete/all'
```
