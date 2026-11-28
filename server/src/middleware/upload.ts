import path from 'node:path';
import type { Request, Response, NextFunction } from 'express';
import multer, { MulterError } from 'multer';

const MAX_PDF_BYTES = 5 * 1024 * 1024; // 5 MB strict limit

const pdfUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_PDF_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const isPdfMime = file.mimetype === 'application/pdf';
    if (ext !== '.pdf' || !isPdfMime) {
      cb(new Error('Only PDF (.pdf) manuscripts are accepted.'));
      return;
    }
    cb(null, true);
  },
});

/**
 * Handles single PDF manuscript upload under field name `manuscript`
 * with graceful JSON error responses for size/type violations.
 */
export const uploadPaperPdf = (req: Request, res: Response, next: NextFunction): void => {
  pdfUpload.single('manuscript')(req, res, (err: unknown) => {
    if (!err) {
      next();
      return;
    }

    if (err instanceof MulterError) {
      const message =
        err.code === 'LIMIT_FILE_SIZE'
          ? 'Manuscript file exceeds the 5 MB maximum size limit.'
          : err.message;
      res.status(400).json({ success: false, message });
      return;
    }

    const message = err instanceof Error ? err.message : 'File upload failed.';
    res.status(400).json({ success: false, message });
  });
};
