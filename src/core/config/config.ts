import dotenv from 'dotenv';

// Load environment variables from .env file if it exists
dotenv.config();

export interface AppConfig {
  port: number;
  env: string;
  corsOrigin: string;
  logLevel: string;
}

export const config: AppConfig = {
  port: parseInt(process.env.PORT || '3000', 10),
  env: process.env.NODE_ENV || 'development',
  corsOrigin: process.env.CORS_ORIGIN || '*',
  logLevel: process.env.LOG_LEVEL || 'info',
};
