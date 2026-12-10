import type { User } from "../../db/schema";

/** The only user shape that ever leaves the server. */
export type PublicUser = {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  hasPassword: boolean;
  hasGoogle: boolean;
};

export function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    avatarUrl: user.avatarUrl,
    hasPassword: user.passwordHash !== null,
    hasGoogle: user.googleId !== null,
  };
}
