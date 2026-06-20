import initSqlJs, { Database } from 'sql.js';
import path from 'path';
import fs from 'fs';
import bcrypt from 'bcryptjs';

const dbPath = process.env.DB_PATH || path.join(__dirname, '../../data/h058.db');
const dataDir = path.dirname(dbPath);

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

interface EnhancedDatabase {
  run(sql: string, ...args: any[]): { lastInsertRowid: number; changes: number };
  get(sql: string, ...args: any[]): any;
  all(sql: string, ...args: any[]): any[];
  prepare(sql: string): {
    run(...args: any[]): { lastInsertRowid: number; changes: number };
    get(...args: any[]): any;
    all(...args: any[]): any[];
  };
  pragma(sql: string): void;
  exec(sql: string): void;
  export(): Uint8Array;
  close(): void;
}

let db: EnhancedDatabase = null as any;

function flattenArgs(args: IArguments | any[]): any[] {
  if (args.length === 0) return [];
  if (args.length === 1) {
    const first = args[0];
    if (first === undefined || first === null) return [];
    if (Array.isArray(first)) return first;
  }
  return Array.from(args);
}

function enhanceDatabase(sqlDb: Database): EnhancedDatabase {
  const rawPrepare = sqlDb.prepare.bind(sqlDb);
  const rawExec = sqlDb.exec.bind(sqlDb);
  const rawRun = sqlDb.run.bind(sqlDb);

  function doGetLastInsertRowid(): number {
    const r = rawExec('SELECT last_insert_rowid() as id');
    return r[0]?.values[0]?.[0] ?? 0;
  }

  function doGetChanges(): number {
    const r = rawExec('SELECT changes() as cnt');
    return r[0]?.values[0]?.[0] ?? 0;
  }

  const enhanced = {
    pragma(sql: string) {
      rawRun(`PRAGMA ${sql}`);
    },

    prepare(sql: string) {
      const stmt = rawPrepare(sql);
      return {
        run(...args: any[]) {
          const p = flattenArgs(args);
          if (p.length > 0) stmt.run(p); else stmt.run();
          return { lastInsertRowid: doGetLastInsertRowid(), changes: doGetChanges() };
        },
        get(...args: any[]) {
          const p = flattenArgs(args);
          if (p.length > 0) stmt.bind(p);
          if (stmt.step()) {
            const result = stmt.getAsObject();
            stmt.reset();
            return result;
          }
          stmt.reset();
          return undefined;
        },
        all(...args: any[]) {
          const p = flattenArgs(args);
          if (p.length > 0) stmt.bind(p);
          const results: any[] = [];
          while (stmt.step()) {
            results.push(stmt.getAsObject());
          }
          stmt.reset();
          return results;
        },
      };
    },

    run(sql: string, ...args: any[]) {
      const p = flattenArgs(args);
      const stmt = rawPrepare(sql);
      if (p.length > 0) stmt.run(p); else stmt.run();
      stmt.free();
      return { lastInsertRowid: doGetLastInsertRowid(), changes: doGetChanges() };
    },

    get(sql: string, ...args: any[]) {
      const p = flattenArgs(args);
      const stmt = rawPrepare(sql);
      if (p.length > 0) stmt.bind(p);
      const results: any[] = [];
      const columns: string[] = stmt.getColumnNames();
      while (stmt.step()) {
        const values: any[] = stmt.get();
        const row: any = {};
        columns.forEach((col: string, i: number) => {
          row[col] = values[i];
        });
        results.push(row);
      }
      stmt.free();
      return results.length > 0 ? results[0] : undefined;
    },

    all(sql: string, ...args: any[]) {
      const p = flattenArgs(args);
      const stmt = rawPrepare(sql);
      if (p.length > 0) stmt.bind(p);
      const results: any[] = [];
      const columns: string[] = stmt.getColumnNames();
      while (stmt.step()) {
        const values: any[] = stmt.get();
        const row: any = {};
        columns.forEach((col: string, i: number) => {
          row[col] = values[i];
        });
        results.push(row);
      }
      stmt.free();
      return results;
    },

    exec(sql: string) {
      rawExec(sql);
    },

    export() {
      return sqlDb.export();
    },

    close() {
      sqlDb.close();
    },
  };

  return enhanced;
}

function saveDb() {
  if (!db) return;
  const data = db.export();
  const buffer = Buffer.from(data);
  fs.writeFileSync(dbPath, buffer);
}

let saveInterval: NodeJS.Timeout | null = null;

async function initDb() {
  const SQL = await initSqlJs({
    locateFile: (file: string) => `node_modules/sql.js/dist/${file}`,
  });

  let sqlDb: Database;
  if (fs.existsSync(dbPath)) {
    const fileBuffer = fs.readFileSync(dbPath);
    sqlDb = new SQL.Database(fileBuffer);
  } else {
    sqlDb = new SQL.Database();
  }

  db = enhanceDatabase(sqlDb);

  db.pragma('foreign_keys = ON');

  const schemaPath = path.join(__dirname, 'schema.sql');
  const schema = fs.readFileSync(schemaPath, 'utf-8');
  db.exec(schema);

  initMockUsers();

  saveDb();

  saveInterval = setInterval(() => {
    saveDb();
  }, 5000);
}

function initMockUsers() {
  const count = db.get('SELECT COUNT(*) as cnt FROM users') as any;
  if (count && count.cnt > 0) return;

  const hash = bcrypt.hashSync('123456', 10);

  const users = [
    { username: 'user1', display_name: '用户一' },
    { username: 'user2', display_name: '用户二' },
    { username: 'user3', display_name: '用户三' },
  ];

  for (const user of users) {
    db.run(
      'INSERT INTO users (username, password_hash, display_name) VALUES (?, ?, ?)',
      [user.username, hash, user.display_name]
    );
  }
}

process.on('SIGTERM', () => {
  if (saveInterval) clearInterval(saveInterval);
  saveDb();
  if (db) db.close();
  process.exit(0);
});

process.on('SIGINT', () => {
  if (saveInterval) clearInterval(saveInterval);
  saveDb();
  if (db) db.close();
  process.exit(0);
});

export { initDb, saveDb };
export default new Proxy({} as any, {
  get(_target, prop) {
    if (!db) {
      throw new Error('数据库尚未初始化，请先调用 initDb()');
    }
    return (db as any)[prop];
  },
});
