import { User } from 'firebase/auth';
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
import { db, handleFirestoreError, OperationType } from '../firebase';
import { LogLevel, ProxyConfig, UpstreamProxy } from '../types';

export interface SavedProxyProfile {
  id: string;
  name: string;
  config: ProxyConfig;
  updatedAtLabel: string;
}

const VALID_LOG_LEVELS = new Set<LogLevel>(['DEBUG', 'INFO', 'WARNING', 'ERROR']);

function clampStr(val: string, max: number, fallback = ''): string {
  const cleaned = (val ?? fallback).trim();
  return cleaned.length > max ? cleaned.slice(0, max) : cleaned;
}

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  return cleaned || `cfg-${Date.now()}`;
}

export function sanitizeUpstreams(upstreams: UpstreamProxy[]): UpstreamProxy[] {
  return upstreams.slice(0, 25).map((u) => ({
    id: sanitizeId(u.id),
    label: clampStr(u.label, 80, 'Upstream'),
    url: clampStr(u.url, 300, ''),
    protocol: u.protocol === 'https' || u.protocol === 'socks5' ? u.protocol : 'http',
    host: clampStr(u.host, 253, ''),
    port: Math.max(1, Math.min(65535, Math.round(Number(u.port) || 8080))),
    hasAuth: Boolean(u.hasAuth),
    enabled: Boolean(u.enabled),
  }));
}

export async function ensureUserProfile(user: User): Promise<void> {
  const path = `users/${user.uid}/profile/main`;
  const ref = doc(db, 'users', user.uid, 'profile', 'main');
  try {
    const snap = await getDoc(ref);
    const displayName = clampStr(
      user.displayName || user.email?.split('@')[0] || 'User',
      120,
      'User'
    );
    const email = clampStr(user.email || '', 254, 'unknown@example.com');
    const photoUrl = user.photoURL ? clampStr(user.photoURL, 512, '') : '';

    if (!snap.exists()) {
      await setDoc(ref, {
        ownerId: user.uid,
        displayName,
        email,
        ...(photoUrl ? { photoUrl } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const prev = snap.data();
      const needsUpdate =
        prev.displayName !== displayName ||
        prev.email !== email ||
        (prev.photoUrl || '') !== photoUrl;
      if (needsUpdate) {
        await updateDoc(ref, {
          displayName,
          email,
          ...(photoUrl ? { photoUrl } : {}),
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function listUserConfigs(uid: string): Promise<SavedProxyProfile[]> {
  const path = `users/${uid}/proxyConfigs`;
  try {
    const q = query(
      collection(db, 'users', uid, 'proxyConfigs'),
      where('ownerId', '==', uid),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      const updatedTs = d.updatedAt?.toDate ? d.updatedAt.toDate() : null;
      const logLevel = VALID_LOG_LEVELS.has(d.logLevel as LogLevel)
        ? (d.logLevel as LogLevel)
        : 'INFO';
      return {
        id: docSnap.id,
        name: String(d.name || 'Default Profile'),
        updatedAtLabel: updatedTs
          ? updatedTs.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
          : 'Saved',
        config: {
          host: String(d.host || '127.0.0.1'),
          port: Number(d.port || 8080),
          authEnabled: Boolean(d.authEnabled),
          username: String(d.username || ''),
          password: String(d.password || ''),
          timeoutSeconds: Number(d.timeoutSeconds || 15),
          logLevel,
          configFileName: String(d.configFileName || 'proxy_config.json'),
          fallbackToDirect: Boolean(d.fallbackToDirect),
          upstreams: Array.isArray(d.upstreams) ? d.upstreams : [],
        },
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveUserConfig(
  uid: string,
  profileId: string,
  name: string,
  config: ProxyConfig
): Promise<SavedProxyProfile> {
  const safeId = sanitizeId(profileId);
  const path = `users/${uid}/proxyConfigs/${safeId}`;
  const ref = doc(db, 'users', uid, 'proxyConfigs', safeId);

  const safeName = clampStr(name, 80, 'My Local Proxy');
  const safeHost = clampStr(config.host, 253, '127.0.0.1');
  const safePort = Math.max(1, Math.min(65535, Math.round(Number(config.port) || 8080)));
  const safeUser = clampStr(config.username, 64, '');
  const safePass = (config.password ?? '').slice(0, 128);
  const safeTimeout = Math.max(3, Math.min(120, Math.round(Number(config.timeoutSeconds) || 15)));
  const safeLogLevel: LogLevel = VALID_LOG_LEVELS.has(config.logLevel) ? config.logLevel : 'INFO';
  const safeFilename = clampStr(config.configFileName, 80, 'proxy_config.json');
  const safeUpstreams = sanitizeUpstreams(config.upstreams);

  try {
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await setDoc(ref, {
        ownerId: uid,
        name: safeName,
        host: safeHost,
        port: safePort,
        authEnabled: Boolean(config.authEnabled),
        username: safeUser,
        password: safePass,
        timeoutSeconds: safeTimeout,
        logLevel: safeLogLevel,
        configFileName: safeFilename,
        fallbackToDirect: Boolean(config.fallbackToDirect),
        upstreams: safeUpstreams,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        name: safeName,
        host: safeHost,
        port: safePort,
        authEnabled: Boolean(config.authEnabled),
        username: safeUser,
        password: safePass,
        timeoutSeconds: safeTimeout,
        logLevel: safeLogLevel,
        configFileName: safeFilename,
        fallbackToDirect: Boolean(config.fallbackToDirect),
        upstreams: safeUpstreams,
        updatedAt: serverTimestamp(),
      });
    }

    return {
      id: safeId,
      name: safeName,
      updatedAtLabel: 'Just now',
      config: {
        host: safeHost,
        port: safePort,
        authEnabled: Boolean(config.authEnabled),
        username: safeUser,
        password: safePass,
        timeoutSeconds: safeTimeout,
        logLevel: safeLogLevel,
        configFileName: safeFilename,
        fallbackToDirect: Boolean(config.fallbackToDirect),
        upstreams: safeUpstreams,
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteUserConfig(uid: string, profileId: string): Promise<void> {
  const safeId = sanitizeId(profileId);
  const path = `users/${uid}/proxyConfigs/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'proxyConfigs', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
