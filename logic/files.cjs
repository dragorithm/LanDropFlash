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

const store = require('../dao/memory-store.cjs')

/**
 * List all files grouped by uploader.
 *
 * Delegates to the in-memory data store.
 *
 * @returns {Object<string, string[]>} A map from uploader name to an array of file names
 */
const listFiles = () => {
    return store.listFiles()
}

/**
 * Return the version of the stored list.
 *
 * @returns {number} Monotonic version
 */
const version = () => {
    return store.getVersion()
}

module.exports = Object.freeze({ listFiles, version })
