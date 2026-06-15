"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.FaceService = void 0;
const tf = __importStar(require("@tensorflow/tfjs"));
const pngjs_1 = require("pngjs");
const logger_1 = require("../../core/logger/logger");
// eslint-disable-next-line @typescript-eslint/no-var-requires
const faceapi = require('@vladmandic/face-api/dist/face-api.node-wasm.js');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const jpeg = require('jpeg-js');
class FaceService {
    /**
     * Run facial emotion analysis on a raw JPEG/PNG buffer.
     */
    async analyzeFrame(imageBuffer) {
        let tensor = null;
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
            const emotions = {
                happy: expressions.happy ?? 0,
                sad: expressions.sad ?? 0,
                angry: expressions.angry ?? 0,
                fearful: expressions.fearful ?? 0,
                surprised: expressions.surprised ?? 0,
                disgusted: expressions.disgusted ?? 0,
                neutral: expressions.neutral ?? 0,
            };
            // Determine dominant emotion
            let dominantEmotion = 'neutral';
            let maxConfidence = -1;
            for (const [key, value] of Object.entries(emotions)) {
                if (value > maxConfidence) {
                    maxConfidence = value;
                    dominantEmotion = key;
                }
            }
            return {
                faceDetected: true,
                dominantEmotion,
                emotions,
            };
        }
        catch (err) {
            const message = err instanceof Error ? err.message : 'Unknown frame analysis error';
            logger_1.logger.error(`[FaceService] Error decoding or analyzing face frame: ${message}`);
            throw err;
        }
        finally {
            // Explicitly dispose of tensors to prevent GPU/CPU memory leak
            if (tensor) {
                tf.dispose(tensor);
            }
        }
    }
    decodeImage(buffer) {
        // Check magic bytes for PNG: 89 50 4E 47
        if (buffer.length > 4 &&
            buffer[0] === 0x89 &&
            buffer[1] === 0x50 &&
            buffer[2] === 0x4E &&
            buffer[3] === 0x47) {
            return this.decodePng(buffer);
        }
        // Default to JPEG
        return this.decodeJpeg(buffer);
    }
    decodeJpeg(buffer) {
        // jpeg.decode returns raw RGBA pixel data
        const raw = jpeg.decode(buffer, { useTimp: true });
        const { width, height, data } = raw;
        const rgbData = new Float32Array(width * height * 3);
        for (let i = 0; i < width * height; i++) {
            rgbData[i * 3] = data[i * 4]; // R
            rgbData[i * 3 + 1] = data[i * 4 + 1]; // G
            rgbData[i * 3 + 2] = data[i * 4 + 2]; // B
        }
        return tf.tensor3d(rgbData, [height, width, 3], 'float32');
    }
    decodePng(buffer) {
        const png = pngjs_1.PNG.sync.read(buffer);
        const { width, height, data } = png;
        const rgbData = new Float32Array(width * height * 3);
        for (let i = 0; i < width * height; i++) {
            rgbData[i * 3] = data[i * 4]; // R
            rgbData[i * 3 + 1] = data[i * 4 + 1]; // G
            rgbData[i * 3 + 2] = data[i * 4 + 2]; // B
        }
        return tf.tensor3d(rgbData, [height, width, 3], 'float32');
    }
}
exports.FaceService = FaceService;
