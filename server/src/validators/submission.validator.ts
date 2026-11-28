import { z } from 'zod';

export const paperSubmissionSchema = z.object({
  title: z
    .string()
    .trim()
    .min(5, 'Paper title must be at least 5 characters')
    .max(300, 'Paper title is too long'),
  abstract: z
    .string()
    .trim()
    .min(50, 'Abstract must be at least 50 characters')
    .max(5000, 'Abstract exceeds maximum length'),
  authorName: z
    .string()
    .trim()
    .min(2, 'Corresponding author name must be at least 2 characters')
    .max(150, 'Author name is too long'),
  email: z
    .string()
    .trim()
    .email('Invalid corresponding author email address')
    .max(254, 'Email is too long'),
  trackId: z
    .string()
    .trim()
    .min(1, 'Research track ID is required')
    .max(64, 'Track ID is too long'),
  keywords: z
    .string()
    .trim()
    .max(300, 'Keywords exceed maximum length')
    .optional()
    .or(z.literal('')),
});

export type PaperSubmissionInput = z.infer<typeof paperSubmissionSchema>;
