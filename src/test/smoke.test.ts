import http from 'http';
import { io as clientIo } from 'socket.io-client';
import assert from 'assert';
import { PNG } from 'pngjs';
import app from '../api/app';
import { initSocketServer } from '../websocket/socketServer';
import { Container, TOKENS } from '../core/container';
import { EventBus } from '../core/events/eventBus';
import { logger } from '../core/logger/logger';

// Import modules
import { ModelLoader } from '../modules/face-analysis/model-loader';
import { FaceService } from '../modules/face-analysis/face.service';
import { FaceGateway } from '../modules/face-analysis/face.gateway';
import { FaceAnalysisModule } from '../modules/face-analysis/faceAnalysis.module';
import { VoiceAnalysisModule } from '../modules/voice-analysis/voiceAnalysis.module';
import { ConfidenceModule } from '../modules/confidence/confidence.module';
import { InterviewAgentModule } from '../modules/interview-agents/interviewAgents.module';
import { SessionsModule } from '../modules/sessions/sessions.module';
import { SpeechModule } from '../modules/speech/speech.module';
import { AnalyticsModule } from '../modules/analytics/analytics.module';
import { FeedbackModule } from '../modules/feedback/feedback.module';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const jpegEncoder = require('jpeg-js');

async function runTests(): Promise<void> {
  logger.info('=== STARTING BACKEND INTEGRATION SMOKE TESTS ===');

  // Load models first since active FaceService requires loaded networks
  logger.info('Pre-loading face-api networks for smoke test...');
  await ModelLoader.getInstance().loadModels();
  logger.info('✔ Neural networks loaded successfully.');

  // Generate valid mock JPEG and PNG buffers dynamically in memory
  logger.info('Generating valid JPEG and PNG mock frames in memory...');
  
  // Create 4x4 RGBA white pixel buffer
  const rawPixelData = {
    data: Buffer.alloc(4 * 4 * 4, 255), // 64 bytes total
    width: 4,
    height: 4,
  };
  const mockJpegBuffer = jpegEncoder.encode(rawPixelData, 80).data as Buffer;

  const pngObj = new PNG({ width: 4, height: 4 });
  pngObj.data.fill(255);
  const mockPngBuffer = PNG.sync.write(pngObj);

  logger.info(`✔ Generated mock JPEG (${mockJpegBuffer.length} bytes) and PNG (${mockPngBuffer.length} bytes).`);

  // ----------------------------------------------------
  // Test 1: DI Container Registry Verification
  // ----------------------------------------------------
  logger.info('Test 1: Verifying dependency container registry...');
  const container = Container.getInstance();
  container.clear();

  const eventBus = new EventBus();
  container.register(TOKENS.EventBus, eventBus);

  const resolvedEventBus = container.resolve<EventBus>(TOKENS.EventBus);
  assert.strictEqual(resolvedEventBus, eventBus, 'Dependency resolution failed: EventBus reference mismatch.');
  logger.info('✔ Dependency Container tests passed.');

  // ----------------------------------------------------
  // Test 2: Event Bus Pub/Sub Type Safety & Callbacks
  // ----------------------------------------------------
  logger.info('Test 2: Verifying type-safe EventBus publishing and subscription...');
  let eventFired = false;
  let receivedPayload: { sessionId: string; userId: string; timestamp: number } | null = null;

  eventBus.subscribe('SESSION_STARTED', (payload) => {
    eventFired = true;
    receivedPayload = payload;
  });

  eventBus.publish('SESSION_STARTED', {
    sessionId: 'session-t-1',
    userId: 'user-t-1',
    timestamp: 100020003000,
  });

  assert.strictEqual(eventFired, true, 'EventBus failed to dispatch published event to subscriber.');
  assert.deepStrictEqual(receivedPayload, {
    sessionId: 'session-t-1',
    userId: 'user-t-1',
    timestamp: 100020003000,
  }, 'EventBus dispatched corrupted or mismatched event payload.');
  logger.info('✔ Event Bus tests passed.');

  // ----------------------------------------------------
  // Test 3: Integrated Modular Pipeline (Face/Voice -> Confidence)
  // ----------------------------------------------------
  logger.info('Test 3: Verifying visual/vocal stream triggers confidence assessment...');
  const faceAnalysis = new FaceAnalysisModule(eventBus);
  const voiceAnalysis = new VoiceAnalysisModule(eventBus);
  const confidence = new ConfidenceModule(eventBus);
  const analytics = new AnalyticsModule(eventBus);
  const feedback = new FeedbackModule(eventBus, analytics);

  container.register(TOKENS.EmotionAnalyzer, faceAnalysis);
  container.register(TOKENS.VoiceAnalyzer, voiceAnalysis);
  container.register(TOKENS.ConfidenceEngine, confidence);
  container.register(TOKENS.AnalyticsService, analytics);
  container.register(TOKENS.FeedbackService, feedback);

  const testSessionId = 'test-pipeline-session-id';
  let confidenceTriggered = false;

  eventBus.subscribe('CONFIDENCE_UPDATED', (payload) => {
    if (payload.sessionId === testSessionId) {
      confidenceTriggered = true;
      assert.ok(payload.data.score >= 0 && payload.data.score <= 100, 'Confidence score bounds are invalid.');
      assert.ok(payload.data.factors.facialEngagement >= 0, 'Facial engagement factor is invalid.');
    }
  });

  // Emulate stream analyzer execution with our valid JPEG buffer
  await faceAnalysis.analyzeFace(testSessionId, mockJpegBuffer);
  await voiceAnalysis.analyzeVoice(testSessionId, Buffer.from('mock-pcm-audio'));

  assert.strictEqual(confidenceTriggered, true, 'ConfidenceEngine failed to publish confidence score after dual inputs arrived.');
  logger.info('✔ Multi-modal analytics flow tests passed.');

  // ----------------------------------------------------
  // Test 4: Express REST Endpoint Verification
  // ----------------------------------------------------
  logger.info('Test 4: Verifying Express server health endpoints...');
  
  // Register remaining controllers
  const sessionsManager = new SessionsModule(eventBus);
  container.register(TOKENS.SessionsManager, sessionsManager);

  const speechToText = new SpeechModule(eventBus);
  container.register(TOKENS.SpeechToText, speechToText);

  const interviewAgent = new InterviewAgentModule(eventBus, 'HR');
  container.register(TOKENS.InterviewAgent, interviewAgent);

  const faceService = new FaceService();
  const faceGateway = new FaceGateway(faceService);
  container.register(TOKENS.FaceGateway, faceGateway);

  const server = http.createServer(app);
  initSocketServer(server);

  // Listen on ephemeral free port
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const address = server.address();
  if (!address || typeof address === 'string') {
    throw new Error('Could not resolve HTTP server ephemeral listening port.');
  }

  const port = address.port;
  const baseUrl = `http://localhost:${port}`;
  logger.info(`Test server listening on port: ${port}`);

  await new Promise<void>((resolve, reject) => {
    http.get(`${baseUrl}/api/health`, (res) => {
      assert.strictEqual(res.statusCode, 200, `Health check returned non-200 status: ${res.statusCode}`);
      let payloadText = '';
      res.on('data', (c) => payloadText += c);
      res.on('end', () => {
        const body = JSON.parse(payloadText);
        assert.strictEqual(body.status, 'ok', 'Health status field did not match expectation.');
        resolve();
      });
    }).on('error', reject);
  });
  logger.info('✔ Express REST health check verified.');

  // ----------------------------------------------------
  // Test 5: Socket.IO Session Streaming and Realtime agent responses
  // ----------------------------------------------------
  logger.info('Test 5: Verifying real-time Socket.IO stream communication...');
  const clientSocket = clientIo(baseUrl);

  await new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(() => {
      clientSocket.close();
      reject(new Error('Socket.IO client connection timeout.'));
    }, 4000);

    clientSocket.on('connect', () => {
      logger.info('Socket.IO test client connected.');
      clearTimeout(timeout);
      resolve();
    });
  });

  // Test active emotion-analysis event handler
  logger.info('Testing socket emotion-analysis base64 frame event...');
  clientSocket.emit('emotion-analysis', {
    sessionId: testSessionId,
    image: `data:image/jpeg;base64,${mockJpegBuffer.toString('base64')}`
  });

  await new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(() => {
      clientSocket.close();
      reject(new Error('Socket.IO emotion-analysis-result callback timed out.'));
    }, 5000);

    clientSocket.on('emotion-analysis-result', (res: { timestamp: number; dominantEmotion: string; emotions: Record<string, number> }) => {
      assert.ok(res.timestamp > 0, 'Response timestamp is missing.');
      assert.ok(typeof res.dominantEmotion === 'string', 'Response dominantEmotion is missing or not a string.');
      assert.ok(typeof res.emotions === 'object', 'Response emotions mapping is missing.');
      logger.info(`Received Socket emotion-analysis payload: dominant="${res.dominantEmotion}"`);
      clearTimeout(timeout);
      resolve();
    });
  });

  // Test PNG format support
  logger.info('Testing PNG file frame decode...');
  clientSocket.emit('emotion-analysis', {
    sessionId: testSessionId,
    image: `data:image/png;base64,${mockPngBuffer.toString('base64')}`
  }, (ackRes: { timestamp: number; dominantEmotion: string }) => {
    assert.ok(ackRes.timestamp > 0, 'Acknowledgement callback payload check failed.');
    logger.info('✔ Client acknowledgement callback invoked for emotion-analysis PNG.');
  });

  // Wait a moment for callback acknowledgment to be received
  await new Promise<void>((resolve) => setTimeout(resolve, 500));

  clientSocket.close();
  
  // Close Server
  await new Promise<void>((resolve) => server.close(() => resolve()));
  logger.info('✔ Socket.IO connection and streaming pipelines verified.');
  logger.info('=== ALL INTEGRATION SMOKE TESTS COMPLETED SUCCESSFULLY ===');
}

runTests().catch((error) => {
  logger.error('❌ Integration smoke tests encountered critical failures:');
  console.error(error);
  process.exit(1);
});
