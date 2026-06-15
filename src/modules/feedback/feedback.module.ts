import { EventBus } from '../../core/events/eventBus';
import { AnalyticsModule } from '../analytics/analytics.module';
import { logger } from '../../core/logger/logger';

export interface FeedbackScorecard {
  sessionId: string;
  overallScore: number;
  faceSummary: string;
  voiceSummary: string;
  tips: string[];
}

export class FeedbackModule {
  private feedbackStore = new Map<string, FeedbackScorecard>();

  constructor(
    private eventBus: EventBus,
    private analyticsModule: AnalyticsModule
  ) {
    this.setupSubscriptions();
  }

  private setupSubscriptions(): void {
    this.eventBus.subscribe('SESSION_ENDED', (payload) => {
      this.generateFeedback(payload.sessionId);
    });
  }

  private generateFeedback(sessionId: string): FeedbackScorecard {
    logger.info(`[FeedbackModule] Generating summary feedback scorecard for session: ${sessionId}`);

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
      } else {
        faceSummary = 'Visual posture indicated strong focus and active attention.';
      }
    }

    if (stats && stats.voices.length > 0) {
      const avgRate = stats.voices.reduce((acc, v) => acc + v.speakingRate, 0) / stats.voices.length;
      if (avgRate > 140) {
        voiceSummary = 'Cadence was slightly rapid.';
        tips.push('Introduce conversational pauses between sentences to sound more natural.');
      } else {
        voiceSummary = 'Comfortable speech cadence and voice stability observed.';
      }
    }

    const scorecard: FeedbackScorecard = {
      sessionId,
      overallScore: avgConfidence,
      faceSummary,
      voiceSummary,
      tips,
    };

    this.feedbackStore.set(sessionId, scorecard);
    logger.info(`[FeedbackModule] Finalized feedback for session ${sessionId}. Overall Score: ${scorecard.overallScore}`);

    return scorecard;
  }

  /**
   * Retrieves generated feedback scorecard for an ended session.
   */
  getFeedback(sessionId: string): FeedbackScorecard | undefined {
    return this.feedbackStore.get(sessionId);
  }
}
