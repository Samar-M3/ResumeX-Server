declare module "multer" {
  import type { RequestHandler } from "express";

  interface Options {
    storage?: unknown;
    limits?: { fileSize?: number };
    fileFilter?: unknown;
  }

  interface Multer {
    single(fieldName: string): RequestHandler;
  }

  function multer(options?: Options): Multer;
  namespace multer {
    function memoryStorage(): unknown;
  }

  export = multer;
}
