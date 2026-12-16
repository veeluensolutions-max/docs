const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '.env') });

const migrationsConfig = {
  directory: path.resolve(__dirname, 'src', 'database', 'migrations')
};

const getConfig = () => {
  if (process.env.DATABASE_URL) {
    return {
      client: 'pg',
      connection: {
        connectionString: process.env.DATABASE_URL,
        ssl: { rejectUnauthorized: false }
      },
      pool: { min: 2, max: 10 },
      migrations: migrationsConfig
    };
  }

  return {
    client: 'better-sqlite3',
    connection: {
      filename: path.resolve(process.env.DATA_DIR || __dirname, 'database.sqlite')
    },
    useNullAsDefault: true,
    migrations: migrationsConfig
  };
};

module.exports = {
  development: getConfig(),
  production: getConfig()
};
