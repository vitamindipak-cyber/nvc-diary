import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { todayISO, todayMs } from './bsDate';
import { ADMIN_EMAIL, db, handleFirestoreError, OperationType } from './firebase';
import {
  buildActorDisplayName,
  buildActorId,
  buildComplaintLogId,
  buildWorkEntryId,
  type RoleCode,
} from './org';

export interface UserProfileDoc {
  uid: string;
  email: string;
  displayName: string;
  lastRole: RoleCode;
  lastDivision: number;
  lastBranch: number;
  lastActorId: string;
  lastActorName: string;
}

export interface ActorDoc {
  id: string;
  ownerId: string;
  role: RoleCode;
  name: string;
  officerName: string;
  divisionIndex: number;
  branchIndex: number;
}

export interface WorkEntryDoc {
  id: string;
  ownerId: string;
  actorId: string;
  actorName: string;
  role: RoleCode;
  divisionIndex: number;
  branchIndex: number;
  day: string;
  task: string;
  count: number;
  minutes: number;
  hoursInput: number;
  minutesInput: number;
  items: string[];
}

export interface ComplaintLogDoc {
  id: string;
  ownerId: string;
  actorId: string;
  actorName: string;
  divisionIndex: number;
  branchIndex: number;
  type: 'added' | 'resolved';
  count: number;
  day: string;
  dayMs: number;
  createdAtMs?: number;
}

function clampString(val: string, maxLen: number): string {
  return val.trim().slice(0, maxLen);
}

function clampInt(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, Math.floor(val)));
}

export function isUserAdmin(user: User | null): boolean {
  return Boolean(user && user.emailVerified && user.email === ADMIN_EMAIL);
}

