import { Request, Response, NextFunction } from 'express';
import { logger } from '../../logger/logger';

export interface AppError extends Error {
  statusCode?: number;
}

export function errorMiddleware(
  err: AppError,
  req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  next: NextFunction
): void {
  const statusCode = err.statusCode || 500;
  const message = err.message || 'Internal Server Error';

  logger.error(`[HTTP Error] ${req.method} ${req.originalUrl} - Status ${statusCode} - ${message}`, {
    stack: err.stack,
  });

  res.status(statusCode).json({
    status: 'error',
    statusCode,
    message,
    ...(process.env.NODE_ENV !== 'production' && { stack: err.stack }),
  });

  // Reference next to satisfy TypeScript strict unused parameters rule
  void next;
}
