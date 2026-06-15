import * as tf from '@tensorflow/tfjs';
import * as faceapiType from '@vladmandic/face-api';
import { PNG } from 'pngjs';
import { FaceAnalysisOutput, EmotionName } from './face.types';
import { logger } from '../../core/logger/logger';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const faceapi = require('@vladmandic/face-api/dist/face-api.node-wasm.js') as typeof faceapiType;

// eslint-disable-next-line @typescript-eslint/no-var-requires
const jpeg = require('jpeg-js');

export class FaceService {
  /**
   * Run facial emotion analysis on a raw JPEG/PNG buffer.
   */
  async analyzeFrame(imageBuffer: Buffer): Promise<FaceAnalysisOutput> {
    let tensor: tf.Tensor3D | null = null;
    
    try {
      // Decode image buffer dynamically to RGB Tensor [height, width, 3]
      tensor = this.decodeImage(imageBuffer);

      // Execute tinyFaceDetector inference
      const result = await faceapi
        .detectSingleFace(tensor, new faceapi.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.15 }))
        .withFaceLandmarks()
        .withFaceExpressions();

      if (!result) {
        return {
          faceDetected: false,
        };
      }

      const expressions = result.expressions;

      // Extract and normalize facial expression confidence scores
      const emotions: Record<EmotionName, number> = {
        happy: expressions.happy ?? 0,
        sad: expressions.sad ?? 0,
        angry: expressions.angry ?? 0,
        fearful: expressions.fearful ?? 0,
        surprised: expressions.surprised ?? 0,
        disgusted: expressions.disgusted ?? 0,
        neutral: expressions.neutral ?? 0,
      };

      // Determine dominant emotion
      let dominantEmotion: EmotionName = 'neutral';
      let maxConfidence = -1;

      for (const [key, value] of Object.entries(emotions)) {
        if (value > maxConfidence) {
          maxConfidence = value;
          dominantEmotion = key as EmotionName;
        }
      }

      return {
        faceDetected: true,
        dominantEmotion,
        emotions,
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown frame analysis error';
      logger.error(`[FaceService] Error decoding or analyzing face frame: ${message}`);
      throw err;
    } finally {
      // Explicitly dispose of tensors to prevent GPU/CPU memory leak
      if (tensor) {
        tf.dispose(tensor);
      }
    }
  }

  private decodeImage(buffer: Buffer): tf.Tensor3D {
    // Check magic bytes for PNG: 89 50 4E 47
    if (
      buffer.length > 4 && 
      buffer[0] === 0x89 && 
      buffer[1] === 0x50 && 
      buffer[2] === 0x4E && 
      buffer[3] === 0x47
    ) {
      return this.decodePng(buffer);
    }
    
    // Default to JPEG
    return this.decodeJpeg(buffer);
  }

  private decodeJpeg(buffer: Buffer): tf.Tensor3D {
    // jpeg.decode returns raw RGBA pixel data
    const raw = jpeg.decode(buffer, { useTimp: true });
    const { width, height, data } = raw;

    const rgbData = new Float32Array(width * height * 3);
    for (let i = 0; i < width * height; i++) {
      rgbData[i * 3] = data[i * 4]!;     // R
      rgbData[i * 3 + 1] = data[i * 4 + 1]!; // G
      rgbData[i * 3 + 2] = data[i * 4 + 2]!; // B
    }

    return tf.tensor3d(rgbData, [height, width, 3], 'float32');
  }

  private decodePng(buffer: Buffer): tf.Tensor3D {
    const png = PNG.sync.read(buffer);
    const { width, height, data } = png;

    const rgbData = new Float32Array(width * height * 3);
    for (let i = 0; i < width * height; i++) {
      rgbData[i * 3] = data[i * 4]!;     // R
      rgbData[i * 3 + 1] = data[i * 4 + 1]!; // G
      rgbData[i * 3 + 2] = data[i * 4 + 2]!; // B
    }

    return tf.tensor3d(rgbData, [height, width, 3], 'float32');
  }
}
