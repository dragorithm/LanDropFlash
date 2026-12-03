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
const express = require('express')
const multer = require('multer')
const path = require('node:path')
const uploadController = require('./controller/upload.cjs')
const filesController = require('./controller/files.cjs')
const downloadController = require('./controller/download.cjs')
const deleteController = require('./controller/delete.cjs')
const deleteAllController = require('./controller/delete-all.cjs')
const eventsController = require('./controller/events.cjs')
const notFoundController = require('./controller/not-found.cjs')

const maxBytes = (parseInt(process.env.MAX_UPLOAD_MIB, 10) || 3096) * 1024 * 1024
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: maxBytes } })

/** @type {import('express').Express} */
const app = express()

app.use(express.urlencoded({ extended: false }))
app.use(express.json())
app.use(express.static(path.join(__dirname, 'web')))

app.post('/api/upload', upload.single('file'), uploadController)
app.get('/api/files', filesController)
app.get('/api/download/:uploader/:name', downloadController)
app.delete('/api/delete/all', deleteAllController)
app.delete('/api/delete/:uploader/:name', deleteController)
app.get('/api/events', eventsController)
app.use(notFoundController)

module.exports = app
