import { Pool } from "pg";

let pool: Pool | null = null;

export function getPool(): Pool {
  if (pool === null) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error("DATABASE_URL doit etre defini pour l'interface web");
    }
    const configured = Number.parseInt(process.env.PGPOOL_MAX ?? "5", 10);
    const max = Number.isNaN(configured) || configured < 1 ? 5 : configured;
    pool = new Pool({ connectionString, max });
  }
  return pool;
}

export async function query<T>(sql: string, params: unknown[] = []): Promise<T[]> {
  const result = await getPool().query(sql, params);
  return result.rows as T[];
}

function tableAbsente(erreur: unknown): boolean {
  return (
    typeof erreur === "object" &&
    erreur !== null &&
    "code" in erreur &&
    (erreur as { code?: string }).code === "42P01"
  );
}

export async function querySouple<T>(sql: string, params: unknown[] = []): Promise<T[]> {
  try {
    return await query<T>(sql, params);
  } catch (erreur) {
    if (tableAbsente(erreur)) return [];
    throw erreur;
  }
}
