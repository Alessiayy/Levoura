import fs from "node:fs";
import path from "node:path";
import dns from "node:dns";
import { fileURLToPath } from "node:url";

// Load environment variables
if (fs.existsSync(".env")) {
  process.loadEnvFile?.(".env");
}

// Fix MongoDB Atlas DNS resolution in development
if (process.env.NODE_ENV !== "production") {
  dns.setServers(["8.8.8.8", "1.1.1.1"]);
  console.log("MongoDB DNS configured");
}

import express from "express";
import helmet from "helmet";
import pinoHttp from "pino-http";
import { ZodError } from "zod";
import { startMediaCleanup } from "./services/mediaCleanup.js";

import api from "./routes/api.js";
import { loadSession, requireCsrf } from "./middleware/auth.js";
import { connectDatabase, disconnectDatabase } from "./config/database.js";

const app = express();

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../frontend");

// Express configuration
app.set("trust proxy", process.env.TRUST_PROXY === "true");
app.disable("x-powered-by");

// HTTP request logging
app.use(
  pinoHttp({
    redact: ["req.headers.cookie", "req.headers.authorization", "req.body.password", "req.body.token"],
  }),
);

// Security headers
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        imgSrc: ["'self'", "data:", "https:"],
        mediaSrc: ["'self'", "blob:", "https:"],
        styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
        fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],

        scriptSrc: ["'self'"],
        connectSrc: ["'self'"],
        frameSrc: ["'self'", "https://streamtape.com"],
      },
    },
  }),
);

// JSON body parsing
app.use(
  express.json({
    limit: "1mb",
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  }),
);

// API routes
app.use("/api", loadSession, requireCsrf, api);

app.use(
  "/uploads/creators",
  express.static(path.resolve(root, "../uploads/creators"), {
    index: false,
    dotfiles: "deny",
    fallthrough: false,
  }),
);

// Static frontend files
app.use(
  express.static(root, {
    extensions: ["html"],
    maxAge: process.env.NODE_ENV === "production" ? "1h" : 0,
  }),
);

// Frontend fallback
app.use((_req, res) => {
  res.sendFile(path.join(root, "index.html"));
});

// Centralized error handler
app.use((error, req, res, _next) => {
  const zod = error instanceof ZodError;
  const status = zod ? 400 : error.status || 500;

  if (status >= 500) {
    req.log.error({ err: error }, "Request failed");
  }

  res.status(status).json({
    error: {
      code: zod ? "VALIDATION_ERROR" : error.code || "INTERNAL_ERROR",

      message: zod ? "Request validation failed." : status >= 500 ? "An unexpected error occurred." : error.message,

      details: zod ? error.issues : error.details,
    },
  });
});

// Server startup
const port = Number(process.env.PORT) || 4173;

let server;

try {
  await connectDatabase();
  startMediaCleanup();

  server = app.listen(port, () => {
    console.log(`Levoura running: http://localhost:${port}`);
    console.log("MongoDB connected");
  });
} catch (error) {
  console.error(`Levoura startup failed: ${error.message}`);
  process.exitCode = 1;
}

// Graceful shutdown
for (const signal of ["SIGTERM", "SIGINT"]) {
  process.on(signal, () => {
    if (!server) return;

    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  });
}

export { app };
