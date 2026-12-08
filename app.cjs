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
const coverController = require('./controller/cover.cjs')
const deleteController = require('./controller/delete.cjs')
const deleteAllController = require('./controller/delete-all.cjs')
const notFoundController = require('./controller/not-found.cjs')
const errorController = require('./controller/error.cjs')

/*
 * A negative or non-integer setting is invalid and falls back to the default:
 * multer would otherwise throw while the middleware is being built.
 */
const configuredMaxUploadMiB = Number(process.env.MAX_UPLOAD_MIB)
const maxUploadMiB = Number.isSafeInteger(configuredMaxUploadMiB) && configuredMaxUploadMiB > 0
    ? configuredMaxUploadMiB
    : 3096
const maxBytes = maxUploadMiB * 1024 * 1024
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: maxBytes } })

/**
 * Run the multipart parser and mark its errors for the error controller.
 *
 * @param {import('express').Request} req - Express request object
 * @param {import('express').Response} res - Express response object
 * @param {import('express').NextFunction} next - Express continuation
 */
const parseUpload = (req, res, next) => {
    upload.single('file')(req, res, (error) => {
        if (error) {
            error.isUploadError = true
        }
        next(error)
    })
}

/** @type {import('express').Express} */
const app = express()

app.use(express.urlencoded({ extended: false }))
app.use(express.json())
app.use(express.static(path.join(__dirname, 'web')))

app.post('/api/upload', parseUpload, uploadController)
app.get('/api/files', filesController)
app.get('/api/download/:uploader/:name', downloadController)
app.get('/api/cover/:uploader/:name', coverController)
app.delete('/api/delete/all', deleteAllController)
app.delete('/api/delete/:uploader/:name', deleteController)
app.use(notFoundController)
app.use(errorController)

module.exports = app
