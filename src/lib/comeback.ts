import type { NotifyPermission } from './notify';

export interface ComeBackInputs {
  /** Saved sessions that are the student's own (not the sample ones). */
  realSessions: number;
  standalone: boolean;
  /** The browser can show its own install prompt. */
  canPrompt: boolean;
  /** iPhone or iPad, where installing is done by hand from the Share menu. */
  ios: boolean;
  installDismissed: boolean;
  permission: NotifyPermission;
  notify: boolean;
  notifyDismissed: boolean;
}

export interface ComeBackOffers {
  install: boolean;
  remind: boolean;
}

/** Only the first couple of finished sessions ask: that is when a student has just been rewarded, and it never nags after that. */
export const COMEBACK_SESSIONS = 2;

/** What to offer right after a session is saved: install the app, and switch on reminders. Either, both or neither. */
export function comeBackOffers(i: ComeBackInputs): ComeBackOffers {
  if (i.realSessions < 1 || i.realSessions > COMEBACK_SESSIONS) return { install: false, remind: false };
  return {
    install: !i.standalone && !i.installDismissed && (i.canPrompt || i.ios),
    remind: !i.notify && !i.notifyDismissed && i.permission === 'default',
  };
}

/**
 * The install card on Home waits until a student has finished a session of their own. Before that they have no reason to want the app
 * on their home screen, and the first screens should be about starting. After that it stays until installed or dismissed.
 */
export function homeInstallWanted(i: Pick<ComeBackInputs, 'realSessions' | 'standalone' | 'canPrompt' | 'ios' | 'installDismissed'>): boolean {
  return i.realSessions >= 1 && !i.standalone && !i.installDismissed && (i.canPrompt || i.ios);
}
