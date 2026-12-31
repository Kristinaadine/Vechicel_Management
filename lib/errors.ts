export class AppError extends Error {
  status: number;
  field?: string;
  details?: Record<string, string[] | undefined>;

  constructor(
    status: number,
    message: string,
    options?: { field?: string; details?: Record<string, string[] | undefined> },
  ) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.field = options?.field;
    this.details = options?.details;
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = "Sesi berakhir. Silakan masuk kembali.") {
    super(401, message);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "Anda tidak memiliki izin untuk melakukan aksi ini.") {
    super(403, message);
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Data tidak ditemukan.") {
    super(404, message);
  }
}

export class ValidationError extends AppError {
  constructor(message: string, options?: { field?: string; details?: Record<string, string[] | undefined> }) {
    super(400, message, options);
  }
}

export class ConflictError extends AppError {
  constructor(message: string, options?: { field?: string }) {
    super(409, message, options);
  }
}
