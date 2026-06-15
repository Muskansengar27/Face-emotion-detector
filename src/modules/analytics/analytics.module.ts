import { EventBus } from '../../core/events/eventBus';
import { 
  FaceAnalysisResult, 
  VoiceAnalysisResult, 
  ConfidenceScore 
} from '../../core/interfaces/interfaces';
import { logger } from '../../core/logger/logger';

export interface SessionAnalytics {
  sessionId: string;
  faces: FaceAnalysisResult[];
  voices: VoiceAnalysisResult[];
  confidences: ConfidenceScore[];
}

export class AnalyticsModule {
  private analyticsStore = new Map<string, SessionAnalytics>();

  constructor(private eventBus: EventBus) {
    this.setupSubscriptions();
  }

  private setupSubscriptions(): void {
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
      logger.info(`[AnalyticsModule] Aggregated confidence update for session ${payload.sessionId} (Latest score: ${payload.data.score})`);
    });
  }

  private getOrCreateStats(sessionId: string): SessionAnalytics {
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
  getSessionStats(sessionId: string): SessionAnalytics | undefined {
    return this.analyticsStore.get(sessionId);
  }
}
