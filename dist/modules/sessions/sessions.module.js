"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SessionsModule = void 0;
const logger_1 = require("../../core/logger/logger");
class SessionsModule {
    eventBus;
    activeSessions = new Map();
    constructor(eventBus) {
        this.eventBus = eventBus;
    }
    /**
     * Spawns a new active coaching session.
     */
    startSession(sessionId, userId) {
        logger_1.logger.info(`[SessionsModule] Starting coach session: ${sessionId} (User: ${userId})`);
        const session = {
            id: sessionId,
            userId,
            startedAt: Date.now(),
            isActive: true,
        };
        this.activeSessions.set(sessionId, session);
        this.eventBus.publish('SESSION_STARTED', {
            sessionId,
            userId,
            timestamp: session.startedAt,
        });
        return session;
    }
    /**
     * Finalizes an active coaching session.
     */
    endSession(sessionId) {
        logger_1.logger.info(`[SessionsModule] Stopping coach session: ${sessionId}`);
        const session = this.activeSessions.get(sessionId);
        if (!session) {
            throw new Error(`End session failed: Session '${sessionId}' is not active or does not exist.`);
        }
        session.isActive = false;
        session.endedAt = Date.now();
        this.activeSessions.delete(sessionId);
        this.eventBus.publish('SESSION_ENDED', {
            sessionId,
            timestamp: session.endedAt,
        });
        return session;
    }
    /**
     * Checks if session exists and is active.
     */
    getSession(sessionId) {
        return this.activeSessions.get(sessionId);
    }
}
exports.SessionsModule = SessionsModule;
