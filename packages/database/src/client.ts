import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import { sql } from "drizzle-orm";
import postgres from "postgres";
import * as schema from "./schema";

export type Database = PostgresJsDatabase<typeof schema>;

const globalForPg = globalThis as unknown as {
  __aetherrxPgClient?: postgres.Sql;
};

export function getConnectionString(): string {
  return (
    process.env.DATABASE_URL ??
    "postgresql://curex@127.0.0.1:5434/aetherrx_dev"
  );
}

export function getSqlClient(): postgres.Sql {
  if (!globalForPg.__aetherrxPgClient) {
    globalForPg.__aetherrxPgClient = postgres(getConnectionString(), {
      max: 15,
      idle_timeout: 20,
      connect_timeout: 10,
      prepare: false,
    });
  }
  return globalForPg.__aetherrxPgClient;
}

export function getDb(): Database {
  return drizzle(getSqlClient(), { schema });
}

export async function closeDb(): Promise<void> {
  if (globalForPg.__aetherrxPgClient) {
    await globalForPg.__aetherrxPgClient.end({ timeout: 5 });
    globalForPg.__aetherrxPgClient = undefined;
  }
}

/**
 * Executes a database transaction strictly scoped to a single tenant storeId.
 * PostgreSQL Row-Level Security (FORCE ROW LEVEL SECURITY) enforces that queries
 * inside `fn` can only read or write rows belonging to `storeId`.
 */
export async function withTenantTransaction<T>(
  storeId: string,
  fn: (tx: Database) => Promise<T>
): Promise<T> {
  const db = getDb();
  return db.transaction(async (tx) => {
    await tx.execute(sql`SET LOCAL ROLE aetherrx_tenant_guard`);
    await tx.execute(sql`SELECT set_config('app.bypass_rls', 'off', true)`);
    await tx.execute(sql`SELECT set_config('app.current_store_id', ${storeId}, true)`);
    return fn(tx as unknown as Database);
  });
}

/**
 * Executes a transaction with RLS bypass enabled for verified platform-wide operations,
 * auth resolution, or public storefront slug/domain discovery.
 */
export async function withPlatformTransaction<T>(
  fn: (tx: Database) => Promise<T>
): Promise<T> {
  const db = getDb();
  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT set_config('app.current_store_id', '', true)`);
    await tx.execute(sql`SELECT set_config('app.bypass_rls', 'on', true)`);
    return fn(tx as unknown as Database);
  });
}
