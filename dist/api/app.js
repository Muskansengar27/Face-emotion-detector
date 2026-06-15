"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const crypto_1 = __importDefault(require("crypto"));
const container_1 = require("../core/container");
const errorMiddleware_1 = require("../core/api/middleware/errorMiddleware");
const app = (0, express_1.default)();
app.use((0, cors_1.default)());
app.use(express_1.default.json());
// API health endpoint
app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: Date.now() });
});
// Session start API
app.post('/api/sessions/start', (req, res, next) => {
    try {
        const { userId } = req.body;
        if (!userId || typeof userId !== 'string') {
            const error = new Error('Payload error: userId parameter must be a non-empty string.');
            error.statusCode = 400;
            return next(error);
        }
        const container = container_1.Container.getInstance();
        const sessions = container.resolve(container_1.TOKENS.SessionsManager);
        const sessionId = crypto_1.default.randomUUID();
        const session = sessions.startSession(sessionId, userId);
        res.status(201).json({
            success: true,
            sessionId: session.id,
            userId: session.userId,
            startedAt: session.startedAt,
        });
    }
    catch (error) {
        next(error);
    }
});
// Session end API
app.post('/api/sessions/:sessionId/end', (req, res, next) => {
    try {
        const { sessionId } = req.params;
        if (!sessionId) {
            const error = new Error('Missing parameter: sessionId is required.');
            error.statusCode = 400;
            return next(error);
        }
        const container = container_1.Container.getInstance();
        const sessions = container.resolve(container_1.TOKENS.SessionsManager);
        const feedback = container.resolve(container_1.TOKENS.FeedbackService);
        const session = sessions.endSession(sessionId);
        const scorecard = feedback.getFeedback(sessionId);
        res.json({
            success: true,
            sessionId: session.id,
            endedAt: session.endedAt,
            feedback: scorecard || null,
        });
    }
    catch (error) {
        next(error);
    }
});
// Retrieve aggregated session metrics
app.get('/api/sessions/:sessionId/analytics', (req, res, next) => {
    try {
        const { sessionId } = req.params;
        if (!sessionId) {
            const error = new Error('Missing parameter: sessionId is required.');
            error.statusCode = 400;
            return next(error);
        }
        const container = container_1.Container.getInstance();
        const analytics = container.resolve(container_1.TOKENS.AnalyticsService);
        const stats = analytics.getSessionStats(sessionId);
        if (!stats) {
            const error = new Error(`Resource error: Analytics log for session ${sessionId} not found.`);
            error.statusCode = 404;
            return next(error);
        }
        res.json({
            success: true,
            analytics: stats,
        });
    }
    catch (error) {
        next(error);
    }
});
// Retrieve final score summary
app.get('/api/sessions/:sessionId/feedback', (req, res, next) => {
    try {
        const { sessionId } = req.params;
        if (!sessionId) {
            const error = new Error('Missing parameter: sessionId is required.');
            error.statusCode = 400;
            return next(error);
        }
        const container = container_1.Container.getInstance();
        const feedback = container.resolve(container_1.TOKENS.FeedbackService);
        const scorecard = feedback.getFeedback(sessionId);
        if (!scorecard) {
            const error = new Error(`Resource error: Scorecard for session ${sessionId} not found.`);
            error.statusCode = 404;
            return next(error);
        }
        res.json({
            success: true,
            feedback: scorecard,
        });
    }
    catch (error) {
        next(error);
    }
});
// Global error fallback middleware
app.use(errorMiddleware_1.errorMiddleware);
exports.default = app;
