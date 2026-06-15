import { 
  InterviewAgent, 
  InterviewContext, 
  InterviewAgentResponse 
} from '../../core/interfaces/interfaces';
import { EventBus } from '../../core/events/eventBus';
import { logger } from '../../core/logger/logger';

export class InterviewAgentModule implements InterviewAgent {
  constructor(
    private eventBus: EventBus,
    private type: 'HR' | 'Technical' | 'CompanySpecific',
    private companyName?: string
  ) {
    this.setupSubscriptions();
  }

  getAgentType(): string {
    return this.companyName ? `${this.type}:${this.companyName}` : this.type;
  }

  private setupSubscriptions(): void {
    // When user's speech is converted to text, the agent formulates a follow-up question
    this.eventBus.subscribe('SPEECH_TRANSCRIBED', async (payload) => {
      logger.info(`[InterviewAgentModule] STT output intercepted: "${payload.text}". Invoking agent...`);
      
      const context: InterviewContext = {
        history: [{ role: 'user', text: payload.text }],
        companyName: this.companyName,
        jobRole: 'Software Engineer',
      };

      const response = await this.generateResponse(payload.sessionId, context);

      this.eventBus.publish('AGENT_RESPONDED', {
        sessionId: payload.sessionId,
        response,
      });
    });
  }

  /**
   * Mock generation of interview agent questions.
   */
  async generateResponse(sessionId: string, context: InterviewContext): Promise<InterviewAgentResponse> {
    logger.debug(`[InterviewAgentModule] Resolving agent response for session ${sessionId} (${this.getAgentType()})`);

    const userSpeech = context.history[context.history.length - 1]?.text || '';
    let replyText = 'Interesting response. Let\'s proceed to the next question.';
    let suggestedFocus = 'General';

    if (this.type === 'HR') {
      replyText = `Regarding your answer: "${userSpeech}", how would you handle a situation where a teammate is not meeting deadlines?`;
      suggestedFocus = 'Conflict Resolution & Team Collaboration';
    } else if (this.type === 'Technical') {
      replyText = `I see. Following up on your explanation of "${userSpeech}", could you outline the difference between SQL and NoSQL database indexing?`;
      suggestedFocus = 'Database Internals & Systems Design';
    } else if (this.type === 'CompanySpecific') {
      const company = this.companyName || 'Deloitte';
      replyText = `Welcome to the mock technical/consulting interview for ${company}. How do you design highly scalable APIs for enterprise clients?`;
      suggestedFocus = `${company} Consultancy Core Values`;
    }

    return {
      text: replyText,
      isCompleted: false,
      role: this.type,
      suggestedFocus,
      timestamp: Date.now(),
    };
  }
}
