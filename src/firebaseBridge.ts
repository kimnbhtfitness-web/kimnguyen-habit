import {
  auth,
  COACH_EMAIL,
  isCoachUser,
  signInWithGoogle,
  signOutAccount,
  subscribeAuth,
  loadUserWorkspace,
  saveUserWorkspace,
  saveLeaderboardEntry,
  subscribeLeaderboard,
  subscribeCoachStudents,
  type WorkspacePayloadInput,
  type LeaderboardPayloadInput,
  type LeaderboardRecord,
} from './firebase';

export interface KNFirebaseBridgeAPI {
  COACH_EMAIL: string;
  getCurrentUser: () => typeof auth.currentUser;
  isCoach: () => boolean;
  signInWithGoogle: typeof signInWithGoogle;
  signOut: typeof signOutAccount;
  subscribeAuth: typeof subscribeAuth;
  loadUserWorkspace: typeof loadUserWorkspace;
  saveUserWorkspace: (input: WorkspacePayloadInput) => Promise<void>;
  saveLeaderboardEntry: (input: LeaderboardPayloadInput) => Promise<void>;
  subscribeLeaderboard: (
    onData: (entries: LeaderboardRecord[]) => void,
    onError?: (err: unknown) => void
  ) => () => void;
  subscribeCoachStudents: (
    onData: (students: Record<string, unknown>[]) => void,
    onError?: (err: unknown) => void
  ) => () => void;
}

declare global {
  interface Window {
    KNFirebase?: KNFirebaseBridgeAPI;
  }
}

const bridge: KNFirebaseBridgeAPI = {
  COACH_EMAIL,
  getCurrentUser: () => auth.currentUser,
  isCoach: () => isCoachUser(auth.currentUser),
  signInWithGoogle,
  signOut: signOutAccount,
  subscribeAuth,
  loadUserWorkspace,
  saveUserWorkspace: async (input) => {
    const user = auth.currentUser;
    if (!user) return;
    await saveUserWorkspace(user, input);
  },
  saveLeaderboardEntry: async (input) => {
    const user = auth.currentUser;
    if (!user) return;
    await saveLeaderboardEntry(user, input);
  },
  subscribeLeaderboard,
  subscribeCoachStudents,
};

window.KNFirebase = bridge;
window.dispatchEvent(new CustomEvent('kn-firebase-ready', { detail: bridge }));
