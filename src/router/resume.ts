import express from "express";
import multer from "multer";
import ResumeController from "../controller/resume.controller.ts";
import { authenticate, optionalAuth } from "../middleware/auth.ts";

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB max
  },
});

router.post(
  "/analyze",
  optionalAuth,
  upload.single("resume"),
  ResumeController.analyzeResume
);

router.get("/history", authenticate, ResumeController.getHistory);

export default router;
