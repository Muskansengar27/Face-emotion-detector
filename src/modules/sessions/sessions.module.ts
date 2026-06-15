import { EventBus } from '../../core/events/eventBus';
import { logger } from '../../core/logger/logger';

export interface Session {
  id: string;
  userId: string;
  startedAt: number;
  endedAt?: number;
  isActive: boolean;
}

export class SessionsModule {
  private activeSessions = new Map<string, Session>();

  constructor(private eventBus: EventBus) {}

  /**
   * Spawns a new active coaching session.
   */
  startSession(sessionId: string, userId: string): Session {
    logger.info(`[SessionsModule] Starting coach session: ${sessionId} (User: ${userId})`);

    const session: Session = {
      id: sessionId,
      userId,
      startedAt: Date.now(),
      isActive: true,
    };

    this.activeSessions.set(sessionId, session);

    this.eventBus.publish('SESSION_STARTED', {
      sessionId,
      userId,
      timestamp: session.startedAt,
    });

    return session;
  }

  /**
   * Finalizes an active coaching session.
   */
  endSession(sessionId: string): Session {
    logger.info(`[SessionsModule] Stopping coach session: ${sessionId}`);

    const session = this.activeSessions.get(sessionId);
    if (!session) {
      throw new Error(`End session failed: Session '${sessionId}' is not active or does not exist.`);
    }

    session.isActive = false;
    session.endedAt = Date.now();

    this.activeSessions.delete(sessionId);

    this.eventBus.publish('SESSION_ENDED', {
      sessionId,
      timestamp: session.endedAt,
    });

    return session;
  }

  /**
   * Checks if session exists and is active.
   */
  getSession(sessionId: string): Session | undefined {
    return this.activeSessions.get(sessionId);
  }
}
