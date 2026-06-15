export interface FaceAnalysisResult {
  emotions: {
    happy: number;
    sad: number;
    angry: number;
    surprised: number;
    fearful: number;
    neutral: number;
  };
  attentionScore: number; // 0.0 to 1.0
  timestamp: number;
}

export interface VoiceAnalysisResult {
  volume: number;
  pitch: number;
  speakingRate: number; // words per minute
  emotions: {
    excited: number;
    calm: number;
    anxious: number;
    neutral: number;
  };
  timestamp: number;
}

export interface ConfidenceScore {
  score: number; // 0 to 100
  factors: {
    voiceStability: number;
    facialEngagement: number;
    speechClarity: number;
  };
  timestamp: number;
}

export interface InterviewAgentResponse {
  text: string;
  isCompleted: boolean;
  role: 'HR' | 'Technical' | 'CompanySpecific';
  suggestedFocus?: string;
  timestamp: number;
}

export interface InterviewContext {
  history: Array<{ role: 'agent' | 'user'; text: string }>;
  resumeText?: string;
  companyName?: string;
  jobRole?: string;
}

// Core Interfaces requested in Requirements
export interface EmotionAnalyzer {
  analyzeFace(sessionId: string, frame: Buffer): Promise<FaceAnalysisResult>;
}

export interface VoiceAnalyzer {
  analyzeVoice(sessionId: string, audio: Buffer): Promise<VoiceAnalysisResult>;
}

export interface ConfidenceEngine {
  computeConfidence(
    sessionId: string,
    faceData?: FaceAnalysisResult,
    voiceData?: VoiceAnalysisResult
  ): Promise<ConfidenceScore>;
}

export interface InterviewAgent {
  getAgentType(): string;
  generateResponse(sessionId: string, context: InterviewContext): Promise<InterviewAgentResponse>;
}
