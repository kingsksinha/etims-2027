import { Router } from 'express';
import { submitPaper } from '../controllers/submission.controller.js';
import { uploadPaperPdf } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import { paperSubmissionSchema } from '../validators/submission.validator.js';

const router = Router();

router.post('/', uploadPaperPdf, validate(paperSubmissionSchema), submitPaper);

export default router;
