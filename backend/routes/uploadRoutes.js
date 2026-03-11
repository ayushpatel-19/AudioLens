import { Router } from "express";
import { upload } from "../middleware/upload.js";
import { uploadAndProcess, getHistory } from "../controllers/nlpController.js";

const router = Router();

router.post("/upload", upload.single("audio"), uploadAndProcess);
router.get("/history", getHistory);

export default router;
