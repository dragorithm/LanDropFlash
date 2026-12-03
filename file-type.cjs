/**
 * Copyright (C) 2026  dragorithm <205645484+dragorithm@users.noreply.github.com>
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

/**
 * Kind of content a stored file holds.
 *
 * The values are the strings stored in `File.type` and returned by the API,
 * so compare against these constants instead of spelling them out.
 *
 * @type {{file: 'File', text: 'Text', image: 'Image', textImage: 'TextImage', audio: 'Audio', audioImage: 'AudioImage', multimedia: 'Multimedia'}}
 */
const FileType = Object.freeze({
    file: 'File',
    text: 'Text',
    image: 'Image',
    textImage: 'TextImage',
    audio: 'Audio',
    audioImage: 'AudioImage',
    multimedia: 'Multimedia',
})

module.exports = FileType
