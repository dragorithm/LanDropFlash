const express = require('express')
const uploadController = require('./controller/upload.cjs')

/** @type {import('express').Express} */
const app = express()

app.use(express.urlencoded({ extended: false }))
app.use(express.json())

app.post('/api/upload', uploadController)

module.exports = app