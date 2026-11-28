// Registra todos los handlers IPC del proceso principal
require('./admin')
require('./systemStatus')
require('./hardware')
require('./cleaner')
require('./tools')
require('./memory')
require('./services')
require('./power')
require('./processes')
require('./report')

module.exports = require('./window')
