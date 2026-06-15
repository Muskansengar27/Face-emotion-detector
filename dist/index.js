"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const http_1 = __importDefault(require("http"));
const app_1 = __importDefault(require("./api/app"));
const socketServer_1 = require("./websocket/socketServer");
const container_1 = require("./core/container");
const eventBus_1 = require("./core/events/eventBus");
const config_1 = require("./core/config/config");
const logger_1 = require("./core/logger/logger");
// Import modules
const model_loader_1 = require("./modules/face-analysis/model-loader");
const face_service_1 = require("./modules/face-analysis/face.service");
const face_gateway_1 = require("./modules/face-analysis/face.gateway");
const faceAnalysis_module_1 = require("./modules/face-analysis/faceAnalysis.module");
const voiceAnalysis_module_1 = require("./modules/voice-analysis/voiceAnalysis.module");
const confidence_module_1 = require("./modules/confidence/confidence.module");
const interviewAgents_module_1 = require("./modules/interview-agents/interviewAgents.module");
const sessions_module_1 = require("./modules/sessions/sessions.module");
const speech_module_1 = require("./modules/speech/speech.module");
const analytics_module_1 = require("./modules/analytics/analytics.module");
const feedback_module_1 = require("./modules/feedback/feedback.module");
async function bootstrap() {
    logger_1.logger.info('Initializing AI Interview Coach platform backend framework...');
    // 1. Load face-api networks once at server start
    const modelLoader = model_loader_1.ModelLoader.getInstance();
    try {
        await modelLoader.loadModels();
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : 'Unknown model load error';
        logger_1.logger.error(`[Bootstrap] Failed to load visual models at boot. Exiting process. Error: ${msg}`);
        process.exit(1);
    }
    // 2. Instantiation of DI container
    const container = container_1.Container.getInstance();
    // 3. Instantiate and Register Core Event Bus
    const eventBus = new eventBus_1.EventBus();
    container.register(container_1.TOKENS.EventBus, eventBus);
    // 4. Instantiate Face Service and Face Gateway
    const faceAnalysis = new faceAnalysis_module_1.FaceAnalysisModule(eventBus);
    container.register(container_1.TOKENS.EmotionAnalyzer, faceAnalysis);
    const faceService = new face_service_1.FaceService();
    const faceGateway = new face_gateway_1.FaceGateway(faceService);
    container.register(container_1.TOKENS.FaceGateway, faceGateway);
    const voiceAnalysis = new voiceAnalysis_module_1.VoiceAnalysisModule(eventBus);
    container.register(container_1.TOKENS.VoiceAnalyzer, voiceAnalysis);
    // Confidence module subscribes internally to FACE_ANALYZED and VOICE_ANALYZED events
    const confidence = new confidence_module_1.ConfidenceModule(eventBus);
    container.register(container_1.TOKENS.ConfidenceEngine, confidence);
    // Initialize and register basic HR Interview Agent as default
    const interviewAgent = new interviewAgents_module_1.InterviewAgentModule(eventBus, 'HR');
    container.register(container_1.TOKENS.InterviewAgent, interviewAgent);
    const sessionsManager = new sessions_module_1.SessionsModule(eventBus);
    container.register(container_1.TOKENS.SessionsManager, sessionsManager);
    const speechToText = new speech_module_1.SpeechModule(eventBus);
    container.register(container_1.TOKENS.SpeechToText, speechToText);
    const analyticsService = new analytics_module_1.AnalyticsModule(eventBus);
    container.register(container_1.TOKENS.AnalyticsService, analyticsService);
    // Feedback service requires direct access to Analytics to generate final summaries
    const feedbackService = new feedback_module_1.FeedbackModule(eventBus, analyticsService);
    container.register(container_1.TOKENS.FeedbackService, feedbackService);
    logger_1.logger.info('All modules instantiated and registered with DI container successfully.');
    // 5. Create server instance
    const server = http_1.default.createServer(app_1.default);
    // 6. Initialize socket.io layer
    (0, socketServer_1.initSocketServer)(server);
    // 7. Bind listener
    server.listen(config_1.config.port, () => {
        logger_1.logger.info(`Server successfully bound in [${config_1.config.env}] mode. Address: http://localhost:${config_1.config.port}`);
    });
}
bootstrap().catch((err) => {
    const msg = err instanceof Error ? err.message : 'Fatal crash';
    logger_1.logger.error(`Critical error during server boot sequence: ${msg}`);
});
