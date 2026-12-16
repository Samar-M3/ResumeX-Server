import express from "express";
import User from "../model/User.ts"
// import rateLimit from "express-rate-limit"
import  Auth  from "../controller/user.controller.ts";

const router= express.Router();


router.post("/register",Auth.register)
router.post("/login",Auth.login)


export default router;