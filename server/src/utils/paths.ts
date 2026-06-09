import path from "path";

export const IMAGE_ROOT =
  process.env.IMAGE_ROOT_ABS ||
  path.resolve(process.cwd(), process.env.IMAGE_ROOT || "../uploads");