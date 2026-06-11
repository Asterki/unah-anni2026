import { Request, Response, NextFunction } from "express";
import sharp from "sharp";
import path from "path";
import fs from "fs/promises";

import SocketService from "../../services/socket.js";
import { IMAGE_ROOT } from "../../utils/paths.js";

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
    originalImageUrl?: string;
  }>,
  _next: NextFunction,
) => {
  try {
    const file = req.file as Express.Multer.File | undefined;
    if (!file) return res.status(400).json({ status: "no-file" });

    const now = new Date();
    const dateFolder = now.toISOString().slice(0, 10);
    const destFolder = path.join(IMAGE_ROOT, dateFolder);
    await fs.mkdir(destFolder, { recursive: true });

    const baseName =
      path.parse(file.originalname).name
        .replace(/\s+/g, "-")
        .replace(/[^a-zA-Z0-9-_]/g, "")
        .toLowerCase() || "image";

    const timestamp = Date.now();

    const originalFilename = `${timestamp}-${baseName}-ori.png`;
    const editedFilename = `${timestamp}-${baseName}-cam.png`;

    const originalFullPath = path.join(destFolder, originalFilename);
    const editedFullPath = path.join(destFolder, editedFilename);

    await fs.writeFile(originalFullPath, file.buffer);

    const SIZE = 200;
    const RADIUS = 10;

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
      .composite([{ input: roundedMask, blend: "dest-in" }])
      .composite([{ input: yellowOverlay, blend: "over" }])
      .png()
      .toFile(editedFullPath);

    const host = req.get("host");
    const originalUrl = `${req.protocol}://${host}/file/${dateFolder}/${originalFilename}`;
    const editedUrl = `${req.protocol}://${host}/file/${dateFolder}/${editedFilename}`;

    SocketService.getInstance().emit("image_uploaded", {
      url: editedUrl,
      originalUrl,
    });

    res.json({
      status: "success",
      imageUrl: editedUrl,
      originalImageUrl: originalUrl,
    });
  } catch (error: unknown) {
    res.status(500).json({
      status: "internal-error",
    });
  }
};

export default handler;