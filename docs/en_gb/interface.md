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
  "fileName": "photo.png",
  "uploader": "anonymous"
}
```

### Response

| Status Code             | Description                                              |
| ----------------------- | -------------------------------------------------------- |
| `201 Created`           | File uploaded successfully                               |
| `400 Bad Request`       | Missing required fields or invalid data                  |
| `413 Content Too Large` | File exceeds the maximum allowed size (`MAX_UPLOAD_MIB`) |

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

| Status Code | Description        |
| ----------- | ------------------ |
| `200 OK`    | File list returned |

The response object uses uploader names as keys and arrays of file objects as values. Returns `{}` when no uploads exist.

`X-Files-Version` is a monotonically increasing counter for the stored list. A client can compare it with
the version of the snapshot it last drew and discard a response that arrives out of order.

| Field  | Type   | Required | Description                                 |
| ------ | ------ | -------- | ------------------------------------------- |
| `name` | string | yes      | File name                                   |
| `date` | number | yes      | Upload time, Unix timestamp in milliseconds |
| `type` | string | yes      | `File`, `Text`, `Image`, `TextImage`, `Audio`, `AudioImage` or `Multimedia` |
| `hash` | string | no       | BLAKE3 digest, 64 lowercase hex characters  |
| `size` | number | no       | File size in bytes                          |

`type` starts as `File` and may become `Image` when the file name maps to an `image/*` media type, or `Text`
when the bytes look like text. A text file whose name ends in `.svg` (in any case) becomes `TextImage`,
because it can be read as text and displayed as a picture. For names whose media type is `audio/*` or
`video/*`, ffprobe inspects the real streams: a real video track gives `Multimedia`, audio whose only
image stream is attached cover art gives `AudioImage`, audio with no image gives `Audio`, and a file
it cannot read keeps `File`.
`hash` and `size` are computed asynchronously too, so a freshly uploaded file may list only `name`,
`date` and the default `type` at first; once the
details are ready the server pushes another `files` event.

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

### description

Download a file from the specified uploader. File names are unique per uploader.

### request

No query parameters or request body are required.

| Field    | Location | Type   | Required | Description       |
| -------- | -------- | ------ | -------- | ----------------- |
| uploader | path     | string | yes      | The uploader name |
| name     | path     | string | yes      | The file name     |

`uploader` is the group key returned by `GET /api/files`, and `name` is a file name in that group. URL-encode each path
parameter separately when constructing the URL.

### response

| Status code       | Description                                            |
| ----------------- | ------------------------------------------------------ |
| `200 OK`          | Returns the file contents                              |
| `206 Partial Content` | Returns the requested byte range                   |
| `400 Bad Request` | A path parameter is invalid                            |
| `404 Not Found`   | The specified uploader has no file with the given name |
| `416 Range Not Satisfiable` | The range lies outside the file               |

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

## DELETE /api/delete/{uploader}/{name}

### description

Delete one file stored for an uploader. A file name is unique within its
uploader.

### request

No query parameters or request body are required.

| Field    | Location | Type   | Required | Description   |
| -------- | -------- | ------ | -------- | ------------- |
| uploader | path     | string | yes      | Uploader name |
| name     | path     | string | yes      | File name     |

Encode each path parameter separately when building the URL.

### response

| Status code       | Description                                  |
| ----------------- | -------------------------------------------- |
| `204 No Content`  | Deleted; the response has no body            |
| `400 Bad Request` | A path parameter is invalid                  |
| `404 Not Found`   | The uploader has no file with the given name |

After a successful delete the server pushes a `files` event to every connected
client.

### curl

```bash
curl -X DELETE 'http://localhost:53127/api/delete/anonymous/photo.png'
```

---

## DELETE /api/delete/all

### description

Delete every stored file, regardless of uploader. The operation is idempotent:
deleting an empty store still succeeds.

### request

No path parameters, query parameters or request body are required.

### response

| Status code      | Description                 |
| ---------------- | --------------------------- |
| `204 No Content` | Everything deleted; no body |

When at least one file was removed, the server pushes a `files` event to every
connected client.

### curl

```bash
curl -X DELETE 'http://localhost:53127/api/delete/all'
```

---

## GET /api/events

### description

Subscribe to notifications that the file list has changed. This is a
Server-Sent Events (SSE) stream. After each successful upload the server pushes
a `files` event that carries **no file data**; the client then requests
`GET /api/files` to read the current list.

### request

No query parameters or request body are required.

### response

`200 OK` with `Content-Type: text/event-stream` and `Cache-Control: no-cache`.
The body never ends; the server keeps writing to it.

| Event          | Description                                                                   |
| -------------- | ----------------------------------------------------------------------------- |
| `retry: 3000`  | Sent once when the stream opens; tells the browser to reconnect after 3000 ms |
| `event: files` | The file list may have changed; the client should fetch the list again        |
| `: ping`       | A keep-alive comment sent every 25 seconds while idle; it is not an event     |

```text
retry: 3000

event: files
data: {}
```

The browser's built-in `EventSource` reconnects on its own and fires `onopen`
on every reconnect, so the client refetches then and misses no change made while
the stream was down.

### curl

```bash
curl -N 'http://localhost:53127/api/events'
```
