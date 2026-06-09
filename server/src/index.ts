import express from "express";
import { createServer } from "http";
import cors from "cors";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

import { loadEnv } from "./config/env.js";
import { loadRoutes } from "./routes/index.js";
import SocketServer from "./services/socket.js";

import { IMAGE_ROOT } from "./utils/paths.js";

export async function startServer() {
  loadEnv();

  const dev = process.env.NODE_ENV !== "production";
  const port = process.env.PORT ? parseInt(process.env.PORT) : 3000;

  const app = express();
  const httpServer = createServer(app);

  // Middleware
  app.use(express.json({ limit: "50mb" }));
  app.use("/file", express.static(IMAGE_ROOT));

  app.use(
    cors({
      origin: process.env.ALLOWED_ORIGINS?.split(",") || [],
      credentials: true,
      exposedHeaders: ["set-cookie"],
    }),
  );

  if (!dev) {
    const clientPath = path.join(__dirname, "../client");
    app.use(express.static(clientPath));
    app.get(/.*/, (req, res, next) => {
      if (req.path.startsWith("/api/")) return next();
      res.sendFile(path.join(clientPath, "index.html"));
    });
  }

  loadRoutes(app);
  httpServer.listen(port, () => {
    console.log(`[SERVER] Listening on port ${port}`);
  });

  const socketServer = SocketServer.getInstance();
  socketServer.loadToServer(httpServer);
}

startServer().catch((error) => {
  console.error("[SERVER] Failed to start server:", error);
  process.exit(1);
});
