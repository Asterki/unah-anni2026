import { Request, Response, NextFunction } from "express";

import fs, { existsSync } from "fs";

import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const handler = async (
  req: Request<{}, {}, {}>,
  res: Response<{
    status: "success" | "internal-error";
    imageUrls?: string[];
  }>,
  _next: NextFunction,
) => {
  try {
    const IMAGE_ROOT = process.env.IMAGE_ROOT
      ? path.join(__dirname, "../../../", process.env.IMAGE_ROOT)
      : path.join(__dirname, "uploads");

    if (!existsSync(IMAGE_ROOT)) {
      res.json({
        status: "success",
        imageUrls: [],
      });
      return;
    }

    const entries = fs.readdirSync(IMAGE_ROOT);

    const folders = entries
      .filter((e) => fs.statSync(path.join(IMAGE_ROOT, e)).isDirectory())
      .sort((a, b) => b.localeCompare(a)); // descending (newest first)

    const host = req.get("host");
    const urls: string[] = [];

    for (const folder of folders) {
      const folderPath = path.join(IMAGE_ROOT, folder);
      const files = await fs.readdirSync(folderPath);
      const imgs = files
        .filter((f) => /\.(png|jpe?g|gif|webp|bmp)$/i.test(f))
        .sort(); // alphabetical within folder
      for (const f of imgs) {
        urls.push(`${req.protocol}://${host}/file/${folder}/${f}`);
      }
    }
    res.json({
      status: "success",
      imageUrls: urls,
    });
  } catch (error: unknown) {
    console.log("[LIST HANDLER] Error:", error);
    res.status(500).json({
      status: "internal-error",
    });
  }
};

export default handler;
