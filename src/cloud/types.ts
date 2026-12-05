import type { AdminStats } from './adminStats';
import type { AdminDetails } from './adminDetails';
import type { AnalyticsEvent } from './analytics';
import type { TimerEvent } from './timerEvents';

/** Shapes shared by the cloud layer. The backend itself lives behind `CloudBackend`. */

export interface CloudUser {
  id: string;
  email: string;
}

export interface CloudProfile {
  id: string;
  displayName: string;
  /** 6 digits. Whoever types this in becomes a friend. */
  friendCode: string;
  sharePresence: boolean;
  shareSubject: boolean;
  /** Friends may see my honey count and built cars. On unless switched off. */
  shareShowcase: boolean;
}

/** One built car on a friend's profile, with how many friends liked it. */
export interface ShowcaseCar {
  id: string;
  /** When it was finished (ms since 1970). */
  at: number;
  likes: number;
  /** I already liked it. */
  liked: boolean;
}

/** A friend's profile: their honey count and built cars, or `shared: false` if they keep it private. */
export interface FriendShowcase {
  name: string;
  shared: boolean;
  cells: number;
  cars: ShowcaseCar[];
}

/** One friend's place in the weekly league: their name and this week's honey cells. */
export interface LeagueEntry {
  id: string;
  name: string;
  /** `null` when they have not published this week's honey yet (they need the latest version of the app). */
  cells: number | null;
}

/** One person in my class-league group this week. */
export interface DivisionMember {
  id: string;
  name: string;
  cells: number;
  me: boolean;
}

/** How a finished week went for me in the class league. */
export interface DivisionResult {
  /** The Monday of that week (YYYY-MM-DD). */
  week: string;
  /** The division I was in that week (0 is the first). */
  division: number;
  rank: number;
  size: number;
  result: 'up' | 'stay' | 'down';
  cells: number;
}

/** My class-league standing: not joined, or my division, my group this week and the last week that was settled. */
export type DivisionState =
  | { joined: false; members: number }
  | {
      joined: true;
      division: number;
      week: string;
      /** Last week isn't settled yet, so there is no group for this week yet. */
      pending: boolean;
      group: DivisionMember[] | null;
      last: DivisionResult | null;
    };

/** A friendship that began with an invite: both people can collect spare honey for it, once. */
export interface Referral {
  friendshipId: string;
  friendName: string;
  joinedAt: string;
}

/** The quick, preset ways to cheer a friend on. No free text. */
export type CheerKind = 'nice' | 'keep_going' | 'fire';

export interface ReceivedCheer {
  fromName: string;
  kind: CheerKind;
  /** ISO timestamp. */
  at: string;
}

/** A friend, with presence only if they chose to share it. */
export interface RemoteFriend {
  friendshipId: string;
  id: string;
  name: string;
  state: 'online' | 'studying' | 'finished' | null;
  subject: string | null;
  sessionMs: number;
  roomId: string | null;
  /** ISO timestamp of the last presence update. */
  updatedAt: string | null;
}

export interface PresenceUpdate {
  state: 'online' | 'studying' | 'finished';
  subject: string | null;
  sessionMs: number;
  roomId: string | null;
}

export type AddFriendResult = { status: 'added' | 'already'; name: string } | { status: 'not_found' | 'self' | 'limited' };

/** What the account holds of the student's study data. `doc` is absent when nothing changed since `sinceRev`, or nothing is saved yet. */
export interface UserDataRead {
  rev: number;
  doc: unknown | null;
  unchanged: boolean;
}

export type UserDataWrite = { status: 'ok'; rev: number } | { status: 'conflict'; rev: number };

export type SignUpResult = { status: 'signed-in'; user: CloudUser } | { status: 'confirm-email' };

/**
 * Everything the app needs from a server. Supabase is the real implementation;
 * a small in-memory mock exists for development. Errors are thrown as `CloudError`.
 *
 * Accounts are email + password, so a student keeps their code and friends on any phone.
 */
export interface CloudBackend {
  /** The signed-in account saved on this device, if any. */
  getUser(): Promise<CloudUser | null>;
  /** Create an account. If the project requires email confirmation, resolves to 'confirm-email' and sends the link. */
  signUp(email: string, password: string, redirectTo: string): Promise<SignUpResult>;
  signIn(email: string, password: string): Promise<CloudUser>;
  /** Sign in with a Google account. In a browser this leaves the page for Google and comes back signed in (resolves to null); a stand-in may sign in on the spot. */
  signInWithGoogle(redirectTo: string): Promise<CloudUser | null>;
  resendConfirmation(email: string, redirectTo: string): Promise<void>;
  sendPasswordReset(email: string, redirectTo: string): Promise<void>;
  /** Sign in with tokens from an email link (confirmation or password reset). */
  setSession(accessToken: string, refreshToken: string): Promise<CloudUser>;
  /** Set a new password for the signed-in account (after a reset link). */
  updatePassword(newPassword: string): Promise<void>;
  signOut(): Promise<void>;
  /** Called when the session ends elsewhere. */
  onSignedOut(cb: () => void): () => void;

