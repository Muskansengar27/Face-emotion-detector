"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const http_1 = __importDefault(require("http"));
const socket_io_client_1 = require("socket.io-client");
const assert_1 = __importDefault(require("assert"));
const app_1 = __importDefault(require("../api/app"));
const socketServer_1 = require("../websocket/socketServer");
const container_1 = require("../core/container");
const eventBus_1 = require("../core/events/eventBus");
const logger_1 = require("../core/logger/logger");
// Import modules
const model_loader_1 = require("../modules/face-analysis/model-loader");
const face_service_1 = require("../modules/face-analysis/face.service");
const face_gateway_1 = require("../modules/face-analysis/face.gateway");
const faceAnalysis_module_1 = require("../modules/face-analysis/faceAnalysis.module");
const voiceAnalysis_module_1 = require("../modules/voice-analysis/voiceAnalysis.module");
const confidence_module_1 = require("../modules/confidence/confidence.module");
const interviewAgents_module_1 = require("../modules/interview-agents/interviewAgents.module");
const sessions_module_1 = require("../modules/sessions/sessions.module");
const speech_module_1 = require("../modules/speech/speech.module");
const analytics_module_1 = require("../modules/analytics/analytics.module");
const feedback_module_1 = require("../modules/feedback/feedback.module");
// Valid 1x1 pixel base64 image frames
const MOCK_1X1_JPEG_B64 = '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';
const MOCK_1X1_PNG_B64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
async function runTests() {
    logger_1.logger.info('=== STARTING BACKEND INTEGRATION SMOKE TESTS ===');
    // Load models first since active FaceService requires loaded networks
    logger_1.logger.info('Pre-loading face-api networks for smoke test...');
    await model_loader_1.ModelLoader.getInstance().loadModels();
    logger_1.logger.info('✔ Neural networks loaded successfully.');
    // ----------------------------------------------------
    // Test 1: DI Container Registry Verification
    // ----------------------------------------------------
    logger_1.logger.info('Test 1: Verifying dependency container registry...');
    const container = container_1.Container.getInstance();
    container.clear();
    const eventBus = new eventBus_1.EventBus();
    container.register(container_1.TOKENS.EventBus, eventBus);
    const resolvedEventBus = container.resolve(container_1.TOKENS.EventBus);
    assert_1.default.strictEqual(resolvedEventBus, eventBus, 'Dependency resolution failed: EventBus reference mismatch.');
    logger_1.logger.info('✔ Dependency Container tests passed.');
    // ----------------------------------------------------
    // Test 2: Event Bus Pub/Sub Type Safety & Callbacks
    // ----------------------------------------------------
    logger_1.logger.info('Test 2: Verifying type-safe EventBus publishing and subscription...');
    let eventFired = false;
    let receivedPayload = null;
    eventBus.subscribe('SESSION_STARTED', (payload) => {
        eventFired = true;
        receivedPayload = payload;
    });
    eventBus.publish('SESSION_STARTED', {
        sessionId: 'session-t-1',
        userId: 'user-t-1',
        timestamp: 100020003000,
    });
    assert_1.default.strictEqual(eventFired, true, 'EventBus failed to dispatch published event to subscriber.');
    assert_1.default.deepStrictEqual(receivedPayload, {
        sessionId: 'session-t-1',
        userId: 'user-t-1',
        timestamp: 100020003000,
    }, 'EventBus dispatched corrupted or mismatched event payload.');
    logger_1.logger.info('✔ Event Bus tests passed.');
    // ----------------------------------------------------
    // Test 3: Integrated Modular Pipeline (Face/Voice -> Confidence)
    // ----------------------------------------------------
    logger_1.logger.info('Test 3: Verifying visual/vocal stream triggers confidence assessment...');
    const faceAnalysis = new faceAnalysis_module_1.FaceAnalysisModule(eventBus);
    const voiceAnalysis = new voiceAnalysis_module_1.VoiceAnalysisModule(eventBus);
    const confidence = new confidence_module_1.ConfidenceModule(eventBus);
    const analytics = new analytics_module_1.AnalyticsModule(eventBus);
    const feedback = new feedback_module_1.FeedbackModule(eventBus, analytics);
    container.register(container_1.TOKENS.EmotionAnalyzer, faceAnalysis);
    container.register(container_1.TOKENS.VoiceAnalyzer, voiceAnalysis);
    container.register(container_1.TOKENS.ConfidenceEngine, confidence);
    container.register(container_1.TOKENS.AnalyticsService, analytics);
    container.register(container_1.TOKENS.FeedbackService, feedback);
    const testSessionId = 'test-pipeline-session-id';
    let confidenceTriggered = false;
    eventBus.subscribe('CONFIDENCE_UPDATED', (payload) => {
        if (payload.sessionId === testSessionId) {
            confidenceTriggered = true;
            assert_1.default.ok(payload.data.score >= 0 && payload.data.score <= 100, 'Confidence score bounds are invalid.');
            assert_1.default.ok(payload.data.factors.facialEngagement >= 0, 'Facial engagement factor is invalid.');
        }
    });
    // Emulate stream analyzer execution with valid 1x1 JPEG buffer (will result in no face detected, clean fallback)
    const jpegBuffer = Buffer.from(MOCK_1X1_JPEG_B64, 'base64');
    await faceAnalysis.analyzeFace(testSessionId, jpegBuffer);
    await voiceAnalysis.analyzeVoice(testSessionId, Buffer.from('mock-pcm-audio'));
    assert_1.default.strictEqual(confidenceTriggered, true, 'ConfidenceEngine failed to publish confidence score after dual inputs arrived.');
    logger_1.logger.info('✔ Multi-modal analytics flow tests passed.');
    // ----------------------------------------------------
    // Test 4: Express REST Endpoint Verification
    // ----------------------------------------------------
    logger_1.logger.info('Test 4: Verifying Express server health endpoints...');
    // Register remaining controllers
    const sessionsManager = new sessions_module_1.SessionsModule(eventBus);
    container.register(container_1.TOKENS.SessionsManager, sessionsManager);
    const speechToText = new speech_module_1.SpeechModule(eventBus);
    container.register(container_1.TOKENS.SpeechToText, speechToText);
    const interviewAgent = new interviewAgents_module_1.InterviewAgentModule(eventBus, 'HR');
    container.register(container_1.TOKENS.InterviewAgent, interviewAgent);
    const faceService = new face_service_1.FaceService();
    const faceGateway = new face_gateway_1.FaceGateway(faceService);
    container.register(container_1.TOKENS.FaceGateway, faceGateway);
    const server = http_1.default.createServer(app_1.default);
    (0, socketServer_1.initSocketServer)(server);
    // Listen on ephemeral free port
    await new Promise((resolve) => server.listen(0, resolve));
    const address = server.address();
    if (!address || typeof address === 'string') {
        throw new Error('Could not resolve HTTP server ephemeral listening port.');
    }
    const port = address.port;
    const baseUrl = `http://localhost:${port}`;
    logger_1.logger.info(`Test server listening on port: ${port}`);
    await new Promise((resolve, reject) => {
        http_1.default.get(`${baseUrl}/api/health`, (res) => {
            assert_1.default.strictEqual(res.statusCode, 200, `Health check returned non-200 status: ${res.statusCode}`);
            let payloadText = '';
            res.on('data', (c) => payloadText += c);
            res.on('end', () => {
                const body = JSON.parse(payloadText);
                assert_1.default.strictEqual(body.status, 'ok', 'Health status field did not match expectation.');
                resolve();
            });
        }).on('error', reject);
    });
    logger_1.logger.info('✔ Express REST health check verified.');
    // ----------------------------------------------------
    // Test 5: Socket.IO Session Streaming and Realtime agent responses
    // ----------------------------------------------------
    logger_1.logger.info('Test 5: Verifying real-time Socket.IO stream communication...');
    const clientSocket = (0, socket_io_client_1.io)(baseUrl);
    await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
            clientSocket.close();
            reject(new Error('Socket.IO client connection timeout.'));
        }, 4000);
        clientSocket.on('connect', () => {
            logger_1.logger.info('Socket.IO test client connected.');
            clearTimeout(timeout);
            resolve();
        });
    });
    // Test active emotion-analysis event handler
    logger_1.logger.info('Testing socket emotion-analysis base64 frame event...');
    clientSocket.emit('emotion-analysis', {
        sessionId: testSessionId,
        image: `data:image/jpeg;base64,${MOCK_1X1_JPEG_B64}`
    });
    await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
            clientSocket.close();
            reject(new Error('Socket.IO emotion-analysis-result callback timed out.'));
        }, 5000);
        clientSocket.on('emotion-analysis-result', (res) => {
            assert_1.default.ok(res.timestamp > 0, 'Response timestamp is missing.');
            assert_1.default.ok(typeof res.dominantEmotion === 'string', 'Response dominantEmotion is missing or not a string.');
            assert_1.default.ok(typeof res.emotions === 'object', 'Response emotions mapping is missing.');
            logger_1.logger.info(`Received Socket emotion-analysis payload: dominant="${res.dominantEmotion}"`);
            clearTimeout(timeout);
            resolve();
        });
    });
    // Test PNG format support
    logger_1.logger.info('Testing PNG file frame decode...');
    clientSocket.emit('emotion-analysis', {
        sessionId: testSessionId,
        image: `data:image/png;base64,${MOCK_1X1_PNG_B64}`
    }, (ackRes) => {
        assert_1.default.ok(ackRes.timestamp > 0, 'Acknowledgement callback payload check failed.');
        logger_1.logger.info('✔ Client acknowledgement callback invoked for emotion-analysis PNG.');
    });
    // Wait a moment for callback acknowledgment to be received
    await new Promise((resolve) => setTimeout(resolve, 500));
    clientSocket.close();
    // Close Server
    await new Promise((resolve) => server.close(() => resolve()));
    logger_1.logger.info('✔ Socket.IO connection and streaming pipelines verified.');
    logger_1.logger.info('=== ALL INTEGRATION SMOKE TESTS COMPLETED SUCCESSFULLY ===');
}
runTests().catch((error) => {
    logger_1.logger.error('❌ Integration smoke tests encountered critical failures:');
    console.error(error);
    process.exit(1);
});
