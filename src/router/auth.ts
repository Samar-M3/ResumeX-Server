import express from "express";
import Auth from "../controller/user.controller.ts";
import { authenticate } from "../middleware/auth.ts";

const router = express.Router();

router.post("/register", Auth.register);
router.post("/login", Auth.login);
router.get("/me", authenticate, Auth.me);

export default router;