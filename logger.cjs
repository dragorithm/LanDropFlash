const { env } = require('node:process')

const levels = { error: 0, warn: 1, info: 2, debug: 3 }
const currentLevel = levels[env.LOG_LEVEL] !== undefined ? levels[env.LOG_LEVEL] : levels.info

/**
 * Return the current UTC time as an ISO 8601 string.
 *
 * @returns {string}
 */
const timestamp = () => new Date().toISOString()

const logger = {}

/**
 * Log a message at INFO level.
 *
 * Message is only printed when the configured log level is `info` or higher.
 *
 * @param {...unknown} str - One or more values to log
 */
const info = (...str) => {
    if (currentLevel >= levels.info) {
        console.log(`[${timestamp()}] [INFO]`, ...str)
    }
}

/**
 * Log a message at WARN level.
 *
 * Message is only printed when the configured log level is `warn` or higher.
 *
 * @param {...unknown} str - One or more values to log
 */
const warn = (...str) => {
    if (currentLevel >= levels.warn) {
        console.warn(`[${timestamp()}] [WARN]`, ...str)
    }
}

/**
 * Log a message at ERROR level.
 *
 * Message is always printed unless the log level is set below `error`.
 *
 * @param {...unknown} str - One or more values to log
 */
const error = (...str) => {
    if (currentLevel >= levels.error) {
        console.error(`[${timestamp()}] [ERROR]`, ...str)
    }
}

/**
 * Log a message at DEBUG level.
 *
 * Message is only printed when the configured log level is `debug`.
 *
 * @param {...unknown} str - One or more values to log
 */
const debug = (...str) => {
    if (currentLevel >= levels.debug) {
        console.debug(`[${timestamp()}] [DEBUG]`, ...str)
    }
}

logger.info = info
logger.warn = warn
logger.error = error
logger.debug = debug

module.exports = logger