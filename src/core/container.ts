export const TOKENS = {
  EventBus: 'EventBus',
  EmotionAnalyzer: 'EmotionAnalyzer',
  VoiceAnalyzer: 'VoiceAnalyzer',
  ConfidenceEngine: 'ConfidenceEngine',
  InterviewAgent: 'InterviewAgent',
  SessionsManager: 'SessionsManager',
  SpeechToText: 'SpeechToText',
  AnalyticsService: 'AnalyticsService',
  FeedbackService: 'FeedbackService',
  FaceGateway: 'FaceGateway',
};

export class Container {
  private static instance: Container;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private services = new Map<string, any>();

  private constructor() {}

  /**
   * Get singleton instance of the dependency container.
   */
  static getInstance(): Container {
    if (!Container.instance) {
      Container.instance = new Container();
    }
    return Container.instance;
  }

  /**
   * Register a service instance with a token.
   */
  register<T>(token: string, instance: T): void {
    this.services.set(token, instance);
  }

  /**
   * Resolve a service instance by its token.
   */
  resolve<T>(token: string): T {
    const service = this.services.get(token);
    if (!service) {
      throw new Error(`Dependency resolve failed: Service registered under token '${token}' not found.`);
    }
    return service as T;
  }

  /**
   * Clear all registered services. Useful for testing isolation.
   */
  clear(): void {
    this.services.clear();
  }
}
