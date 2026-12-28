const bcrypt = require('bcryptjs');

const COST = 12;
const MIN_LENGTH = 10;
const MAX_BYTES = 72; // bcrypt ignores everything after this

const isHash = value => /^\$2[aby]\$\d\d\$[./A-Za-z0-9]{53}$/.test(value);
const hash = password => bcrypt.hash(password, COST);

// Compared against when the username is unknown, so both cases take the same time.
const dummyHash = bcrypt.hashSync('no such user', COST);
const verify = (password, stored) => bcrypt.compare(password, stored || dummyHash);

module.exports = { MIN_LENGTH, MAX_BYTES, isHash, hash, verify };
