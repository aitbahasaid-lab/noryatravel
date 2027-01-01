const mysql = require('mysql2/promise');
const fs = require('node:fs');

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  serverPublicKey: process.env.DB_PUBLIC_KEY_PATH
    ? fs.readFileSync(process.env.DB_PUBLIC_KEY_PATH, 'utf8')
    : undefined,
  dateStrings: true
});

module.exports = pool;
