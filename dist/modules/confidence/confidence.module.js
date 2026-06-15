"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ConfidenceModule = void 0;
const logger_1 = require("../../core/logger/logger");
class ConfidenceModule {
    eventBus;
    latestFace = new Map();
    latestVoice = new Map();
    constructor(eventBus) {
        this.eventBus = eventBus;
        this.setupSubscriptions();
    }
    setupSubscriptions() {
        this.eventBus.subscribe('FACE_ANALYZED', (payload) => {
            this.latestFace.set(payload.sessionId, payload.data);
            this.processUpdate(payload.sessionId);
        });
        this.eventBus.subscribe('VOICE_ANALYZED', (payload) => {
            this.latestVoice.set(payload.sessionId, payload.data);
            this.processUpdate(payload.sessionId);
        });
    }
    async processUpdate(sessionId) {
        const face = this.latestFace.get(sessionId);
        const voice = this.latestVoice.get(sessionId);
        // If both modal metrics are received, trigger confidence computation
        if (face && voice) {
            const confidence = await this.computeConfidence(sessionId, face, voice);
            this.eventBus.publish('CONFIDENCE_UPDATED', {
                sessionId,
                data: confidence
            });
            // Clear cache for next cycle
            this.latestFace.delete(sessionId);
            this.latestVoice.delete(sessionId);
        }
    }
    /**
     * Orchestrates combining facial signals and vocal signals to estimate confidence.
     */
    async computeConfidence(sessionId, faceData, voiceData) {
        logger_1.logger.debug(`[ConfidenceModule] Computing aggregate confidence for session: ${sessionId}`);
        let facialEngagement = 70;
        let voiceStability = 70;
        let speechClarity = 75;
        if (faceData) {
            // Higher attention score and neutral/positive feelings map to high engagement
            const attention = faceData.attentionScore * 100;
            const positiveFeelings = (faceData.emotions.happy + faceData.emotions.neutral) * 100;
            facialEngagement = Math.min(100, Math.round(attention * 0.7 + positiveFeelings * 0.3));
        }
        if (voiceData) {
            // Voice stability hinges on calm vs anxious levels
            voiceStability = Math.round((voiceData.emotions.calm * 80) + ((1 - voiceData.emotions.anxious) * 20));
            // Perfect speaking rate is ~130 WPM
            const rateDiff = Math.abs(130 - voiceData.speakingRate);
            speechClarity = Math.max(50, Math.round(100 - (rateDiff * 0.8)));
        }
        const score = Math.round((facialEngagement + voiceStability + speechClarity) / 3);
        return {
            score,
            factors: {
                voiceStability,
                facialEngagement,
                speechClarity,
            },
            timestamp: Date.now(),
        };
    }
}
exports.ConfidenceModule = ConfidenceModule;
