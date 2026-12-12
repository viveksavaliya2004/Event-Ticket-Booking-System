import type { NextFunction, Request, Response } from 'express';
import type { AnyZodObject, ZodError } from 'zod';
import { ValidationError, type ErrorDetail } from '../errors/AppError.js';

function formatZodIssues(err: ZodError): ErrorDetail[] {
  return err.issues.map((issue) => {
    const pathWithoutRoot = issue.path.filter(
      (segment) => segment !== 'body' && segment !== 'query' && segment !== 'params',
    );
    const field = pathWithoutRoot.join('.');
    return field ? { field, message: issue.message } : { message: issue.message };
  });
}

export function validate(schema: AnyZodObject) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse({
      body: req.body as unknown,
      query: req.query as unknown,
      params: req.params as unknown,
    });

    if (!result.success) {
      next(new ValidationError('Invalid request', formatZodIssues(result.error)));
      return;
    }

    const parsed = result.data as {
      body?: unknown;
      query?: Request['query'];
      params?: Request['params'];
    };

    if (parsed.body !== undefined) {
      req.body = parsed.body;
    }
    if (parsed.query !== undefined) {
      req.query = parsed.query;
    }
    if (parsed.params !== undefined) {
      req.params = parsed.params;
    }

    next();
  };
}
