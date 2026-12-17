import express from "express";
import UserRouter from "./auth.ts";
import ResumeRouter from "./resume.ts";

const router = express.Router();

const routers = [
  {
    path: "/users",
    route: UserRouter,
  },
  {
    path: "/resumes",
    route: ResumeRouter,
  },
  {
    path: "/test",
    route: (_req: express.Request, res: express.Response) => {
      res.json({ status: "ok", message: "ResumeX API v1 is healthy" });
    },
  },
];

routers.forEach((route) => {
  router.use(route.path, route.route);
});

export default router;
