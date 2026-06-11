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

    const filename = `${Date.now()}-${baseName}-ss.png`;
    const fullPath = path.join(destFolder, filename);

    const SIZE = 200;
    const RADIUS = 10;

    await sharp(file.buffer)
      .png()
      .toFile(fullPath);

    const host = req.get("host");
    const url = `${req.protocol}://${host}/file/${dateFolder}/${filename}`;

    SocketService.getInstance().emit("ss_uploaded", { url });

    res.json({ status: "success", imageUrl: url });
  } catch (error: unknown) {
    res.status(500).json({
      status: "internal-error",
    });
  }
};

export default handler;

