import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

export interface AuthUser {
  id: string;
  username: string;
  email: string;
}

export interface AuthRequest extends Request {
  user?: AuthUser;
  file?: {
    buffer: Buffer;
    mimetype: string;
    originalname: string;
  };
}

const getJwtSecret = () => process.env.JWT_SECRET || "resumex-dev-secret";

export const authenticate = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      success: false,
      message: "Authentication required. Please log in.",
    });
  }

  const token = authHeader.split(" ")[1];
  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Authentication token missing.",
    });
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret()) as unknown as AuthUser & {
      _id?: string;
    };
    req.user = {
      id: decoded.id || decoded._id || "",
      username: decoded.username,
      email: decoded.email,
    };
    next();
  } catch {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired session. Please log in again.",
    });
  }
};

export const optionalAuth = (
  req: AuthRequest,
  _res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.split(" ")[1];
    if (token) {
      try {
        const decoded = jwt.verify(
          token,
          getJwtSecret()
        ) as unknown as AuthUser & {
          _id?: string;
        };
        req.user = {
          id: decoded.id || decoded._id || "",
          username: decoded.username,
          email: decoded.email,
        };
      } catch {
        // Ignore invalid token for optional auth routes
      }
    }
  }
  next();
};
