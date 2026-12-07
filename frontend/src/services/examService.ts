import { ParseDateSheetResult, ParsedPyqResult, Subject } from '../types';
import { ApiError, apiFetch } from './apiClient';
import { toSyllabusContextPayload } from '../utils/syllabus';

/**
 * Clients for Exam Intelligence extraction.
 * PDFs are sent in memory and never stored; only structured text is kept locally.
 */

export const MAX_EXAM_PDF_BYTES = 8 * 1024 * 1024;

export class ExamExtractionError extends Error {
  status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = 'ExamExtractionError';
    this.status = status;
  }
}

function validatePdf(file: File): void {
  const looksPdf = file.name.toLowerCase().endsWith('.pdf') || file.type === 'application/pdf';
  if (!looksPdf) {
    throw new ExamExtractionError('Unsupported file type. Please upload a PDF document.');
  }
  if (file.size === 0) throw new ExamExtractionError('The selected PDF is empty.');
  if (file.size > MAX_EXAM_PDF_BYTES) {
    throw new ExamExtractionError('The file is too large. Maximum supported size is 8 MB.');
  }
}

async function postForm<T>(endpoint: string, body: FormData): Promise<T> {
  try {
    const response = await apiFetch(
      endpoint,
      {
        method: 'POST',
        body,
      },
      { timeoutMs: 180000 }
    );
    return (await response.json()) as T;
  } catch (error) {
    if (error instanceof ExamExtractionError) throw error;
    if (error instanceof ApiError) {
      if (error.kind === 'too_large') {
        throw new ExamExtractionError(
          'The file is too large. Maximum supported size is 8 MB.',
          error.status
        );
      }
      if (error.kind === 'timeout') {
        throw new ExamExtractionError(
          'Extraction timed out. Try a smaller document or split the papers.'
        );
      }
      throw new ExamExtractionError(error.message, error.status);
    }
    throw new ExamExtractionError(
      'The server is taking a while to respond. It may be waking up; please try again in a moment.'
    );
  }
}

export async function analyzePyqPdf(subject: Subject, file: File): Promise<ParsedPyqResult> {
  validatePdf(file);
  const body = new FormData();
  body.append('file', file);
  body.append('subject_name', subject.name);
  body.append('course_code', subject.code);
  const syllabus = toSyllabusContextPayload(subject.syllabus);
  if (syllabus) body.append('syllabus', JSON.stringify(syllabus));

  const result = await postForm<ParsedPyqResult>('/api/analyze-pyq', body);
  if (!result || !Array.isArray(result.questions)) {
    throw new ExamExtractionError('The PYQ service returned an unexpected response.');
  }
  return {
    ...result,
    questions: result.questions,
    warnings: Array.isArray(result.warnings) ? result.warnings : [],
  };
}

export async function parseDateSheetPdf(file: File): Promise<ParseDateSheetResult> {
  validatePdf(file);
  const body = new FormData();
  body.append('file', file);
  const result = await postForm<ParseDateSheetResult>('/api/parse-date-sheet', body);
  if (!result || !Array.isArray(result.entries)) {
    throw new ExamExtractionError('The date sheet service returned an unexpected response.');
  }
  return {
    ...result,
    entries: result.entries,
    warnings: Array.isArray(result.warnings) ? result.warnings : [],
  };
}
