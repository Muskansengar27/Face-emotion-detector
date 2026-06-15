"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.FeedbackModule = void 0;
const logger_1 = require("../../core/logger/logger");
class FeedbackModule {
    eventBus;
    analyticsModule;
    feedbackStore = new Map();
    constructor(eventBus, analyticsModule) {
        this.eventBus = eventBus;
        this.analyticsModule = analyticsModule;
        this.setupSubscriptions();
    }
    setupSubscriptions() {
        this.eventBus.subscribe('SESSION_ENDED', (payload) => {
            this.generateFeedback(payload.sessionId);
        });
    }
    generateFeedback(sessionId) {
        logger_1.logger.info(`[FeedbackModule] Generating summary feedback scorecard for session: ${sessionId}`);
        const stats = this.analyticsModule.getSessionStats(sessionId);
        let avgConfidence = 70;
        let faceSummary = 'Maintained composed visual expressions.';
        let voiceSummary = 'Audible pacing remained consistent.';
        const tips = ['Aim to sustain eye contact when framing replies.'];
        if (stats && stats.confidences.length > 0) {
            const sum = stats.confidences.reduce((acc, c) => acc + c.score, 0);
            avgConfidence = Math.round(sum / stats.confidences.length);
        }
        if (stats && stats.faces.length > 0) {
            const avgAttention = stats.faces.reduce((acc, f) => acc + f.attentionScore, 0) / stats.faces.length;
            if (avgAttention < 0.8) {
                faceSummary = 'Gaze drifted away from the primary region multiple times.';
                tips.push('Position the camera directly at eye-level to improve attention scores.');
            }
            else {
                faceSummary = 'Visual posture indicated strong focus and active attention.';
            }
        }
        if (stats && stats.voices.length > 0) {
            const avgRate = stats.voices.reduce((acc, v) => acc + v.speakingRate, 0) / stats.voices.length;
            if (avgRate > 140) {
                voiceSummary = 'Cadence was slightly rapid.';
                tips.push('Introduce conversational pauses between sentences to sound more natural.');
            }
            else {
                voiceSummary = 'Comfortable speech cadence and voice stability observed.';
            }
        }
        const scorecard = {
            sessionId,
            overallScore: avgConfidence,
            faceSummary,
            voiceSummary,
            tips,
        };
        this.feedbackStore.set(sessionId, scorecard);
        logger_1.logger.info(`[FeedbackModule] Finalized feedback for session ${sessionId}. Overall Score: ${scorecard.overallScore}`);
        return scorecard;
    }
    /**
     * Retrieves generated feedback scorecard for an ended session.
     */
    getFeedback(sessionId) {
        return this.feedbackStore.get(sessionId);
    }
}
exports.FeedbackModule = FeedbackModule;
