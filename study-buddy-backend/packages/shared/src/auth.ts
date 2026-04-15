import jwt from "jsonwebtoken";
import type { SignOptions } from "jsonwebtoken";

export type JwtPayload = { sub: string; email?: string };

export function signToken(
  secret: string,
  payload: JwtPayload,
  expiresIn: NonNullable<SignOptions["expiresIn"]> = "7d"
): string {
  return jwt.sign(payload, secret, { expiresIn });
}

export function verifyToken(secret: string, token: string): JwtPayload {
  const decoded = jwt.verify(token, secret) as jwt.JwtPayload & JwtPayload;
  if (typeof decoded.sub !== "string") {
    throw new Error("Invalid token: missing sub");
  }
  return { sub: decoded.sub, email: decoded.email };
}

/** Parses `Authorization` value. Accepts `Bearer <jwt>` or common typos like `Bearer : <jwt>`. */
export function authHeaderToken(header: string | undefined): string | null {
  if (!header?.trim()) return null;
  const trimmed = header.trim();
  const m = trimmed.match(/^Bearer[\s:]*(.+)$/i);
  const token = m?.[1]?.trim();
  return token && token.length > 0 ? token : null;
}
