import { EmotionAnalyzer, FaceAnalysisResult } from '../../core/interfaces/interfaces';
import { EventBus } from '../../core/events/eventBus';
import { FaceService } from './face.service';
import { logger } from '../../core/logger/logger';

export class FaceAnalysisModule implements EmotionAnalyzer {
  private faceService = new FaceService();

  constructor(private eventBus: EventBus) {}

  /**
   * Run face-api.js neural network inference on raw frame buffer.
   */
  async analyzeFace(sessionId: string, frame: Buffer): Promise<FaceAnalysisResult> {
    logger.debug(`[FaceAnalysisModule] Executing active face analysis for session: ${sessionId} (${frame.length} bytes)`);

    const result = await this.faceService.analyzeFrame(frame);

    // If no face detected, return neutral emotion baseline
    if (!result.faceDetected || !result.dominantEmotion || !result.emotions) {
      const emptyResult: FaceAnalysisResult = {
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
    const faceResult: FaceAnalysisResult = {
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
