import express from "express";

import listHandler from "../controllers/images/list.js";
import deleteHandler from "../controllers/images/delete.js";
import uploadHandler from "../controllers/images/upload.js";

const router = express.Router();

router.post("/upload", uploadHandler);
router.post("/list", listHandler);
router.post("/delete", deleteHandler);

export default router;
