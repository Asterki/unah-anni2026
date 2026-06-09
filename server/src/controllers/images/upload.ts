import { Request, Response, NextFunction } from "express";

import sharp from "sharp";
import path from "path";
import fs from "fs/promises";

import SocketService from "../../services/socket.js";

const handler = async (
  req: Request<{}, {}, {}>,
  res: Response<{
    status:
    | "success"
    | "internal-error"
    | "invalid-file"
    | "upload-failed"
    | "no-file";
    imageUrl?: string;
  }>,
  _next: NextFunction,
) => {
  try {
    const IMAGE_ROOT = process.env.IMAGE_ROOT ?? path.join(__dirname, "images");

    const file = req.file as Express.Multer.File | undefined;
    if (!file) return res.status(400).json({ status: "no-file" });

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

    const host = req.get("host");
    const url = `${req.protocol}://192.168.1.190:3000/file/${dateFolder}/${filename}`;

    SocketService.getInstance().emit("image_uploaded", { url });

    res.json({ status: "success", imageUrl: url });
  } catch (error: unknown) {
    res.status(500).json({
      status: "internal-error",
    });
  }
};

export default handler;
