import type { Express, NextFunction, Request, Response } from "express";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import { z } from "zod";
import { pool } from "./db";

type AdminSessionUser = {
  username: string;
};

type LoginAttemptState = {
  count: number;
  firstFailedAt: number;
  lockedUntil?: number;
};

declare module "express-session" {
  interface SessionData {
    adminUser?: AdminSessionUser;
  }
}

const adminLoginSchema = z.object({
  username: z.string().trim().min(1, "Enter your admin username."),
  password: z.string().min(1, "Enter your admin password."),
});

const DEFAULT_ADMIN_USERNAME = "admin";
const DEFAULT_ADMIN_PASSWORD = "dreamville-local";
const DEFAULT_SESSION_SECRET = "dreamville-local-session-secret";
const MAX_LOGIN_ATTEMPTS = 5;
const LOGIN_WINDOW_MS = 1000 * 60 * 10;
const LOGIN_LOCKOUT_MS = 1000 * 60 * 15;
const loginAttempts = new Map<string, LoginAttemptState>();

function getAdminCredentials(app: Express) {
  const username = process.env.ADMIN_USERNAME?.trim();
  const password = process.env.ADMIN_PASSWORD;

  if (username && password) {
    return { username, password };
  }

  if (app.get("env") !== "production") {
    return {
      username: DEFAULT_ADMIN_USERNAME,
      password: DEFAULT_ADMIN_PASSWORD,
    };
  }

  return null;
}

function getSessionSecret() {
  const sessionSecret =
    process.env.SESSION_SECRET ??
    process.env.REVIEW_KEY ??
    (process.env.NODE_ENV === "production" ? undefined : DEFAULT_SESSION_SECRET);

  if (!sessionSecret) {
    throw new Error(
      "SESSION_SECRET must be set before starting the app in production.",
    );
  }

  return sessionSecret;
}

function getRequestKey(req: Request) {
  return req.ip || req.socket.remoteAddress || "unknown";
}

function getLoginAttemptState(key: string) {
  const now = Date.now();
  const currentState = loginAttempts.get(key);

  if (!currentState) {
    return null;
  }

  if (currentState.lockedUntil && currentState.lockedUntil > now) {
    return currentState;
  }

  if (now - currentState.firstFailedAt > LOGIN_WINDOW_MS) {
    loginAttempts.delete(key);
    return null;
  }

  if (currentState.lockedUntil && currentState.lockedUntil <= now) {
    loginAttempts.delete(key);
    return null;
  }

  return currentState;
}

function recordFailedLogin(key: string) {
  const now = Date.now();
  const currentState = getLoginAttemptState(key);

  if (!currentState) {
    loginAttempts.set(key, {
      count: 1,
      firstFailedAt: now,
    });
    return;
  }

  const nextCount = currentState.count + 1;
  const nextState: LoginAttemptState = {
    count: nextCount,
    firstFailedAt: currentState.firstFailedAt,
  };

  if (nextCount >= MAX_LOGIN_ATTEMPTS) {
    nextState.lockedUntil = now + LOGIN_LOCKOUT_MS;
  }

  loginAttempts.set(key, nextState);
}

function clearFailedLogins(key: string) {
  loginAttempts.delete(key);
}

function regenerateSession(req: Request) {
  return new Promise<void>((resolve, reject) => {
    req.session.regenerate((error) => {
      if (error) {
        reject(error);
        return;
      }

      resolve();
    });
  });
}

function saveSession(req: Request) {
  return new Promise<void>((resolve, reject) => {
    req.session.save((error) => {
      if (error) {
        reject(error);
        return;
      }

      resolve();
    });
  });
}

function destroySession(req: Request) {
  return new Promise<void>((resolve, reject) => {
    req.session.destroy((error) => {
      if (error) {
        reject(error);
        return;
      }

      resolve();
    });
  });
}

export function setupAdminAuth(app: Express) {
  const PostgresSessionStore = connectPgSimple(session);
  const store = pool
    ? new PostgresSessionStore({
        pool,
        tableName: "admin_sessions",
        createTableIfMissing: true,
      })
    : new session.MemoryStore();

  app.set("trust proxy", 1);
  app.use(
    session({
      name: "dreamville.sid",
      secret: getSessionSecret(),
      store,
      resave: false,
      saveUninitialized: false,
      unset: "destroy",
      cookie: {
        httpOnly: true,
        maxAge: 1000 * 60 * 60 * 24 * 7,
        sameSite: "lax",
        secure: app.get("env") === "production",
      },
    }),
  );
}

export function registerAdminAuthRoutes(app: Express) {
  app.get("/api/admin/session", (req, res) => {
    const adminUser = req.session.adminUser;

    if (!adminUser) {
      return res.status(401).json({ message: "Admin session required." });
    }

    return res.json({ username: adminUser.username });
  });

  app.post("/api/admin/login", async (req, res) => {
    const configuredAdmin = getAdminCredentials(app);
    const requestKey = getRequestKey(req);
    const loginAttemptState = getLoginAttemptState(requestKey);

    if (!configuredAdmin) {
      return res
        .status(503)
        .json({ message: "Admin authentication is not configured." });
    }

    if (loginAttemptState?.lockedUntil && loginAttemptState.lockedUntil > Date.now()) {
      return res.status(429).json({
        message: "Too many login attempts. Please try again in a few minutes.",
      });
    }

    const parsedCredentials = adminLoginSchema.safeParse(req.body);

    if (!parsedCredentials.success) {
      return res.status(400).json({
        message: "Invalid login payload",
        errors: parsedCredentials.error.flatten().fieldErrors,
      });
    }

    const { username, password } = parsedCredentials.data;

    if (
      username !== configuredAdmin.username ||
      password !== configuredAdmin.password
    ) {
      recordFailedLogin(requestKey);
      return res.status(401).json({ message: "Invalid admin credentials." });
    }

    await regenerateSession(req);
    req.session.adminUser = { username: configuredAdmin.username };
    await saveSession(req);
    clearFailedLogins(requestKey);

    return res.json({ username: configuredAdmin.username });
  });

  app.post("/api/admin/logout", async (req, res) => {
    if (!req.session.adminUser) {
      return res.status(204).end();
    }

    await destroySession(req);
    res.clearCookie("dreamville.sid");
    return res.status(204).end();
  });
}

export function requireAdminSession(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  if (!req.session.adminUser) {
    return res.status(401).json({ message: "Admin session required." });
  }

  return next();
}

export function getLocalAdminHint(app: Express) {
  if (app.get("env") === "production") {
    return null;
  }

  if (process.env.ADMIN_USERNAME && process.env.ADMIN_PASSWORD) {
    return {
      username: process.env.ADMIN_USERNAME,
      password: process.env.ADMIN_PASSWORD,
    };
  }

  return {
    username: DEFAULT_ADMIN_USERNAME,
    password: DEFAULT_ADMIN_PASSWORD,
  };
}
