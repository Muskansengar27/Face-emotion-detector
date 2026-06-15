import http from 'http';
import app from './api/app';
import { initSocketServer } from './websocket/socketServer';
import { Container, TOKENS } from './core/container';
import { EventBus } from './core/events/eventBus';
import { config } from './core/config/config';
import { logger } from './core/logger/logger';

// Import modules
import { ModelLoader } from './modules/face-analysis/model-loader';
import { FaceService } from './modules/face-analysis/face.service';
import { FaceGateway } from './modules/face-analysis/face.gateway';
import { FaceAnalysisModule } from './modules/face-analysis/faceAnalysis.module';
import { VoiceAnalysisModule } from './modules/voice-analysis/voiceAnalysis.module';
import { ConfidenceModule } from './modules/confidence/confidence.module';
import { InterviewAgentModule } from './modules/interview-agents/interviewAgents.module';
import { SessionsModule } from './modules/sessions/sessions.module';
import { SpeechModule } from './modules/speech/speech.module';
import { AnalyticsModule } from './modules/analytics/analytics.module';
import { FeedbackModule } from './modules/feedback/feedback.module';

async function bootstrap(): Promise<void> {
  logger.info('Initializing AI Interview Coach platform backend framework...');

  // 1. Load face-api networks once at server start
  const modelLoader = ModelLoader.getInstance();
  try {
    await modelLoader.loadModels();
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown model load error';
    logger.error(`[Bootstrap] Failed to load visual models at boot. Exiting process. Error: ${msg}`);
    process.exit(1);
  }

  // 2. Instantiation of DI container
  const container = Container.getInstance();

  // 3. Instantiate and Register Core Event Bus
  const eventBus = new EventBus();
  container.register(TOKENS.EventBus, eventBus);

  // 4. Instantiate Face Service and Face Gateway
  const faceAnalysis = new FaceAnalysisModule(eventBus);
  container.register(TOKENS.EmotionAnalyzer, faceAnalysis);

  const faceService = new FaceService();
  const faceGateway = new FaceGateway(faceService);
  container.register(TOKENS.FaceGateway, faceGateway);

  const voiceAnalysis = new VoiceAnalysisModule(eventBus);
  container.register(TOKENS.VoiceAnalyzer, voiceAnalysis);

  // Confidence module subscribes internally to FACE_ANALYZED and VOICE_ANALYZED events
  const confidence = new ConfidenceModule(eventBus);
  container.register(TOKENS.ConfidenceEngine, confidence);

  // Initialize and register basic HR Interview Agent as default
  const interviewAgent = new InterviewAgentModule(eventBus, 'HR');
  container.register(TOKENS.InterviewAgent, interviewAgent);

  const sessionsManager = new SessionsModule(eventBus);
  container.register(TOKENS.SessionsManager, sessionsManager);

  const speechToText = new SpeechModule(eventBus);
  container.register(TOKENS.SpeechToText, speechToText);

  const analyticsService = new AnalyticsModule(eventBus);
  container.register(TOKENS.AnalyticsService, analyticsService);

  // Feedback service requires direct access to Analytics to generate final summaries
  const feedbackService = new FeedbackModule(eventBus, analyticsService);
  container.register(TOKENS.FeedbackService, feedbackService);

  logger.info('All modules instantiated and registered with DI container successfully.');

  // 5. Create server instance
  const server = http.createServer(app);
  
  // 6. Initialize socket.io layer
  initSocketServer(server);

  // 7. Bind listener
  server.listen(config.port, () => {
    logger.info(`Server successfully bound in [${config.env}] mode. Address: http://localhost:${config.port}`);
  });
}

bootstrap().catch((err) => {
  const msg = err instanceof Error ? err.message : 'Fatal crash';
  logger.error(`Critical error during server boot sequence: ${msg}`);
});

