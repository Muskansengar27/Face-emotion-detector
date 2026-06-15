import express from 'express';
import cors from 'cors';
import crypto from 'crypto';
import { Container, TOKENS } from '../core/container';
import { SessionsModule } from '../modules/sessions/sessions.module';
import { AnalyticsModule } from '../modules/analytics/analytics.module';
import { FeedbackModule } from '../modules/feedback/feedback.module';
import { errorMiddleware, AppError } from '../core/api/middleware/errorMiddleware';

const app = express();

app.use(cors());
app.use(express.json());

// API health endpoint
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: Date.now() });
});

// Session start API
app.post('/api/sessions/start', (req, res, next) => {
  try {
    const { userId } = req.body;
    if (!userId || typeof userId !== 'string') {
      const error: AppError = new Error('Payload error: userId parameter must be a non-empty string.');
      error.statusCode = 400;
      return next(error);
    }

    const container = Container.getInstance();
    const sessions = container.resolve<SessionsModule>(TOKENS.SessionsManager);
    
    const sessionId = crypto.randomUUID();
    const session = sessions.startSession(sessionId, userId);

    res.status(201).json({
      success: true,
      sessionId: session.id,
      userId: session.userId,
      startedAt: session.startedAt,
    });
  } catch (error) {
    next(error);
  }
});

// Session end API
app.post('/api/sessions/:sessionId/end', (req, res, next) => {
  try {
    const { sessionId } = req.params;
    if (!sessionId) {
      const error: AppError = new Error('Missing parameter: sessionId is required.');
      error.statusCode = 400;
      return next(error);
    }

    const container = Container.getInstance();
    const sessions = container.resolve<SessionsModule>(TOKENS.SessionsManager);
    const feedback = container.resolve<FeedbackModule>(TOKENS.FeedbackService);

    const session = sessions.endSession(sessionId);
    const scorecard = feedback.getFeedback(sessionId);

    res.json({
      success: true,
      sessionId: session.id,
      endedAt: session.endedAt,
      feedback: scorecard || null,
    });
  } catch (error) {
    next(error);
  }
});

// Retrieve aggregated session metrics
app.get('/api/sessions/:sessionId/analytics', (req, res, next) => {
  try {
    const { sessionId } = req.params;
    if (!sessionId) {
      const error: AppError = new Error('Missing parameter: sessionId is required.');
      error.statusCode = 400;
      return next(error);
    }

    const container = Container.getInstance();
    const analytics = container.resolve<AnalyticsModule>(TOKENS.AnalyticsService);
    const stats = analytics.getSessionStats(sessionId);

    if (!stats) {
      const error: AppError = new Error(`Resource error: Analytics log for session ${sessionId} not found.`);
      error.statusCode = 404;
      return next(error);
    }

    res.json({
      success: true,
      analytics: stats,
    });
  } catch (error) {
    next(error);
  }
});

// Retrieve final score summary
app.get('/api/sessions/:sessionId/feedback', (req, res, next) => {
  try {
    const { sessionId } = req.params;
    if (!sessionId) {
      const error: AppError = new Error('Missing parameter: sessionId is required.');
      error.statusCode = 400;
      return next(error);
    }

    const container = Container.getInstance();
    const feedback = container.resolve<FeedbackModule>(TOKENS.FeedbackService);
    const scorecard = feedback.getFeedback(sessionId);

    if (!scorecard) {
      const error: AppError = new Error(`Resource error: Scorecard for session ${sessionId} not found.`);
      error.statusCode = 404;
      return next(error);
    }

    res.json({
      success: true,
      feedback: scorecard,
    });
  } catch (error) {
    next(error);
  }
});

// Global error fallback middleware
app.use(errorMiddleware);

export default app;
