import type { ApiErrorDetail } from '../types/api';

export class ApiRequestError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details: ApiErrorDetail[];

  public constructor(
    status: number,
    code: string,
    message: string,
    details: ApiErrorDetail[] = [],
  ) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

const CODE_MESSAGES: Record<string, string> = {
  EMAIL_TAKEN: 'An account with this email already exists.',
  INVALID_CREDENTIALS: 'Invalid email or password.',
  UNAUTHENTICATED: 'Please log in to continue.',
  FORBIDDEN: 'You do not have permission to perform this action.',
  DUPLICATE_EVENT_CODE: 'An event with this code already exists.',
  EVENT_ALREADY_STARTED: 'This event has already started.',
  BOOKING_ALREADY_CANCELLED: 'This booking has already been cancelled.',
  EVENT_HAS_BOOKINGS: 'Events with existing bookings cannot be deleted.',
  SEATS_BELOW_BOOKED: 'Total seats cannot be lower than seats already booked.',
  RATE_LIMITED: 'Too many requests. Please wait a moment and try again.',
};

export function getFriendlyErrorMessage(error: unknown): string {
  if (error instanceof ApiRequestError) {
    if (error.code === 'INSUFFICIENT_SEATS' && error.message) {
      return error.message;
    }
    if (error.code === 'VALIDATION_ERROR' && error.details.length > 0) {
      return error.details.map((d) => d.message).join(', ');
    }
    return CODE_MESSAGES[error.code] ?? error.message;
  }
  if (error instanceof Error) {
    return error.message;
  }
  return 'Something went wrong. Please try again.';
}
