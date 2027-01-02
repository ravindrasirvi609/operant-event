// Vercel wants a file that is there before the build. `tsc` makes the rest.
module.exports = require('./dist/main.js');
