// Users table queries
import { pool, type Queryable } from "../../config/db";
import type { CreateUserInput, PublicUser, UserWithPassword } from "./auth.types";

const PUBLIC_COLUMNS = "id, name, email, role, created_at, updated_at";

// Email diye user khuja
export const findByEmail = async (
  email: string,
  db: Queryable = pool,
): Promise<UserWithPassword | null> => {
  const result = await db.query<UserWithPassword>(
    `SELECT ${PUBLIC_COLUMNS}, password
       FROM users
      WHERE LOWER(email) = LOWER($1)`,
    [email],
  );
  return result.rows[0] ?? null;
};

// New user saving
export const create = async (input: CreateUserInput, db: Queryable = pool): Promise<PublicUser> => {
  const result = await db.query<PublicUser>(
    `INSERT INTO users (name, email, password, role)
     VALUES ($1, $2, $3, $4)
     RETURNING ${PUBLIC_COLUMNS}`,
    [input.name, input.email, input.password, input.role],
  );
  return result.rows[0] as PublicUser;
};
