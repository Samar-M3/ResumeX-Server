import express from "express";
import cors from "cors";
import router from "./router/index.ts";

const app = express();

app.use(
  cors({
    origin: process.env.CORS_ORIGIN || "http://localhost:5173",
    credentials: true,
  })
);
app.use(express.json({ limit: "2mb" }));
app.use("/api/v1", router);
app.get("/", (_req, res) => {
  res.json({ status: "ok", service: "ResumeX API" });
});

export default app;