  getProfile(): Promise<CloudProfile | null>;
  /** Create the profile (and its friend code) on first call, rename it afterwards. */
  saveProfile(displayName: string): Promise<CloudProfile>;
  /** Replace my friend code. Existing friends stay. */
  regenerateCode(): Promise<string>;
  setSharing(sharePresence: boolean, shareSubject: boolean): Promise<void>;
  /** Turn on or off friends seeing my honey count and cars. Off deletes the shared copy. */
  setShowcaseSharing(on: boolean): Promise<void>;
  /** Publish my honey count, this week's honey (`week` is its Monday, YYYY-MM-DD) and built cars (ignored unless sharing is on). */
  setShowcase(cells: number, cars: { id: string; at: number }[], week: { start: string; cells: number }): Promise<void>;
  /** The weekly league: friends who share their hive, with the honey they filled in the week starting `weekStart`. */
  getLeague(weekStart: string): Promise<LeagueEntry[]>;
  /** Join the class league (opt-in). */
  joinLeague(): Promise<void>;
  /** Leave the class league and delete everything it holds about me. */
  leaveLeague(): Promise<void>;
  /** My class league: sends this week's honey and last week's final count, and returns my division, my group and my last result. */
  leagueState(week: { start: string; cells: number }, prev: { start: string; cells: number }): Promise<DivisionState>;
  /** Friendships that began with an invite (the oldest five). */
  getReferrals(): Promise<Referral[]>;
  /** A friend's honey count and cars, with like counts. */
  getFriendShowcase(friendId: string): Promise<FriendShowcase>;
  /** Like or unlike a friend's car. Resolves to the new like count. */
  likeCar(ownerId: string, carId: string, like: boolean): Promise<number>;
  /** How many friends liked each of my cars, by car id. */
  myCarLikes(): Promise<Record<string, number>>;
  /** Send a friend a preset cheer. 'wait' means one was just sent. */
  sendCheer(toId: string, kind: CheerKind): Promise<'sent' | 'wait'>;
  /** Cheers sent to me in the last day. */
  getCheers(): Promise<ReceivedCheer[]>;

  listFriends(): Promise<RemoteFriend[]>;
  /** Type in a friend's code. Friendship is immediate and mutual. */
  addFriendByCode(code: string): Promise<AddFriendResult>;
  removeFriendship(id: string): Promise<void>;

  setPresence(p: PresenceUpdate): Promise<void>;
  clearPresence(): Promise<void>;
  deleteMyData(): Promise<void>;
  /** Delete my whole account (the sign-in too) and everything stored for it. Cannot be undone. */
  deleteMyAccount(): Promise<void>;

  /** The study data saved in my account. Pass the revision already held to learn cheaply whether it changed. */
  getUserData(sinceRev: number | null): Promise<UserDataRead>;
  /** Save my study data. Only succeeds if nobody saved since `baseRev` (0 = nothing saved yet); otherwise reports a conflict. */
  putUserData(doc: unknown, baseRev: number): Promise<UserDataWrite>;
  /** Remove the study data saved in my account. */
  deleteUserData(): Promise<void>;

  /** Record one anonymous usage event for this device (see analytics.ts). */
  logEvent(deviceId: string, name: AnalyticsEvent): Promise<void>;
  /** Record one thing that happened to a study session (see timerEvents.ts). Repeating the same event id changes nothing. */
  logTimerEvent(deviceId: string, e: TimerEvent): Promise<void>;
  /** Register this device for push reminders, and keep what the reminder needs up to date (see push.ts). */
  savePushState(p: import('./push').PushPayload): Promise<void>;
  /** Stop push reminders for a device. */
  removePushSubscription(endpoint: string): Promise<void>;
  /** Delete every event recorded for a device. */
  forgetDevice(deviceId: string): Promise<void>;
  /** Attach the first name typed in the welcome to a device (see analytics.ts). */
  setVisitorName(deviceId: string, name: string): Promise<void>;
  /** Is the signed-in account the app's owner? */
  isAdmin(): Promise<boolean>;
  /** Totals for the owner dashboard. Owner only. */
  adminStats(timeZone: string): Promise<AdminStats>;
  /** Every account, the latest activity, popular cars and more. Owner only. */
  adminDetails(timeZone: string): Promise<AdminDetails>;
}

export class CloudError extends Error {
  constructor(
    message: string,
    public readonly kind: 'network' | 'rate-limit' | 'auth' | 'validation' | 'unconfirmed' | 'server' = 'server',
  ) {
    super(message);
  }
}
