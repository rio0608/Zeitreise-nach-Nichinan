import {
  collection,
  doc,
  getDoc,
  getDocsFromServer,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
  limit,
  serverTimestamp,
  Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { Reservation } from '../types';

export interface StaffRequestRecord {
  uid: string;
  email: string;
  name: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt?: unknown;
}

export interface AdminMemberRecord {
  uid: string;
  email: string;
  name: string;
  addedBy: string;
  createdAt?: unknown;
}

const sanitizeDocId = (raw: string): string => {
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '');
  return cleaned.slice(0, 64);
};

const clampString = (raw: string | undefined, maxLen: number): string => {
  return (raw || '').trim().slice(0, maxLen);
};

const formatNowJst = (): string => {
  try {
    return new Date().toLocaleString('ja-JP', { timeZone: 'Asia/Tokyo' });
  } catch {
    return new Date().toLocaleString('ja-JP');
  }
};

export const upsertUserProfile = async (user: User): Promise<void> => {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const name = clampString(user.displayName || user.email?.split('@')[0] || 'ゲスト', 100) || 'ゲスト';
  const email = clampString(user.email || '', 254);
  const photoURL = clampString(user.photoURL || '', 2048);

  if (!email) return;

  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        name,
        photoURL,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        uid: user.uid,
        name,
        email,
        photoURL,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
};

export interface FirestoreReservation extends Reservation {
  ownerUid?: string;
  ownerEmail?: string;
  ownerName?: string;
  ownerPhotoURL?: string;
}

