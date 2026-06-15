"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AnalyticsModule = void 0;
const logger_1 = require("../../core/logger/logger");
class AnalyticsModule {
    eventBus;
    analyticsStore = new Map();
    constructor(eventBus) {
        this.eventBus = eventBus;
        this.setupSubscriptions();
    }
    setupSubscriptions() {
        this.eventBus.subscribe('FACE_ANALYZED', (payload) => {
            const stats = this.getOrCreateStats(payload.sessionId);
            stats.faces.push(payload.data);
        });
        this.eventBus.subscribe('VOICE_ANALYZED', (payload) => {
            const stats = this.getOrCreateStats(payload.sessionId);
            stats.voices.push(payload.data);
        });
        this.eventBus.subscribe('CONFIDENCE_UPDATED', (payload) => {
            const stats = this.getOrCreateStats(payload.sessionId);
            stats.confidences.push(payload.data);
            logger_1.logger.info(`[AnalyticsModule] Aggregated confidence update for session ${payload.sessionId} (Latest score: ${payload.data.score})`);
        });
    }
    getOrCreateStats(sessionId) {
        let stats = this.analyticsStore.get(sessionId);
        if (!stats) {
            stats = {
                sessionId,
                faces: [],
                voices: [],
                confidences: [],
            };
            this.analyticsStore.set(sessionId, stats);
        }
        return stats;
    }
    /**
     * Retrieves historical analytics logged for a session.
     */
    getSessionStats(sessionId) {
        return this.analyticsStore.get(sessionId);
    }
}
exports.AnalyticsModule = AnalyticsModule;
