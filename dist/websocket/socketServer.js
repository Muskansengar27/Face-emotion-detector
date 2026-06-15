"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.initSocketServer = initSocketServer;
const socket_io_1 = require("socket.io");
const container_1 = require("../core/container");
const logger_1 = require("../core/logger/logger");
function initSocketServer(httpServer) {
    const io = new socket_io_1.Server(httpServer, {
        cors: {
            origin: '*',
            methods: ['GET', 'POST'],
        },
    });
    const container = container_1.Container.getInstance();
    const eventBus = container.resolve(container_1.TOKENS.EventBus);
    const faceAnalyzer = container.resolve(container_1.TOKENS.EmotionAnalyzer);
    const voiceAnalyzer = container.resolve(container_1.TOKENS.VoiceAnalyzer);
    const speechModule = container.resolve(container_1.TOKENS.SpeechToText);
    const faceGateway = container.resolve(container_1.TOKENS.FaceGateway);
    // Wire event bus notifications down to active Socket.IO rooms matching the sessionId
    eventBus.subscribe('CONFIDENCE_UPDATED', (payload) => {
        logger_1.logger.debug(`[SocketServer] Broadcasting CONFIDENCE_UPDATED to room '${payload.sessionId}'`);
        io.to(payload.sessionId).emit('confidence-score', payload.data);
    });
    eventBus.subscribe('AGENT_RESPONDED', (payload) => {
        logger_1.logger.debug(`[SocketServer] Broadcasting AGENT_RESPONDED to room '${payload.sessionId}'`);
        io.to(payload.sessionId).emit('agent-response', payload.response);
    });
    io.on('connection', (socket) => {
        logger_1.logger.info(`[SocketServer] Client connected with socket ID: ${socket.id}`);
        // Register active face analysis gateway websocket event listeners
        faceGateway.registerHandlers(socket);
        // Join room associated with a specific session ID
        socket.on('join-session', (data) => {
            const { sessionId } = data;
            if (!sessionId || typeof sessionId !== 'string') {
                socket.emit('error-msg', { message: 'Invalid payload: sessionId is required to join session.' });
                return;
            }
            logger_1.logger.info(`[SocketServer] Socket ${socket.id} joining room: ${sessionId}`);
            socket.join(sessionId);
            socket.emit('joined', { sessionId });
        });
        // Handle frame streaming for emotion analysis
        socket.on('face-frame', async (data) => {
            const { sessionId, frame } = data;
            if (!sessionId || !frame) {
                socket.emit('error-msg', { message: 'Invalid payload: sessionId and frame buffer are required.' });
                return;
            }
            try {
                let buffer;
                if (Buffer.isBuffer(frame)) {
                    buffer = frame;
                }
                else if (typeof frame === 'string') {
                    // If Base64 Data URL, strip prefix if present
                    const base64Content = frame.includes(',') ? frame.split(',')[1] : frame;
                    buffer = Buffer.from(base64Content, 'base64');
                }
                else {
                    buffer = Buffer.from(frame);
                }
                await faceAnalyzer.analyzeFace(sessionId, buffer);
            }
            catch (err) {
                const message = err instanceof Error ? err.message : 'Unknown frame processing error';
                logger_1.logger.error(`[SocketServer] Face frame analysis error: ${message}`);
                socket.emit('error-msg', { message: 'Failed to process face frame data.' });
            }
        });
        // Handle audio chunk streaming for voice & STT processing
        socket.on('audio-chunk', async (data) => {
            const { sessionId, audio } = data;
            if (!sessionId || !audio) {
                socket.emit('error-msg', { message: 'Invalid payload: sessionId and audio chunk are required.' });
                return;
            }
            try {
                const buffer = Buffer.isBuffer(audio) ? audio : Buffer.from(audio);
                // Run STT and voice analyzer simultaneously
                await Promise.all([
                    voiceAnalyzer.analyzeVoice(sessionId, buffer),
                    speechModule.transcribeAudio(sessionId, buffer),
                ]);
            }
            catch (err) {
                const message = err instanceof Error ? err.message : 'Unknown audio processing error';
                logger_1.logger.error(`[SocketServer] Audio segment processing error: ${message}`);
                socket.emit('error-msg', { message: 'Failed to process audio chunk data.' });
            }
        });
        socket.on('disconnect', () => {
            logger_1.logger.info(`[SocketServer] Client disconnected: ${socket.id}`);
        });
    });
    return io;
}
