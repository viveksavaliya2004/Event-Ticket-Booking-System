import { describe, expect, it } from 'vitest';
import { AppError, ConflictError, ValidationError } from '../../src/errors/AppError.js';

describe('AppError', () => {
  it('constructs domain error subclasses with expected status and code', () => {
    const validation = new ValidationError('Bad input', [{ field: 'tickets', message: 'Min 1' }]);
    const conflict = new ConflictError('INSUFFICIENT_SEATS', 'Not enough seats');

    expect(validation).toBeInstanceOf(AppError);
    expect(validation.statusCode).toBe(400);
    expect(validation.code).toBe('VALIDATION_ERROR');
    expect(validation.details).toHaveLength(1);

    expect(conflict.statusCode).toBe(409);
    expect(conflict.code).toBe('INSUFFICIENT_SEATS');
  });
});
