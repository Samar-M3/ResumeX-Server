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

app.use((_req: express.Request, res: express.Response) => {
  res.status(404).json({
    success: false,
    message: "API route not found.",
  });
});

app.use(
  (
    err: any,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction
  ) => {
    if (err?.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({
        success: false,
        message: "Uploaded file is too large. Maximum size is 5MB.",
      });
    }
    if (err?.code === "INVALID_FILE_TYPE") {
      return res.status(400).json({
        success: false,
        message: err.message,
      });
    }
    if (err instanceof SyntaxError && "body" in err) {
      return res.status(400).json({
        success: false,
        message: "Invalid JSON payload.",
      });
    }
    return res.status(500).json({
      success: false,
      message: "Internal server error.",
    });
  }
);

export default app;
