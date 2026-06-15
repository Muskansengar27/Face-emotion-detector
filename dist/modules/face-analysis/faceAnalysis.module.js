"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.FaceAnalysisModule = void 0;
const face_service_1 = require("./face.service");
const logger_1 = require("../../core/logger/logger");
class FaceAnalysisModule {
    eventBus;
    faceService = new face_service_1.FaceService();
    constructor(eventBus) {
        this.eventBus = eventBus;
    }
    /**
     * Run face-api.js neural network inference on raw frame buffer.
     */
    async analyzeFace(sessionId, frame) {
        logger_1.logger.debug(`[FaceAnalysisModule] Executing active face analysis for session: ${sessionId} (${frame.length} bytes)`);
        const result = await this.faceService.analyzeFrame(frame);
        // If no face detected, return neutral emotion baseline
        if (!result.faceDetected || !result.dominantEmotion || !result.emotions) {
            const emptyResult = {
                emotions: {
                    happy: 0,
                    sad: 0,
                    angry: 0,
                    surprised: 0,
                    fearful: 0,
                    neutral: 1.0,
                },
                attentionScore: 0.0,
                timestamp: Date.now(),
            };
            this.eventBus.publish('FACE_ANALYZED', { sessionId, data: emptyResult });
            return emptyResult;
        }
        // Map computed emotions onto FaceAnalysisResult
        const faceResult = {
            emotions: result.emotions,
            // Heuristic attention score: Neutral or happy faces indicate focus
            attentionScore: Math.min(1.0, (result.emotions.neutral * 0.8) + (result.emotions.happy * 0.2) + 0.1),
            timestamp: Date.now(),
        };
        // Publish analytical result to event bus for other subscribers (like Confidence Engine)
        this.eventBus.publish('FACE_ANALYZED', { sessionId, data: faceResult });
        return faceResult;
    }
}
exports.FaceAnalysisModule = FaceAnalysisModule;
