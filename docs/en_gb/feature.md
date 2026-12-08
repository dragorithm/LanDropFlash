# Features

This page describes the user-facing behaviour. The HTTP contract lives in
[`interface.md`](./interface.md); the internal structure is in
[`architecture.md`](./architecture.md).

## Uploading

- The **Upload** button opens a file picker; files can also be dropped anywhere
  on the page. One pick or drop can contain several files.
- Each file is uploaded as its own request and gets its own progress row, so one
  failure does not stop the rest.
- The uploader name comes from the top bar; a blank field is sent as
  `anonymous`.
- Uploads are held in memory. Restarting the server clears every file.
- A request above `MAX_UPLOAD_MIB` (default 3096 MiB) gets `413`; a malformed
  body gets `400`, both as JSON.
- The content type is detected from the file name and bytes. Audio and video
  names are probed with ffprobe to distinguish `Audio`, `AudioImage` and
  `Multimedia`. The digest, size and final type arrive asynchronously, so a new
  row can appear before those details are ready.

## File list

- The list is polled every 1000 ms. Rows show the type, size, uploader, local
  upload date and file name; the name is the download link.
- Sorting buttons above the list offer Type, Size, Uploader, Date and Name.
  Only one key is active at a time; clicking the active key restores the
  server's grouped order.
- The Asc/Desc button appears only while a sort key is active. Sorting is done
  in the browser, survives redraws, and uses the original position to break
  ties.
- **Download all** starts one download per listed file, spaced 200 ms apart.
- **Delete all** removes every file in one request, without a confirmation
  step. A single row's **Delete** button removes just that file.

## Text editor

- The **Editor** button between Upload and Download all opens a full-window
  editor that is styled like the preview.
- The textarea has a synced line-number gutter and does not soft-wrap long
  lines. The name field is optional.
- A blank name uses the current Unix timestamp in milliseconds. Submit sends
  the text as `text/plain` through the normal upload endpoint.
- Submitting keeps the editor open: the text stays in place, a generated name
  is filled back into the field, and the status shows `Uploaded` until the next
  edit.
- `Ctrl+Enter` (or `Cmd+Enter`) submits; `Escape` closes the editor.

## Preview

Clicking the type label of a previewable file opens the full-window preview.

### Text

- The text is shown as numbered lines with a trailing-newline empty line
  included.
- The bar always offers an editor button. For the uploader's own file it is
  **Edit** and submitting overwrites the file. For someone else's file it is
  **Fork**: the name and content are prefilled, but submitting uses the current
  uploader and creates a copy. The original is not changed.
- `Ctrl+A` selects the file text only.

### TextImage and Image

- A TextImage (a text SVG) opens on the text view with Text/Image tabs in the
  bar. Switching tabs keeps the current zoom.
- An Image cell becomes clickable only after the browser has decoded a probe,
  so a file the browser cannot display keeps its plain `Image` label.
- The image view zooms with the buttons, the wheel or `+`/`-`, pans by dragging,
  resets on `0`, and toggles between the fitted view and 2x on a double click.
  It can be enlarged up to 256x; magnified pixels are shown without smoothing.

### Audio, AudioImage and Multimedia

- Audio and AudioImage rows carry an always-visible player with play/pause, an
  editable current time, total duration and a seek bar. The player is reused
  across list redraws.
- AudioImage previews show the cover in the stage and borrow the row's audio
  element, so position and pause state carry over.
- Multimedia rows play in place but never show a picture on the home page.
  Opening the preview borrows the row's video element and keeps its position
  and pause state.
- While paused, a forward seek or a hold-to-accelerate starts playback.

### Keyboard shortcuts

AudioImage and Multimedia previews use these shortcuts:

| Key     | Action                                                         |
| ------- | -------------------------------------------------------------- |
| `Space` | Toggle play/pause                                              |
| `Up`    | Volume +5%                                                     |
| `Down`  | Volume -5%                                                     |
| `Left`  | Seek back 3 seconds                                            |
| `Right` | Short press seeks forward 3 seconds on release                 |
| `Right` | Hold for 350 ms switches to 3x playback; release restores rate |

The shortcuts are ignored while a form control has focus. Space only replaces
button activation inside these previews; elsewhere it activates a focused
button as usual.

### Fullscreen

- Image, AudioImage and Multimedia previews have a **Fullscreen** button.
- This is viewport fullscreen, not the browser Fullscreen API: the dialog fills
  the page area and browser tabs and the address bar remain visible.
- The stage loses its padding and turns black; the picture scales to the
  viewport with `object-fit: contain`.
- The top bar slides out of the layout. Moving the pointer into the top 72
  pixels brings it back with a 75% opaque background.
- `Escape` leaves fullscreen first; a second press closes the preview.

## Errors

API failures use JSON `{ "error": "..." }`. Unknown pages return the styled
[`404.html`](../../web/404.html).
