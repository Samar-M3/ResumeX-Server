import express from "express";
import multer from "multer";
import ResumeController from "../controller/resume.controller.ts";
import { authenticate, optionalAuth } from "../middleware/auth.ts";

const router = express.Router();

const ALLOWED_EXTENSIONS = [".txt", ".md", ".pdf"];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB max
  },
  fileFilter: (_req: unknown, file: { originalname: string }, cb: (err: Error | null, acceptFile?: boolean) => void) => {
    const lower = file.originalname.toLowerCase();
    const allowed = ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext));
    if (!allowed) {
      const err = new Error(
        "Unsupported file type. Please upload a .txt, .md, or .pdf resume."
      ) as Error & { code?: string };
      err.code = "INVALID_FILE_TYPE";
      cb(err);
      return;
    }
    cb(null, true);
  },
});

router.post(
  "/analyze",
  optionalAuth,
  upload.single("resume"),
  ResumeController.analyzeResume
);

router.get("/history", authenticate, ResumeController.getHistory);
router.delete("/history/:id", authenticate, ResumeController.deleteHistoryItem);

export default router;
