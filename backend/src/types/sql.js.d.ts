declare module 'sql.js' {
  export interface ParamsObject {
    [key: string]: number | string | Uint8Array | null | undefined;
  }

  export interface QueryExecResult {
    columns: string[];
    values: any[][];
  }

  export interface SqlValue {
    [columnName: string]: any;
  }

  export interface Statement {
    bind(params?: (number | string | Uint8Array | null)[] | ParamsObject): boolean;
    step(): boolean;
    getAsObject(): SqlValue;
    get(params?: (number | string | Uint8Array | null)[]): any[];
    getColumnNames(): string[];
    reset(): void;
    free(): boolean;
    run(params?: (number | string | Uint8Array | null)[] | ParamsObject): void;
  }

  export interface Database {
    run(sql: string, params?: (number | string | Uint8Array | null)[] | ParamsObject): Database;
    exec(sql: string, params?: (number | string | Uint8Array | null)[] | ParamsObject): QueryExecResult[];
    prepare(sql: string, params?: (number | string | Uint8Array | null)[] | ParamsObject): Statement;
    each(
      sql: string,
      params: (number | string | Uint8Array | null)[] | ParamsObject | undefined,
      callback: (row: SqlValue) => void,
      done: () => void
    ): Database;
    export(): Uint8Array;
    close(): void;
    getRowsModified(): number;
    create_function(name: string, func: (...args: any[]) => any): Database;
    create_aggregate(name: string, functions: { init: () => any; step: (state: any, ...args: any[]) => any; finalize: (state: any) => any }): Database;
  }

  export interface SqlJsStatic {
    Database: new (data?: Uint8Array | Buffer) => Database;
    Stat: { readonly OK: number; readonly ERROR: number; readonly INTERNAL: number; readonly PERM: number; readonly ABORT: number; readonly BUSY: number; readonly LOCKED: number; readonly NOMEM: number; readonly READONLY: number; readonly INTERRUPT: number; readonly IOERR: number; readonly CORRUPT: number; readonly NOTFOUND: number; readonly FULL: number; readonly CANTOPEN: number; readonly PROTOCOL: number; readonly EMPTY: number; readonly SCHEMA: number; readonly TOOBIG: number; readonly CONSTRAINT: number; readonly MISMATCH: number; readonly MISUSE: number; readonly NOLFS: number; readonly AUTH: number; readonly FORMAT: number; readonly RANGE: number; readonly NOTADB: number; readonly NOTICE: number; readonly WARNING: number; readonly ROW: number; readonly DONE: number };
  }

  export interface SqlJsConfig {
    locateFile?: (file: string) => string;
  }

  function initSqlJs(config?: SqlJsConfig): Promise<SqlJsStatic>;
  export default initSqlJs;
}
