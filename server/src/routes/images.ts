import multer from "multer";
import express from "express";

import listHandler from "../controllers/images/list.js";
import deleteHandler from "../controllers/images/delete.js";
import uploadHandler from "../controllers/images/upload.js";
import uploadScreenshotHandler from "../controllers/images/upload-screenshot.js";

const router = express.Router();

// keep uploaded file in memory, validate it's an image
const upload = multer({
  storage: multer.memoryStorage(),
  fileFilter: (_req, file, cb) => {
    if (!file.mimetype.startsWith("image/"))
      return cb(new Error("Only image files allowed"));
    cb(null, true);
  },
});

router.post(
  "/upload",
  upload.single("image"),
  uploadHandler,
);
router.post(
  "/upload-screenshot",
  upload.single("image"),
  uploadScreenshotHandler,
);

router.post("/list", listHandler);
router.post("/delete", deleteHandler);


export default router;
