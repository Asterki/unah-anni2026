import express, { type Request, type Response } from "express";
import cors from "cors";
import http from "http";
import multer from "multer";
import sharp from "sharp";
import path from "path";
import fs from "fs/promises";
import { existsSync } from "fs";

import socketIO from "socket.io"

const PORT = Number(process.env.PORT ?? 3001);
const IMAGE_ROOT = path.join(__dirname, "images");

const httpServer = http.createServer();
const io = new socketIO.Server(httpServer, {
  cors: {
    origin: "*",
  },
});

io.on("connection", (socket) => {
  console.log("New client connected");

  socket.on("disconnect", () => {
    console.log("Client disconnected");
  });
});

const app = express();
httpServer.on("request", app);

app.use(cors()); // allow CORS from anywhere

// keep uploaded file in memory, validate it's an image
const upload = multer({
  storage: multer.memoryStorage(),
  fileFilter: (_req, file, cb) => {
    if (!file.mimetype.startsWith("image/"))
      return cb(new Error("Only image files allowed"));
    cb(null, true);
  },
});

app.post(
  "/upload",
  upload.single("image"),
  async (req: Request, res: Response) => {
    try {
      const file = req.file as Express.Multer.File | undefined;
      if (!file) return res.status(400).json({ error: "No file provided" });

      const now = new Date();
      const dateFolder = now.toISOString().slice(0, 10); // YYYY-MM-DD
      const destFolder = path.join(IMAGE_ROOT, dateFolder);
      await fs.mkdir(destFolder, { recursive: true });

      const baseName =
        path
          .parse(file.originalname)
          .name.replace(/\s+/g, "-")
          .replace(/[^a-zA-Z0-9-_]/g, "")
          .toLowerCase() || "image";

      const filename = `${Date.now()}-${baseName}.png`;
      const fullPath = path.join(destFolder, filename);

      const SIZE = 200;
      const RADIUS = 10;

      // --- create rounded-corner mask ---
      const roundedMask = Buffer.from(`
        <svg width="${SIZE}" height="${SIZE}">
          <rect
            x="0"
            y="0"
            width="${SIZE}"
            height="${SIZE}"
            rx="${RADIUS}"
            ry="${RADIUS}"
          />
        </svg>
      `);

      // --- create yellow overlay ---

      const yellowOverlay = {
        create: {
          width: SIZE,
          height: SIZE,
          channels: 4 as const,
          background: {
            r: 0xf7,
            g: 0xb5,
            b: 0x48,
            alpha: 0.3,
          },
        },
      };

      await sharp(file.buffer)
        .resize(SIZE, SIZE, { fit: "cover" })
        // apply rounded corners via alpha mask
        .composite([{ input: roundedMask, blend: "dest-in" }])
        // apply yellow tint overlay
        .composite([{ input: yellowOverlay, blend: "over" }])
        .png()
        .toFile(fullPath);

      const host = req.get("host") ?? `localhost:${PORT}`;
      const url = `${req.protocol}://${host}/file/${dateFolder}/${filename}`;

      res.json({ url });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Upload failed" });
    }
  },
);

// list all uploaded image URLs, newest date folders first
app.get("/list", async (req: Request, res: Response) => {
  try {
    if (!existsSync(IMAGE_ROOT)) return res.json([]);
    const entries = await fs.readdir(IMAGE_ROOT, { withFileTypes: true });
    const folders = entries
      .filter((e) => e.isDirectory())
      .map((d) => d.name)
      .sort((a, b) => b.localeCompare(a)); // descending (newest first)

    const host = req.get("host") ?? `localhost:${PORT}`;
    const urls: string[] = [];

    for (const folder of folders) {
      const folderPath = path.join(IMAGE_ROOT, folder);
      const files = await fs.readdir(folderPath);
      const imgs = files
        .filter((f) => /\.(png|jpe?g|gif|webp|bmp)$/i.test(f))
        .sort(); // alphabetical within folder
      for (const f of imgs) {
        urls.push(`${req.protocol}://${host}/file/${folder}/${f}`);
      }
    }

    res.json(urls);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to list files" });
  }
});

// serve images at /file/<date-folder>/<image-file>
app.use("/file", express.static(IMAGE_ROOT));

httpServer.listen(PORT, () => {
  // minimal startup log
  // eslint-disable-next-line no-console
  console.log(`Server listening on http://localhost:${PORT}`);
});

