/**
 * Structured HTTP error serialized as `{ error: { code, message } }` by apiErrorHandler.
 */
export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}
