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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ModelLoader = void 0;
const tf = __importStar(require("@tensorflow/tfjs"));
const path_1 = __importDefault(require("path"));
// eslint-disable-next-line @typescript-eslint/no-var-requires
const faceapi = require('@vladmandic/face-api/dist/face-api.node-wasm.js');
const fs_1 = __importDefault(require("fs"));
const https_1 = __importDefault(require("https"));
const logger_1 = require("../../core/logger/logger");
class ModelLoader {
    static instance;
    loaded = false;
    modelsPath = path_1.default.join(process.cwd(), 'models');
    constructor() { }
    /**
     * Resolve the ModelLoader singleton instance.
     */
    static getInstance() {
        if (!ModelLoader.instance) {
            ModelLoader.instance = new ModelLoader();
        }
        return ModelLoader.instance;
    }
    /**
     * Load face-api networks once into memory.
     */
    async loadModels() {
        if (this.loaded) {
            return;
        }
        // Ensure TFJS engine backends (like WASM) are fully initialized before network loads
        await tf.ready();
        logger_1.logger.info(`Validating neural network models path: ${this.modelsPath}`);
        await this.ensureModelsExist();
        try {
            logger_1.logger.info('Initializing face-api.js networks from disk...');
            // Load SSD nets or tinyFaceDetector
            await faceapi.nets.tinyFaceDetector.loadFromDisk(this.modelsPath);
            await faceapi.nets.faceLandmark68Net.loadFromDisk(this.modelsPath);
            await faceapi.nets.faceExpressionNet.loadFromDisk(this.modelsPath);
            this.loaded = true;
            logger_1.logger.info('✔ Face detection and expression networks loaded successfully.');
        }
        catch (err) {
            const message = err instanceof Error ? err.message : 'Unknown loading error';
            logger_1.logger.error(`Critical error while loading face models: ${message}`);
            throw err;
        }
    }
    /**
     * Check if networks are loaded.
     */
    isLoaded() {
        return this.loaded;
    }
    async ensureModelsExist() {
        if (!fs_1.default.existsSync(this.modelsPath)) {
            fs_1.default.mkdirSync(this.modelsPath, { recursive: true });
        }
        const filesToCopy = [
            'tiny_face_detector_model-weights_manifest.json',
            'tiny_face_detector_model.bin',
            'face_landmark_68_model-weights_manifest.json',
            'face_landmark_68_model.bin',
            'face_expression_model-weights_manifest.json',
            'face_expression_model.bin',
        ];
        const sourceDir = path_1.default.join(process.cwd(), 'node_modules', '@vladmandic', 'face-api', 'model');
        for (const file of filesToCopy) {
            const destPath = path_1.default.join(this.modelsPath, file);
            if (!fs_1.default.existsSync(destPath)) {
                const sourcePath = path_1.default.join(sourceDir, file);
                if (fs_1.default.existsSync(sourcePath)) {
                    logger_1.logger.info(`Copying model weight file [${file}] from node_modules...`);
                    fs_1.default.copyFileSync(sourcePath, destPath);
                }
                else {
                    logger_1.logger.info(`Model weight file [${file}] not found in node_modules. Initiating download...`);
                    const baseUrl = 'https://raw.githubusercontent.com/vladmandic/face-api/master/model/';
                    await this.downloadFile(`${baseUrl}${file}`, destPath);
                    logger_1.logger.info(`✔ Downloaded [${file}] successfully.`);
                }
            }
        }
    }
    downloadFile(url, dest) {
        return new Promise((resolve, reject) => {
            const file = fs_1.default.createWriteStream(dest);
            https_1.default.get(url, (response) => {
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
                fs_1.default.unlink(dest, () => { }); // delete partial file on failure
                reject(err);
            });
        });
    }
}
exports.ModelLoader = ModelLoader;
