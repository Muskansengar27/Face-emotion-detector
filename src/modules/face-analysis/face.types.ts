export type EmotionName = 
  | 'happy' 
  | 'sad' 
  | 'angry' 
  | 'fearful' 
  | 'surprised' 
  | 'disgusted' 
  | 'neutral';

export interface FaceAnalysisOutput {
  faceDetected: boolean;
  dominantEmotion?: EmotionName;
  emotions?: Record<EmotionName, number>;
}

export interface SocketEmotionRequest {
  sessionId: string;
  image: string; // base64 data string (e.g. data:image/jpeg;base64,...)
}

export interface SocketEmotionResponse {
  timestamp: number;
  dominantEmotion: string;
  emotions: Record<string, number>;
}
