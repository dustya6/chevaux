import { Pool } from "pg";

let pool: Pool | null = null;

export function getPool(): Pool {
  if (pool === null) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error("DATABASE_URL doit etre defini pour l'interface web");
    }
    pool = new Pool({ connectionString, max: 5 });
  }
  return pool;
}

export async function query<T>(sql: string, params: unknown[] = []): Promise<T[]> {
  const result = await getPool().query(sql, params);
  return result.rows as T[];
}
