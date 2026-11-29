const app = require('./app.cjs')

const port = parseInt(process.env.PORT, 10) || 53127
const host = process.env.HOST || '0.0.0.0'
app.listen(port, host, () => {
    console.log(`LanDropFlash is running on http://${host}:${port}`)
})
