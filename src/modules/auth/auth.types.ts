// Auth related types
export const USER_ROLES = ["attendee", "organizer"] as const;
export type UserRole = (typeof USER_ROLES)[number];

// JWT token payload
export interface AuthPayload {
  id: number;
  role: UserRole;
}

// Password chhara user
export interface PublicUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  created_at: Date;
  updated_at: Date;
}

// Login er jonno
export interface UserWithPassword extends PublicUser {
  password: string;
}

export interface CreateUserInput {
  name: string;
  email: string;
  password: string;
  role: UserRole;
}

export interface LoginResult {
  token: string;
  user: Pick<PublicUser, "id" | "name" | "email" | "role">;
}
