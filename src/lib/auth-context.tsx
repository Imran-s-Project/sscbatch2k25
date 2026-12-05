"use client";
import type { User } from "firebase/auth";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { explain } from "./errors";
import { can as roleCan, isRole, type Perm } from "./roles";
import type { Account, Profile, Role } from "./types";

/*
 * Firebase is big (about 100 KB over the wire), and most visitors only read public pages while signed out.
 * So the SDK is loaded lazily: straight away on pages that need it (login, dashboard, admin), and on every other page
 * only when this browser has signed in before (a small flag in localStorage). Everybody else never downloads it.
 */

type State = {
  /** "loading" until Firebase has told us whether somebody is signed in. */
  phase: "loading" | "out" | "in";
  /** False while the signed-in person's account, profile and role are still being read. */
  ready: boolean;
  user: User | null;
  /** Staff role from the `roles/{uid}` document (or a custom claim); null for ordinary students. */
  role: Role | null;
  account: Account | null;
  profile: Profile | null;
  /** Signed in, but no `users/{uid}` document exists (registration was interrupted). */
  accountMissing: boolean;
  /** Set when the account or profile could not be read (rules not deployed, offline…). */
  loadError: string | null;
};

const SIGNED_OUT: State = { phase: "out", ready: true, user: null, role: null, account: null, profile: null, accountMissing: false, loadError: null };
const LOADING: State = { ...SIGNED_OUT, phase: "loading", ready: false };

/** Pages that always need to know who is signed in. */
const NEEDS_AUTH = /^\/(dashboard|admin|login|register|forgot)(\/|$)/;
const FLAG = "ssc-signed-in";

const readFlag = () => {
  try {
    return localStorage.getItem(FLAG) === "1";
  } catch {
    return false;
  }
};
const writeFlag = (on: boolean) => {
  try {
    if (on) localStorage.setItem(FLAG, "1");
    else localStorage.removeItem(FLAG);
  } catch {
    /* private mode: the flag is only an optimisation */
  }
};

export type AuthValue = State & {
  /** True until we know who is signed in (and, for a signed-in person, until their documents are read). */
  loading: boolean;
  signedIn: boolean;
  /** An admin-approved member. */
  isMember: boolean;
  can: (perm: Perm) => boolean;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
  /** Replaces the cached profile after the person saved it, without another read. */
  setProfile: (profile: Profile) => void;
};

const Ctx = createContext<AuthValue | null>(null);

const firebaseAuth = () => Promise.all([import("firebase/auth"), import("./firebase")]);

async function readDocs(user: User): Promise<Omit<State, "phase" | "ready" | "user">> {
  const [{ doc, getDoc }, { dbClient }, { plain }] = await Promise.all([import("firebase/firestore"), import("./firebase"), import("./db")]);
  const db = dbClient();
  const [token, account, profile, roleDoc] = await Promise.allSettled([
    user.getIdTokenResult(),
    getDoc(doc(db, "users", user.uid)),
    getDoc(doc(db, "publicProfiles", user.uid)),
    getDoc(doc(db, "roles", user.uid)),
  ]);

  const claim = token.status === "fulfilled" ? token.value.claims.role : undefined;
  const docRole = roleDoc.status === "fulfilled" && roleDoc.value.exists() ? roleDoc.value.data().role : undefined;
  const failed = [account, profile].find((r) => r.status === "rejected");

  return {
    role: isRole(claim) ? claim : isRole(docRole) ? docRole : null,
    account: account.status === "fulfilled" && account.value.exists() ? plain<Account>(account.value) : null,
    profile: profile.status === "fulfilled" && profile.value.exists() ? plain<Profile>(profile.value) : null,
    accountMissing: account.status === "fulfilled" && !account.value.exists(),
    loadError: failed && failed.status === "rejected" ? explain(failed.reason).message : null,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [state, setState] = useState<State>(LOADING);
  /** True once we have started loading Firebase (so a page that needs it can say "loading" instead of "signed out"). */
  const [started, setStarted] = useState(false);

  const latest = useRef(0);
  const unsubscribe = useRef<(() => void) | null>(null);
  const starting = useRef(false);
  const generation = useRef(0);

  const load = useCallback(async (user: User | null) => {
    const run = ++latest.current;
    if (!user) return setState(SIGNED_OUT);
    setState((s) => ({ ...s, phase: "in", user, ready: false }));
    const docs = await readDocs(user);
    if (run === latest.current) setState({ phase: "in", ready: true, user, ...docs });
  }, []);

  const start = useCallback(() => {
    if (unsubscribe.current || starting.current) return;
    starting.current = true;
    setStarted(true);
    const mine = generation.current;
    firebaseAuth().then(
      ([{ onAuthStateChanged }, { authClient }]) => {
        if (mine !== generation.current) return; // unmounted (or a development double-mount) while loading
        starting.current = false;
        unsubscribe.current = onAuthStateChanged(
          authClient(),
          (user) => {
            writeFlag(!!user);
            void load(user);
          },
          () => setState({ ...SIGNED_OUT, loadError: "লগইনের অবস্থা জানা যায়নি।" }),
        );
      },
      () => {
        // Firebase could not start at all (bad API key, blocked script…). The public site keeps working, signed out.
        if (mine === generation.current) starting.current = false;
        setState({ ...SIGNED_OUT, loadError: "লগইন সেবা চালু করা যায়নি।" });
      },
    );
  }, [load]);

  useEffect(
    () => () => {
      generation.current++;
      unsubscribe.current?.();
      unsubscribe.current = null;
      starting.current = false;
    },
    [],
  );

  useEffect(() => {
    if (NEEDS_AUTH.test(pathname) || readFlag()) start();
    else if (!unsubscribe.current && !starting.current) setState((s) => (s.phase === "loading" ? SIGNED_OUT : s));
  }, [pathname, start]);

  const refresh = useCallback(async () => {
    const [, { authClient }] = await firebaseAuth();
    const user = authClient().currentUser;
    if (!user) return;
    await user.reload();
    await user.getIdToken(true);
    await load(authClient().currentUser);
  }, [load]);

  const waiting = NEEDS_AUTH.test(pathname) && !started;

  const value = useMemo<AuthValue>(
    () => ({
      ...state,
      loading: state.phase === "loading" || !state.ready || waiting,
      signedIn: state.phase === "in",
      isMember: state.account?.status === "verified",
      can: (perm) => roleCan(state.role, perm),
      refresh,
      signOut: async () => {
        const [{ signOut }, { authClient }] = await firebaseAuth();
        await signOut(authClient());
      },
      setProfile: (profile) => setState((s) => ({ ...s, profile })),
    }),
    [state, refresh, waiting],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(Ctx);
  if (!value) throw new Error("useAuth must be used inside <AuthProvider>");
  return value;
}