const buildFirestoreReservationPayload = (
  reservation: Reservation,
  authUser: User,
  forceValidStatus: boolean = true
): Record<string, unknown> => {
  const safeId = sanitizeDocId(reservation.id);
  const safeTicket = /^NCN-[0-9]+$/.test(reservation.ticketNumber)
    ? reservation.ticketNumber.slice(0, 20)
    : `NCN-${Math.floor(1000 + Math.random() * 9000)}`;
  const safeSpotId = sanitizeDocId(reservation.spotId);
  const safePhone = (reservation.phone || '').trim().replace(/[^0-9+\-() ]/g, '').slice(0, 24);
  const adultCount = Math.max(0, Math.min(500, Math.trunc(Number(reservation.adultCount) || 0)));
  const childCount = Math.max(0, Math.min(500, Math.trunc(Number(reservation.childCount) || 0)));
  const totalAmount = Math.max(0, Math.min(10_000_000, Math.round(Number(reservation.totalAmount) || 0)));

  const payload: Record<string, unknown> = {
    id: safeId,
    ticketNumber: safeTicket,
    ownerUid: authUser.uid,
    ownerName: clampString(authUser.displayName || reservation.customerName, 100),
    spotId: safeSpotId,
    spotName: clampString(reservation.spotName, 160),
    customerName: clampString(reservation.customerName, 100),
    phone: safePhone.length >= 6 ? safePhone : '000-0000-0000',
    date: /^\d{4}-\d{2}-\d{2}$/.test(reservation.date)
      ? reservation.date
      : new Date().toISOString().slice(0, 10),
    slotCategory:
      reservation.slotCategory === 'day' ||
      reservation.slotCategory === 'sunset' ||
      reservation.slotCategory === 'night'
        ? reservation.slotCategory
        : 'day',
    timeRange: clampString(reservation.timeRange, 50),
    adultCount,
    childCount,
    totalAmount,
    paymentMethod:
      reservation.paymentMethod === 'credit_card' ||
      reservation.paymentMethod === 'paypay' ||
      reservation.paymentMethod === 'local_pay'
        ? reservation.paymentMethod
        : 'local_pay',
    status: forceValidStatus
      ? 'valid'
      : reservation.status === 'used' || reservation.status === 'cancelled'
      ? reservation.status
      : 'valid',
    bookedAt: clampString(reservation.bookedAt || formatNowJst(), 64),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (authUser.email) {
    payload.ownerEmail = clampString(authUser.email, 254);
  }
  if (authUser.photoURL) {
    payload.ownerPhotoURL = clampString(authUser.photoURL, 2048);
  }
  if (reservation.selectedOption && reservation.selectedOption.trim()) {
    payload.selectedOption = clampString(reservation.selectedOption, 500);
  }
  if (Array.isArray(reservation.selectedOptionsDetail) && reservation.selectedOptionsDetail.length > 0) {
    payload.selectedOptionsDetail = reservation.selectedOptionsDetail.slice(0, 20).map((d) => ({
      name: clampString(d.name, 200),
      unitPrice: Number(d.unitPrice) || 0,
      count: Math.max(0, Math.trunc(Number(d.count) || 0)),
      subtotal: Number(d.subtotal) || 0,
    }));
  }
  if (!forceValidStatus && reservation.usedAt) {
    payload.usedAt = clampString(reservation.usedAt, 64);
  }

  return payload;
};

export const createReservationInFirestore = async (
  reservation: Reservation,
  authUser: User
): Promise<FirestoreReservation> => {
  const safeId = sanitizeDocId(reservation.id);
  const path = `reservations/${safeId}`;
  const payload = buildFirestoreReservationPayload(
    { ...reservation, id: safeId },
    authUser,
    true
  );

  try {
    await setDoc(doc(db, 'reservations', safeId), payload);
    return {
      ...reservation,
      id: safeId,
      ticketNumber: String(payload.ticketNumber),
      status: 'valid',
      ownerUid: authUser.uid,
      ownerEmail: authUser.email || undefined,
      ownerName: authUser.displayName || undefined,
      ownerPhotoURL: authUser.photoURL || undefined,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
};

export const subscribeMyReservations = (
  uid: string,
  onData: (items: FirestoreReservation[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe => {
  const path = 'reservations';
  const q = query(
    collection(db, path),
    where('ownerUid', '==', uid),
    limit(100)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => ({
        ...(d.data() as FirestoreReservation),
        id: (d.data() as FirestoreReservation)?.id || d.id,
      }));
      list.sort((a, b) =>
        `${b.date || ''}${b.bookedAt || ''}`.localeCompare(`${a.date || ''}${a.bookedAt || ''}`)
      );
      onData(list);
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // already logged
      }
    }
  );
};

export const subscribeAllReservationsForAdmin = (
  onData: (items: FirestoreReservation[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe => {
  const path = 'reservations';
  const q = query(collection(db, path), limit(500));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => ({
        ...(d.data() as FirestoreReservation),
        id: (d.data() as FirestoreReservation)?.id || d.id,
      }));
      list.sort((a, b) =>
        `${b.date || ''}${b.bookedAt || ''}`.localeCompare(`${a.date || ''}${a.bookedAt || ''}`)
      );
      onData(list);
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // already logged
      }
    }
  );
};

export const fetchMyReservationsFromServer = async (
  uid: string
): Promise<FirestoreReservation[]> => {
  const path = 'reservations';
  const q = query(
    collection(db, path),
    where('ownerUid', '==', uid),
    limit(100)
  );
  try {
    const snapshot = await getDocsFromServer(q);
    const list = snapshot.docs.map((d) => ({
      ...(d.data() as FirestoreReservation),
      id: (d.data() as FirestoreReservation)?.id || d.id,
    }));
    list.sort((a, b) =>
      `${b.date || ''}${b.bookedAt || ''}`.localeCompare(`${a.date || ''}${a.bookedAt || ''}`)
    );
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
};

export const fetchAllReservationsForAdminFromServer = async (): Promise<
  FirestoreReservation[]
> => {
  const path = 'reservations';
  const q = query(collection(db, path), limit(500));
  try {
    const snapshot = await getDocsFromServer(q);
    const list = snapshot.docs.map((d) => ({
      ...(d.data() as FirestoreReservation),
      id: (d.data() as FirestoreReservation)?.id || d.id,
    }));
    list.sort((a, b) =>
      `${b.date || ''}${b.bookedAt || ''}`.localeCompare(`${a.date || ''}${a.bookedAt || ''}`)
    );
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
};

export const updateReservationStatusInFirestore = async (
  reservationId: string,
  status: 'valid' | 'used' | 'cancelled',
  paymentMethod?: Reservation['paymentMethod'],
  usedAt?: string
): Promise<void> => {
  const safeId = sanitizeDocId(reservationId);
  const path = `reservations/${safeId}`;
  const patch: Record<string, unknown> = {
    status,
    updatedAt: serverTimestamp(),
  };
  if (status === 'used') {
    patch.usedAt = clampString(usedAt || formatNowJst(), 64);
  }
  if (paymentMethod) {
    patch.paymentMethod = paymentMethod;
  }

  try {
    await updateDoc(doc(db, 'reservations', safeId), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
};

export const deleteReservationInFirestore = async (reservationId: string): Promise<void> => {
  const safeId = sanitizeDocId(reservationId);
  const path = `reservations/${safeId}`;
  try {
    await deleteDoc(doc(db, 'reservations', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
};

export const upsertLegacyReservationToFirestoreDetailed = async (
  reservation: Reservation,
  authUser: User
): Promise<{ ok: boolean; created: boolean; error?: string }> => {
  const safeId = sanitizeDocId(reservation.id);
  if (!safeId) {
    return { ok: false, created: false, error: '予約IDが無効です' };
  }
  try {
    const ref = doc(db, 'reservations', safeId);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return { ok: true, created: false };
    }
    const payload = buildFirestoreReservationPayload(
      { ...reservation, id: safeId },
      authUser,
      true
    );
    await setDoc(ref, payload);
    return { ok: true, created: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { ok: false, created: false, error: msg };
  }
};

export const upsertLegacyReservationToFirestore = async (
  reservation: Reservation,
  authUser: User
): Promise<boolean> => {
  const res = await upsertLegacyReservationToFirestoreDetailed(reservation, authUser);
  return res.created;
};

export const submitStaffRequest = async (authUser: User): Promise<void> => {
  const path = `staffRequests/${authUser.uid}`;
  try {
    await setDoc(doc(db, 'staffRequests', authUser.uid), {
      uid: authUser.uid,
      email: clampString(authUser.email || '', 254),
      name: clampString(authUser.displayName || authUser.email?.split('@')[0] || 'スタッフ', 100),
      status: 'pending',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
};

export const subscribeMyStaffRequest = (
  uid: string,
  onData: (req: StaffRequestRecord | null) => void
): Unsubscribe => {
  return onSnapshot(
    doc(db, 'staffRequests', uid),
    (snap) => {
      onData(snap.exists() ? (snap.data() as StaffRequestRecord) : null);
    },
    () => {
      onData(null);
    }
  );
};

export const subscribePendingStaffRequests = (
  onData: (reqs: StaffRequestRecord[]) => void
): Unsubscribe => {
  const q = query(
    collection(db, 'staffRequests'),
    where('status', '==', 'pending'),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as StaffRequestRecord));
    },
    () => {
      onData([]);
    }
  );
};

export const subscribeAdminMembers = (
  onData: (members: AdminMemberRecord[]) => void
): Unsubscribe => {
  const q = query(collection(db, 'admins'), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as AdminMemberRecord));
    },
    () => {
      onData([]);
    }
  );
};

export const approveStaffRequest = async (
  req: StaffRequestRecord,
  adminUid: string
): Promise<void> => {
  try {
    await setDoc(doc(db, 'admins', req.uid), {
      uid: req.uid,
      email: clampString(req.email, 254),
      name: clampString(req.name, 100),
      addedBy: adminUid,
      createdAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'staffRequests', req.uid), {
      status: 'approved',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `admins/${req.uid}`);
  }
};

export const rejectStaffRequest = async (uid: string): Promise<void> => {
  try {
    await updateDoc(doc(db, 'staffRequests', uid), {
      status: 'rejected',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `staffRequests/${uid}`);
  }
};

export const removeAdminMember = async (uid: string): Promise<void> => {
  try {
    await deleteDoc(doc(db, 'admins', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `admins/${uid}`);
  }
};
