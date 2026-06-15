import { EventEmitter } from 'events';
import { 
  FaceAnalysisResult, 
  VoiceAnalysisResult, 
  ConfidenceScore, 
  InterviewAgentResponse 
} from '../interfaces/interfaces';

export interface EventPayloads {
  SESSION_STARTED: { sessionId: string; userId: string; timestamp: number };
  FACE_ANALYZED: { sessionId: string; data: FaceAnalysisResult };
  VOICE_ANALYZED: { sessionId: string; data: VoiceAnalysisResult };
  CONFIDENCE_UPDATED: { sessionId: string; data: ConfidenceScore };
  SESSION_ENDED: { sessionId: string; timestamp: number };
  SPEECH_TRANSCRIBED: { sessionId: string; text: string; timestamp: number };
  AGENT_RESPONDED: { sessionId: string; response: InterviewAgentResponse };
}

export type EventType = keyof EventPayloads;

export class EventBus {
  private emitter = new EventEmitter();

  constructor() {
    // Set max listeners to avoid memory leak warnings during extensive pub/sub setup
    this.emitter.setMaxListeners(50);
  }

  /**
   * Publish an event to the bus.
   */
  publish<E extends EventType>(event: E, payload: EventPayloads[E]): void {
    this.emitter.emit(event, payload);
  }

  /**
   * Subscribe to an event on the bus.
   */
  subscribe<E extends EventType>(event: E, callback: (payload: EventPayloads[E]) => void): () => void {
    this.emitter.on(event, callback);
    // Return unsubscribe function
    return () => this.unsubscribe(event, callback);
  }

  /**
   * Unsubscribe from an event.
   */
  unsubscribe<E extends EventType>(event: E, callback: (payload: EventPayloads[E]) => void): void {
    this.emitter.off(event, callback);
  }
}
