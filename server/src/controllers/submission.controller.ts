import path from 'node:path';
import type { Request, Response } from 'express';
import { prisma } from '../config/database.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import type { PaperSubmissionInput } from '../validators/submission.validator.js';

export const submitPaper = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    if (!req.file) {
      res.status(400).json({
        success: false,
        message: 'A PDF manuscript file (field: manuscript) is required.',
      });
      return;
    }

    // Verify PDF magic header (%PDF-) to guard against renamed non-PDF uploads
    const header = req.file.buffer.subarray(0, 5).toString('ascii');
    if (header !== '%PDF-') {
      res.status(400).json({
        success: false,
        message: 'Uploaded file is not a valid PDF document.',
      });
      return;
    }

    const { title, abstract, authorName, email, trackId, keywords } =
      req.body as PaperSubmissionInput;

    const cleanBaseName = path.basename(req.file.originalname).replace(/[^a-zA-Z0-9._-]/g, '_');
    const trackCode = trackId.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 4) || 'TRK';
    const trackingId = `ETIMS27-${trackCode}-${Math.floor(1000 + Math.random() * 9000)}`;

    let savedInDb = false;
    try {
      await prisma.paperSubmission.create({
        data: {
          title,
          abstract,
          authors: authorName,
          correspondingEmail: email,
          trackId,
          keywords: keywords || null,
          fileUrl: `${trackingId}_${cleanBaseName}`,
          status: 'submitted',
        },
      });
      savedInDb = true;
    } catch (dbError) {
      console.warn(
        '[Paper Submission Notice] Database write fallback:',
        (dbError as Error).message
      );
      console.log('[Paper Submission Received]', {
        trackingId,
        title,
        authorName,
        email,
        trackId,
        fileName: cleanBaseName,
        fileSizeBytes: req.file.size,
        submittedAt: new Date().toISOString(),
      });
    }

    res.status(201).json({
      success: true,
      message: 'Manuscript received and queued for Technical Program Committee screening.',
      data: {
        trackingId,
        title,
        trackId,
        fileName: cleanBaseName,
        fileSizeBytes: req.file.size,
        status: 'submitted',
        savedInDb,
        submittedAt: new Date().toISOString(),
      },
    });
  }
);
