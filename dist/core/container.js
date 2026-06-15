"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Container = exports.TOKENS = void 0;
exports.TOKENS = {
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
class Container {
    static instance;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    services = new Map();
    constructor() { }
    /**
     * Get singleton instance of the dependency container.
     */
    static getInstance() {
        if (!Container.instance) {
            Container.instance = new Container();
        }
        return Container.instance;
    }
    /**
     * Register a service instance with a token.
     */
    register(token, instance) {
        this.services.set(token, instance);
    }
    /**
     * Resolve a service instance by its token.
     */
    resolve(token) {
        const service = this.services.get(token);
        if (!service) {
            throw new Error(`Dependency resolve failed: Service registered under token '${token}' not found.`);
        }
        return service;
    }
    /**
     * Clear all registered services. Useful for testing isolation.
     */
    clear() {
        this.services.clear();
    }
}
exports.Container = Container;
