import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import postgres from "postgres";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export async function runMigrations(connectionString?: string): Promise<void> {
  const dbUrl =
    connectionString ??
    process.env.DATABASE_URL ??
    "postgresql://curex@127.0.0.1:5434/aetherrx_dev";

  const sql = postgres(dbUrl, { max: 1 });
  try {
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS _aetherrx_migrations (
        id serial PRIMARY KEY,
        name text NOT NULL UNIQUE,
        sha256 text NOT NULL,
        applied_at timestamptz NOT NULL DEFAULT now()
      );
    `);

    const migrationsDir = path.join(__dirname, "migrations");
    const files = fs
      .readdirSync(migrationsDir)
      .filter((f) => f.endsWith(".sql"))
      .sort();

    for (const file of files) {
      const fullPath = path.join(migrationsDir, file);
      const content = fs.readFileSync(fullPath, "utf8");
      const sha = crypto.createHash("sha256").update(content).digest("hex");

      const existing = await sql<{ sha256: string }[]>`
        SELECT sha256 FROM _aetherrx_migrations WHERE name = ${file}
      `;
      if (existing.length > 0) {
        continue;
      }

      await sql.begin(async (tx) => {
        await tx.unsafe(content);
        await tx.unsafe(
          `INSERT INTO _aetherrx_migrations (name, sha256) VALUES ($1, $2)`,
          [file, sha]
        );
      });
      console.log(`[migrate] applied ${file}`);
    }
  } finally {
    await sql.end();
  }
}

if (process.argv[1] && process.argv[1].endsWith("migrate.ts")) {
  runMigrations()
    .then(() => {
      console.log("[migrate] complete");
      process.exit(0);
    })
    .catch((err) => {
      console.error("[migrate] failed:", err);
      process.exit(1);
    });
}
