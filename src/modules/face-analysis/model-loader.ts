import * as faceapiType from '@vladmandic/face-api';
import * as tf from '@tensorflow/tfjs';
import path from 'path';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const faceapi = require('@vladmandic/face-api/dist/face-api.node-wasm.js') as typeof faceapiType;
import fs from 'fs';
import https from 'https';
import { logger } from '../../core/logger/logger';

export class ModelLoader {
  private static instance: ModelLoader;
  private loaded = false;
  private modelsPath = path.join(process.cwd(), 'models');

  private constructor() {}

  /**
   * Resolve the ModelLoader singleton instance.
   */
  static getInstance(): ModelLoader {
    if (!ModelLoader.instance) {
      ModelLoader.instance = new ModelLoader();
    }
    return ModelLoader.instance;
  }

  /**
   * Load face-api networks once into memory.
   */
  async loadModels(): Promise<void> {
    if (this.loaded) {
      return;
    }

    // Ensure TFJS engine backends (like WASM) are fully initialized before network loads
    await tf.ready();

    logger.info(`Validating neural network models path: ${this.modelsPath}`);
    await this.ensureModelsExist();

    try {
      logger.info('Initializing face-api.js networks from disk...');
      // Load SSD nets or tinyFaceDetector
      await faceapi.nets.tinyFaceDetector.loadFromDisk(this.modelsPath);
      await faceapi.nets.faceLandmark68Net.loadFromDisk(this.modelsPath);
      await faceapi.nets.faceExpressionNet.loadFromDisk(this.modelsPath);

      this.loaded = true;
      logger.info('✔ Face detection and expression networks loaded successfully.');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown loading error';
      logger.error(`Critical error while loading face models: ${message}`);
      throw err;
    }
  }

  /**
   * Check if networks are loaded.
   */
  isLoaded(): boolean {
    return this.loaded;
  }

  private async ensureModelsExist(): Promise<void> {
    if (!fs.existsSync(this.modelsPath)) {
      fs.mkdirSync(this.modelsPath, { recursive: true });
    }

    const filesToCopy = [
      'tiny_face_detector_model-weights_manifest.json',
      'tiny_face_detector_model.bin',
      'face_landmark_68_model-weights_manifest.json',
      'face_landmark_68_model.bin',
      'face_expression_model-weights_manifest.json',
      'face_expression_model.bin',
    ];

    const sourceDir = path.join(process.cwd(), 'node_modules', '@vladmandic', 'face-api', 'model');

    for (const file of filesToCopy) {
      const destPath = path.join(this.modelsPath, file);
      if (!fs.existsSync(destPath)) {
        const sourcePath = path.join(sourceDir, file);
        if (fs.existsSync(sourcePath)) {
          logger.info(`Copying model weight file [${file}] from node_modules...`);
          fs.copyFileSync(sourcePath, destPath);
        } else {
          logger.info(`Model weight file [${file}] not found in node_modules. Initiating download...`);
          const baseUrl = 'https://raw.githubusercontent.com/vladmandic/face-api/master/model/';
          await this.downloadFile(`${baseUrl}${file}`, destPath);
          logger.info(`✔ Downloaded [${file}] successfully.`);
        }
      }
    }
  }

  private downloadFile(url: string, dest: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const file = fs.createWriteStream(dest);
      https.get(url, (response) => {
        if (response.statusCode !== 200) {
          reject(new Error(`CDN responded with status: ${response.statusCode} for url: ${url}`));
          return;
        }
        response.pipe(file);
        file.on('finish', () => {
          file.close();
          resolve();
        });
      }).on('error', (err) => {
        fs.unlink(dest, () => {}); // delete partial file on failure
        reject(err);
      });
    });
  }
}
