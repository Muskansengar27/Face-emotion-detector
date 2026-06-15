import { Socket } from 'socket.io';
import { FaceService } from './face.service';
import { SocketEmotionRequest, SocketEmotionResponse } from './face.types';
import { logger } from '../../core/logger/logger';

export class FaceGateway {
  constructor(private faceService: FaceService) {}

  /**
   * Registers websocket event listeners on incoming client connections.
   */
  registerHandlers(socket: Socket): void {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    socket.on('emotion-analysis', async (data: SocketEmotionRequest, callback?: (response: any) => void) => {
      const { sessionId, image } = data;
      if (!sessionId || !image) {
        const errMsg = { message: 'Invalid socket payload: sessionId and base64 image data are required.' };
        if (callback) callback(errMsg);
        socket.emit('error-msg', errMsg);
        return;
      }

      try {
        // Strip the metadata prefix if client sent a data URI scheme
        const base64Content = image.includes(',') ? image.split(',')[1]! : image;
        const buffer = Buffer.from(base64Content, 'base64');

        const result = await this.faceService.analyzeFrame(buffer);

        const response: SocketEmotionResponse = {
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
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown gateway error';
        logger.error(`[FaceGateway] Error processing face frame event: ${message}`);
        
        const errorResponse = { message: 'Internal server error processing face frame.' };
        if (callback) callback(errorResponse);
        socket.emit('error-msg', errorResponse);
      }
    });
  }
}
