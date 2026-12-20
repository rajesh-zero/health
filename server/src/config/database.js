import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const schemaFilePath = path.resolve(currentDir, '../../../database/schema.sql');

export function createPool(dbConfig) {
  return mysql.createPool({
    host: dbConfig.host,
    port: dbConfig.port,
    user: dbConfig.user,
    password: dbConfig.password,
    database: dbConfig.database,
    connectionLimit: 5,
    waitForConnections: true,
    decimalNumbers: true,
    dateStrings: true,
    timezone: 'Z',
    multipleStatements: false,
    ...(dbConfig.allowPublicKeyRetrieval ? { allowPublicKeyRetrieval: true } : {})
  });
}

async function ensureColumn(pool, tableName, columnName, columnDefinition) {
  const [rows] = await pool.query(
    `SELECT COLUMN_NAME
       FROM INFORMATION_SCHEMA.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = ?
        AND COLUMN_NAME = ?`,
    [tableName, columnName]
  );
  if (rows.length === 0) {
    await pool.query(`ALTER TABLE \`${tableName}\` ADD COLUMN \`${columnName}\` ${columnDefinition}`);
  }
}

export async function initializeSchema(pool) {
  const sqlText = await fs.readFile(schemaFilePath, 'utf8');
  const statements = sqlText
    .replace(/^\s*--.*$/gm, '')
    .split(';')
    .map((stmt) => stmt.trim())
    .filter(Boolean);

  for (const statement of statements) {
    await pool.query(statement);
  }

  await ensureColumn(pool, 'users', 'default_weight', 'DECIMAL(14,2) NULL');
  await ensureColumn(pool, 'users', 'target_weight', 'DECIMAL(14,2) NULL');
  await ensureColumn(pool, 'users', 'weight_unit', "VARCHAR(12) NOT NULL DEFAULT 'kg'");
  await ensureColumn(pool, 'users', 'height_cm', 'DECIMAL(6,2) NULL');
  await ensureColumn(pool, 'users', 'default_reasons', 'TEXT NULL');
  await ensureColumn(pool, 'planner_fields', 'use_profile_default', 'VARCHAR(40) NULL');
  await ensureColumn(pool, 'planner_fields', 'use_last_value', 'TINYINT(1) NOT NULL DEFAULT 1');
  await ensureColumn(pool, 'planner_fields', 'quick_deltas', 'TEXT NULL');
  await ensureColumn(pool, 'planner_fields', 'weekly_target_days', 'TINYINT UNSIGNED NULL');
  await ensureColumn(pool, 'planner_fields', 'target_band_min', 'DECIMAL(14,4) NULL');
  await ensureColumn(pool, 'planner_fields', 'target_band_max', 'DECIMAL(14,4) NULL');
  await ensureColumn(pool, 'planner_fields', 'group_name', 'VARCHAR(40) NULL');
}
