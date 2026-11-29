const express = require('express')
const uploadController = require('./controller/upload.cjs')
const filesController = require('./controller/files.cjs')

/** @type {import('express').Express} */
const app = express()

app.use(express.urlencoded({ extended: false }))
app.use(express.json())

app.post('/api/upload', uploadController)
app.get('/api/files', filesController)

module.exports = app