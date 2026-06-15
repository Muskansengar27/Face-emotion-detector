"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.FaceGateway = void 0;
const logger_1 = require("../../core/logger/logger");
class FaceGateway {
    faceService;
    constructor(faceService) {
        this.faceService = faceService;
    }
    /**
     * Registers websocket event listeners on incoming client connections.
     */
    registerHandlers(socket) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        socket.on('emotion-analysis', async (data, callback) => {
            const { sessionId, image } = data;
            if (!sessionId || !image) {
                const errMsg = { message: 'Invalid socket payload: sessionId and base64 image data are required.' };
                if (callback)
                    callback(errMsg);
                socket.emit('error-msg', errMsg);
                return;
            }
            try {
                // Strip the metadata prefix if client sent a data URI scheme
                const base64Content = image.includes(',') ? image.split(',')[1] : image;
                const buffer = Buffer.from(base64Content, 'base64');
                const result = await this.faceService.analyzeFrame(buffer);
                const response = {
                    timestamp: Date.now(),
                    dominantEmotion: result.dominantEmotion || 'neutral',
                    emotions: result.emotions || {
                        happy: 0,
                        sad: 0,
                        angry: 0,
                        fearful: 0,
                        surprised: 0,
                        disgusted: 0,
                        neutral: 1.0,
                    },
                };
                // If the socket client used callback acknowledgement, invoke it
                if (callback) {
                    callback(response);
                }
                // Also emit back to socket client on dedicated event channels for convenience
                socket.emit('emotion-analysis-result', response);
            }
            catch (err) {
                const message = err instanceof Error ? err.message : 'Unknown gateway error';
                logger_1.logger.error(`[FaceGateway] Error processing face frame event: ${message}`);
                const errorResponse = { message: 'Internal server error processing face frame.' };
                if (callback)
                    callback(errorResponse);
                socket.emit('error-msg', errorResponse);
            }
        });
    }
}
exports.FaceGateway = FaceGateway;