export async function checkAdminMembership(user: User): Promise<boolean> {
  if (!user.emailVerified) return false;
  if (user.email === ADMIN_EMAIL) return true;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function loadUserProfile(uid: string): Promise<UserProfileDoc | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      uid: String(data.uid),
      email: String(data.email || ''),
      displayName: String(data.displayName || ''),
      lastRole: (data.lastRole as RoleCode) || 'o',
      lastDivision: Number(data.lastDivision ?? 0),
      lastBranch: Number(data.lastBranch ?? 0),
      lastActorId: String(data.lastActorId || ''),
      lastActorName: String(data.lastActorName || ''),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function upsertActorAndProfile(
  user: User,
  role: RoleCode,
  divisionIndex: number,
  branchIndex: number,
  rawOfficerName: string
): Promise<ActorDoc> {
  const normalizedDiv = role === 'c' ? -1 : clampInt(divisionIndex, 0, 20);
  const normalizedBranch = role === 'c' || role === 'd' ? -1 : clampInt(branchIndex, 0, 50);
  const officerName = role === 'o' ? clampString(rawOfficerName.replace(/\s+/g, ' '), 80) : '';
  const actorId = buildActorId(user.uid, role, normalizedDiv, normalizedBranch, officerName);
  const name = clampString(
    buildActorDisplayName(role, normalizedDiv, normalizedBranch, officerName),
    160
  );

  // 1. Ensure actor document exists & is up to date
  const actorRef = doc(db, 'actors', actorId);
  const actorPath = `actors/${actorId}`;
  let actorExists = false;
  try {
    const existingSnap = await getDoc(actorRef);
    actorExists = existingSnap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, actorPath);
  }
  try {
    if (!actorExists) {
      await setDoc(actorRef, {
        id: actorId,
        ownerId: user.uid,
        role,
        name,
        officerName,
        divisionIndex: normalizedDiv,
        branchIndex: normalizedBranch,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(actorRef, {
        role,
        name,
        officerName,
        divisionIndex: normalizedDiv,
        branchIndex: normalizedBranch,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, actorExists ? OperationType.UPDATE : OperationType.CREATE, actorPath);
  }

  // 2. Ensure private user profile is updated
  const userRef = doc(db, 'users', user.uid);
  const userPath = `users/${user.uid}`;
  const email = clampString(user.email || '', 200);
  const displayName = clampString(user.displayName || officerName || name, 120);
  let userExists = false;
  try {
    const existingUser = await getDoc(userRef);
    userExists = existingUser.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }
  try {
    if (!userExists) {
      await setDoc(userRef, {
        uid: user.uid,
        email,
        displayName,
        lastRole: role,
        lastDivision: normalizedDiv,
        lastBranch: normalizedBranch,
        lastActorId: actorId,
        lastActorName: name,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(userRef, {
        email,
        displayName,
        lastRole: role,
        lastDivision: normalizedDiv,
        lastBranch: normalizedBranch,
        lastActorId: actorId,
        lastActorName: name,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, userExists ? OperationType.UPDATE : OperationType.CREATE, userPath);
  }

  return {
    id: actorId,
    ownerId: user.uid,
    role,
    name,
    officerName,
    divisionIndex: normalizedDiv,
    branchIndex: normalizedBranch,
  };
}

export async function loadActors(user: User, admin: boolean): Promise<ActorDoc[]> {
  const path = 'actors';
  try {
    const q = admin
      ? query(collection(db, path), limit(200))
      : query(collection(db, path), where('ownerId', '==', user.uid), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id),
        ownerId: String(data.ownerId),
        role: (data.role as RoleCode) || 'o',
        name: String(data.name || ''),
        officerName: String(data.officerName || ''),
        divisionIndex: Number(data.divisionIndex ?? -1),
        branchIndex: Number(data.branchIndex ?? -1),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadWorkEntries(user: User, admin: boolean): Promise<WorkEntryDoc[]> {
  const path = 'workEntries';
  try {
    const q = admin
      ? query(collection(db, path), limit(500))
      : query(collection(db, path), where('ownerId', '==', user.uid), limit(500));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id),
        ownerId: String(data.ownerId),
        actorId: String(data.actorId),
        actorName: String(data.actorName || ''),
        role: (data.role as RoleCode) || 'o',
        divisionIndex: Number(data.divisionIndex ?? -1),
        branchIndex: Number(data.branchIndex ?? -1),
        day: String(data.day || ''),
        task: String(data.task || ''),
        count: Number(data.count || 0),
        minutes: Number(data.minutes || 0),
        hoursInput: Number(data.hoursInput || 0),
        minutesInput: Number(data.minutesInput || 0),
        items: Array.isArray(data.items) ? data.items.map((x) => String(x)) : [],
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveWorkEntry(
  user: User,
  actor: ActorDoc,
  taskTitle: string,
  count: number,
  hoursInput: number,
  minutesInput: number,
  items: string[]
): Promise<WorkEntryDoc> {
  const day = todayISO();
  const safeTask = clampString(taskTitle, 100);
  const entryId = buildWorkEntryId(actor.id, day, safeTask);
  const safeHours = clampInt(hoursInput, 0, 240);
  const safeMins = clampInt(minutesInput, 0, 59);
  const totalMinutes = clampInt(safeHours * 60 + safeMins, 0, 14400);
  const safeCount = clampInt(count, 0, 100000);
  const safeItems = items
    .map((x) => clampString(x, 200))
    .filter(Boolean)
    .slice(0, 50);

  const entryRef = doc(db, 'workEntries', entryId);
  const path = `workEntries/${entryId}`;
  let entryExists = false;
  try {
    const existing = await getDoc(entryRef);
    entryExists = existing.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  try {
    if (!entryExists) {
      await setDoc(entryRef, {
        id: entryId,
        ownerId: user.uid,
        actorId: actor.id,
        actorName: clampString(actor.name, 160),
        role: actor.role,
        divisionIndex: actor.divisionIndex,
        branchIndex: actor.branchIndex,
        day,
        task: safeTask,
        count: safeCount,
        minutes: totalMinutes,
        hoursInput: safeHours,
        minutesInput: safeMins,
        items: safeItems,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(entryRef, {
        actorName: clampString(actor.name, 160),
        role: actor.role,
        divisionIndex: actor.divisionIndex,
        branchIndex: actor.branchIndex,
        count: safeCount,
        minutes: totalMinutes,
        hoursInput: safeHours,
        minutesInput: safeMins,
        items: safeItems,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, entryExists ? OperationType.UPDATE : OperationType.CREATE, path);
  }

  return {
    id: entryId,
    ownerId: user.uid,
    actorId: actor.id,
    actorName: actor.name,
    role: actor.role,
    divisionIndex: actor.divisionIndex,
    branchIndex: actor.branchIndex,
    day,
    task: safeTask,
    count: safeCount,
    minutes: totalMinutes,
    hoursInput: safeHours,
    minutesInput: safeMins,
    items: safeItems,
  };
}

export async function loadComplaintLogs(user: User, admin: boolean): Promise<ComplaintLogDoc[]> {
  const path = 'complaintLogs';
  try {
    const q = admin
      ? query(collection(db, path), limit(500))
      : query(collection(db, path), where('ownerId', '==', user.uid), limit(500));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        const ts = data.createdAt;
        const createdAtMs =
          ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Number(data.dayMs || 0);
        return {
          id: String(data.id),
          ownerId: String(data.ownerId),
          actorId: String(data.actorId),
          actorName: String(data.actorName || ''),
          divisionIndex: Number(data.divisionIndex ?? -1),
          branchIndex: Number(data.branchIndex ?? -1),
          type: (data.type === 'resolved' ? 'resolved' : 'added') as 'added' | 'resolved',
          count: Number(data.count || 0),
          day: String(data.day || ''),
          dayMs: Number(data.dayMs || 0),
          createdAtMs,
        };
      })
      .sort((a, b) => (a.createdAtMs || 0) - (b.createdAtMs || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addComplaintLog(
  user: User,
  actor: ActorDoc,
  type: 'added' | 'resolved',
  count: number
): Promise<ComplaintLogDoc> {
  const day = todayISO();
  const dayMs = todayMs();
  const safeCount = clampInt(count, 1, 100000);
  const logId = buildComplaintLogId(actor.id, day);
  const path = `complaintLogs/${logId}`;

  try {
    await setDoc(doc(db, 'complaintLogs', logId), {
      id: logId,
      ownerId: user.uid,
      actorId: actor.id,
      actorName: clampString(actor.name, 160),
      divisionIndex: actor.divisionIndex,
      branchIndex: actor.branchIndex,
      type,
      count: safeCount,
      day,
      dayMs,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return {
    id: logId,
    ownerId: user.uid,
    actorId: actor.id,
    actorName: actor.name,
    divisionIndex: actor.divisionIndex,
    branchIndex: actor.branchIndex,
    type,
    count: safeCount,
    day,
    dayMs,
    createdAtMs: Date.now(),
  };
}

export async function deleteComplaintLog(logId: string): Promise<void> {
  const path = `complaintLogs/${logId}`;
  try {
    await deleteDoc(doc(db, 'complaintLogs', logId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/** Check whether a given actor falls within a viewing scope (self vs all under target). */
export function isActorInScope(
  actor: { id: string; role?: RoleCode; divisionIndex: number; branchIndex: number },
  scopeMode: 'self' | 'all',
  targetActor: ActorDoc
): boolean {
  if (scopeMode === 'self') return actor.id === targetActor.id;
  if (targetActor.role === 'c') return true;
  if (targetActor.role === 'd') return actor.divisionIndex === targetActor.divisionIndex;
  if (targetActor.role === 'b') {
    return (
      actor.divisionIndex === targetActor.divisionIndex &&
      actor.branchIndex === targetActor.branchIndex
    );
  }
  return actor.id === targetActor.id;
}
