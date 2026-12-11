import { Router, type NextFunction, type Request, type Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { rateLimit } from "express-rate-limit";
import { config } from "../../config.js";
import { pool } from "../../db/pool.js";
import { HttpError } from "../../lib/errors.js";

const COOKIE = "vl_session";
const SESSION_DAYS = 7;

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      userId?: string;
    }
  }
}

const Credentials = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  password: z.string().min(8, "Password must be at least 8 characters").max(200),
});

function setSession(res: Response, userId: string) {
  const token = jwt.sign({ sub: userId }, config.JWT_SECRET, { expiresIn: `${SESSION_DAYS}d` });
  res.cookie(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: config.NODE_ENV === "production",
    maxAge: SESSION_DAYS * 24 * 60 * 60 * 1000,
    path: "/",
  });
}

/** The ONLY source of userId for every protected route. Never read a user id from the request body. */
export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const token = req.cookies?.[COOKIE];
  if (!token) return next(new HttpError(401, "UNAUTHENTICATED", "Please log in"));
  try {
    const payload = jwt.verify(token, config.JWT_SECRET) as { sub?: string };
    if (!payload.sub) throw new Error("no sub");
    req.userId = payload.sub;
    next();
  } catch {
    next(new HttpError(401, "UNAUTHENTICATED", "Your session has expired. Please log in again"));
  }
}

const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: config.NODE_ENV === "test" ? 1000 : 30, standardHeaders: true, legacyHeaders: false });

export const authRouter = Router();

authRouter.post("/signup", authLimiter, async (req, res) => {
  const { email, password } = Credentials.parse(req.body);
  const hash = await bcrypt.hash(password, 12);
  const result = await pool.query<{ id: string; email: string; created_at: string }>(
    "INSERT INTO users (email, password_hash) VALUES ($1, $2) ON CONFLICT (email) DO NOTHING RETURNING id, email, created_at",
    [email, hash],
  );
  const user = result.rows[0];
  if (!user) throw new HttpError(409, "EMAIL_TAKEN", "An account with this email already exists");
  setSession(res, user.id);
  res.status(201).json({ user: { id: user.id, email: user.email, createdAt: user.created_at } });
});

authRouter.post("/login", authLimiter, async (req, res) => {
  const { email, password } = Credentials.parse(req.body);
  const result = await pool.query<{ id: string; email: string; password_hash: string; created_at: string }>(
    "SELECT id, email, password_hash, created_at FROM users WHERE email = $1",
    [email],
  );
  const user = result.rows[0];
  // Same message for unknown email and wrong password, so accounts can't be enumerated.
  const ok = user ? await bcrypt.compare(password, user.password_hash) : await bcrypt.compare(password, "$2b$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinv");
  if (!user || !ok) throw new HttpError(401, "INVALID_CREDENTIALS", "Email or password is incorrect");
  setSession(res, user.id);
  res.json({ user: { id: user.id, email: user.email, createdAt: user.created_at } });
});

authRouter.post("/logout", (_req, res) => {
  res.clearCookie(COOKIE, { path: "/" });
  res.status(204).end();
});

authRouter.get("/me", requireAuth, async (req, res) => {
  const result = await pool.query<{ id: string; email: string; created_at: string }>("SELECT id, email, created_at FROM users WHERE id = $1", [req.userId]);
  const user = result.rows[0];
  if (!user) throw new HttpError(401, "UNAUTHENTICATED", "Please log in");
  res.json({ user: { id: user.id, email: user.email, createdAt: user.created_at } });
});
