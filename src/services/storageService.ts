import {
  NichinanSpot,
  OperationInfo,
  Reservation,
  CongestionLevel,
  ManualOperatingOverride,
} from '../types';
import { initialOperationInfo, nichinanSpotsData } from '../data/initialData';

const OPERATION_STORAGE_KEY = 'nichinan_trip_operation_v2';
const RESERVATIONS_STORAGE_KEY = 'nichinan_trip_reservations_v3';
const MY_RESERVATIONS_KEY = 'nichinan_trip_my_reservations_v2';
const SPOTS_STORAGE_KEY = 'nichinan_trip_spots_v2';
const FAVORITES_STORAGE_KEY = 'nichinan_trip_favorites_v1';
const SPOT_STATUS_OVERRIDES_KEY = 'nichinan_trip_spot_status_overrides_v1';
const STAFF_ASSIGNED_SPOT_KEY = 'nichinan_staff_assigned_spot_v2';
const DELETED_RESERVATIONS_KEY = 'nichinan_deleted_reservations_v1';

const getLocalDeletedIds = (): string[] => {
  try {
    const raw = localStorage.getItem(DELETED_RESERVATIONS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter((v): v is string => typeof v === 'string');
      }
    }
  } catch {
    // ignore
  }
  return [];
};

const addLocalDeletedIds = (ids: string[]): Set<string> => {
  const merged = new Set([...getLocalDeletedIds(), ...ids]);
  try {
    localStorage.setItem(DELETED_RESERVATIONS_KEY, JSON.stringify(Array.from(merged).slice(-500)));
  } catch {
    // ignore
  }
  return merged;
};

const mergeReservationsList = (
  serverList: Reservation[],
  localList: Reservation[],
  deletedIds: Set<string>
): { merged: Reservation[]; missingOnServer: Reservation[] } => {
  const byId = new Map<string, Reservation>();
  const serverIds = new Set<string>();

  for (const srv of serverList) {
    if (!srv?.id || deletedIds.has(srv.id)) continue;
    serverIds.add(srv.id);
    byId.set(srv.id, srv);
  }

  const missingOnServer: Reservation[] = [];
  for (const loc of localList) {
    if (!loc?.id || deletedIds.has(loc.id)) continue;
    if (!serverIds.has(loc.id)) {
      byId.set(loc.id, loc);
      missingOnServer.push(loc);
    } else {
      const srv = byId.get(loc.id)!;
      if (srv.status === 'valid' && loc.status === 'used') {
        byId.set(loc.id, { ...srv, status: 'used', usedAt: loc.usedAt || srv.usedAt });
      }
    }
  }

  return { merged: Array.from(byId.values()), missingOnServer };
};

let isResyncingMissing = false;

export const storageService = {
  getOperationInfo(): OperationInfo {
    try {
      const data = localStorage.getItem(OPERATION_STORAGE_KEY);
      if (data) {
        return JSON.parse(data);
      }
    } catch {
      // ignore
    }
    return initialOperationInfo;
  },

  updateOperationInfo(info: Partial<OperationInfo>): OperationInfo {
    const current = this.getOperationInfo();
    const updated: OperationInfo = {
      ...current,
      ...info,
      lastUpdated: new Date().toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' }),
    };
    try {
      localStorage.setItem(OPERATION_STORAGE_KEY, JSON.stringify(updated));
      window.dispatchEvent(new CustomEvent('nichinan_data_update'));
    } catch {
      // ignore
    }
    return updated;
  },

  getSpots(): NichinanSpot[] {
    try {
      const data = localStorage.getItem(SPOTS_STORAGE_KEY);
      if (data) {
        const parsed: NichinanSpot[] = JSON.parse(data);
        const merged = nichinanSpotsData.map((fresh) => {
          const cached = parsed.find((item) => item.id === fresh.id);
          return cached
            ? {
                ...fresh,
                currentCongestion: cached.currentCongestion || fresh.currentCongestion,
              }
            : fresh;
        });
        try {
          localStorage.setItem(SPOTS_STORAGE_KEY, JSON.stringify(merged));
        } catch {}
        return merged;
      }
    } catch {
      // ignore
    }
    try {
      localStorage.setItem(SPOTS_STORAGE_KEY, JSON.stringify(nichinanSpotsData));
    } catch {
      // ignore
    }
    return nichinanSpotsData;
  },

  updateSpotCongestion(spotId: string, congestion: CongestionLevel): void {
    const spots = this.getSpots();
    const updated = spots.map((s) => (s.id === spotId ? { ...s, currentCongestion: congestion } : s));
    try {
      localStorage.setItem(SPOTS_STORAGE_KEY, JSON.stringify(updated));
      window.dispatchEvent(new CustomEvent('nichinan_data_update'));
    } catch {
      // ignore
    }
  },

  getAllReservations(): Reservation[] {
    try {
      const data = localStorage.getItem(RESERVATIONS_STORAGE_KEY);
      if (data) {
        const stored: Reservation[] = JSON.parse(data);
        if (Array.isArray(stored)) {
          return stored;
        }
      }
    } catch {
      // ignore
    }
    return [];
  },

  getStaffAssignedSpotId(): string | null {
    try {
      return localStorage.getItem(STAFF_ASSIGNED_SPOT_KEY) || null;
    } catch {
      return null;
    }
  },

  setStaffAssignedSpotId(spotId: string | null): void {
    try {
      if (spotId) {
        localStorage.setItem(STAFF_ASSIGNED_SPOT_KEY, spotId);
      } else {
        localStorage.removeItem(STAFF_ASSIGNED_SPOT_KEY);
      }
      window.dispatchEvent(new CustomEvent('nichinan_data_update'));
    } catch {
      // ignore
    }
  },

  getMyReservationIds(): string[] {
    try {
      const data = localStorage.getItem(MY_RESERVATIONS_KEY);
      if (data) {
        return JSON.parse(data);
      }
    } catch {
      // ignore
    }
    return [];
  },

  addReservation(reservation: Reservation): void {
    const list = this.getAllReservations();
    const updated = [reservation, ...list];
    try {
      localStorage.setItem(RESERVATIONS_STORAGE_KEY, JSON.stringify(updated));

      const myIds = this.getMyReservationIds();
      if (!myIds.includes(reservation.id)) {
        localStorage.setItem(MY_RESERVATIONS_KEY, JSON.stringify([reservation.id, ...myIds]));
      }
      window.dispatchEvent(new CustomEvent('nichinan_data_update'));
    } catch {
      // ignore
    }
  },

  updateReservationStatus(id: string, status: 'valid' | 'used' | 'cancelled'): Reservation | null {
    const list = this.getAllReservations();
    let updatedTarget: Reservation | null = null;
    const updated = list.map((res) => {
      if (res.id === id || res.ticketNumber === id) {
        updatedTarget = {
          ...res,
          status,
          usedAt: status === 'used' ? new Date().toLocaleString('ja-JP') : res.usedAt,
        };
        return updatedTarget;
      }
      return res;
    });

    if (updatedTarget) {
      try {
        localStorage.setItem(RESERVATIONS_STORAGE_KEY, JSON.stringify(updated));
        window.dispatchEvent(new CustomEvent('nichinan_data_update'));
      } catch {
        // ignore
      }
    }
    return updatedTarget;
  },

  completeReservationPayment(
    reservation: Reservation,
    paymentMethod: Reservation['paymentMethod']
  ): Reservation {
    const list = this.getAllReservations();
    const nowStr = new Date().toLocaleString('ja-JP');
    const paidRes: Reservation = {
      ...reservation,
      paymentMethod,
      status: 'used',
      usedAt: nowStr,
    };

    const exists = list.some(
      (res) => res.id === reservation.id || res.ticketNumber === reservation.ticketNumber
    );
    const updatedList = exists
      ? list.map((res) =>
          res.id === reservation.id || res.ticketNumber === reservation.ticketNumber
            ? { ...res, ...paidRes }
            : res
        )
      : [paidRes, ...list];

    try {
      localStorage.setItem(RESERVATIONS_STORAGE_KEY, JSON.stringify(updatedList));
      window.dispatchEvent(new CustomEvent('nichinan_data_update'));
    } catch {
      // ignore
    }
    return paidRes;
  },

  deleteReservation(id: string): void {
    const list = this.getAllReservations();
    const updatedList = list.filter((res) => res.id !== id && res.ticketNumber !== id);
    const myIds = this.getMyReservationIds();
    const updatedMyIds = myIds.filter((myId) => myId !== id);
    addLocalDeletedIds([id]);

    try {
      localStorage.setItem(RESERVATIONS_STORAGE_KEY, JSON.stringify(updatedList));
      localStorage.setItem(MY_RESERVATIONS_KEY, JSON.stringify(updatedMyIds));
      window.dispatchEvent(new CustomEvent('nichinan_data_update'));
    } catch {
      // ignore
    }
  },

  upsertReservationLocal(reservation: Reservation): void {
    const list = this.getAllReservations();
    const exists = list.some((r) => r.id === reservation.id);
    const updated = exists
      ? list.map((r) => (r.id === reservation.id ? reservation : r))
      : [reservation, ...list];
    try {
      localStorage.setItem(RESERVATIONS_STORAGE_KEY, JSON.stringify(updated));
      window.dispatchEvent(new CustomEvent('nichinan_data_update'));
    } catch {
      // ignore
    }
  },

  async createReservationOnServer(reservation: Reservation): Promise<Reservation> {
    const res = await fetch('/api/reservations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(reservation),
    });

    const data = (await res.json().catch(() => ({}))) as {
      reservation?: Reservation;
      error?: string;
    };

    if (!res.ok || !data.reservation) {
      throw new Error(data.error || '予約の登録に失敗しました。');
    }

    const saved = data.reservation;
    this.addReservation(saved);
    return saved;
  },

  async fetchAllReservationsFromServer(staffToken?: string | null): Promise<Reservation[]> {
    try {
      const headers: Record<string, string> = {};
      if (staffToken) {
        headers.Authorization = `Bearer ${staffToken}`;
      }
      const res = await fetch(`/api/reservations?_t=${Date.now()}`, {
        cache: 'no-store',
        headers,
      });
      if (res.ok) {
        const data = (await res.json()) as {
          reservations?: Reservation[];
          deletedIds?: string[];
        };
        if (Array.isArray(data.reservations)) {
          const deletedSet = addLocalDeletedIds(
            Array.isArray(data.deletedIds) ? data.deletedIds : []
          );
          const localList = this.getAllReservations();
          const { merged, missingOnServer } = mergeReservationsList(
            data.reservations,
            localList,
            deletedSet
          );

          try {
            localStorage.setItem(RESERVATIONS_STORAGE_KEY, JSON.stringify(merged));
            window.dispatchEvent(new CustomEvent('nichinan_data_update'));
          } catch {}

          // If the server restarted and lost local-only reservations, re-sync them idempotently
          if (missingOnServer.length > 0 && !isResyncingMissing) {
            isResyncingMissing = true;
            void (async () => {
              try {
                for (const item of missingOnServer.slice(0, 20)) {
                  await fetch('/api/reservations', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ ...item, preserveId: true }),
                  }).catch(() => {});
                }
              } finally {
                isResyncingMissing = false;
              }
            })();
          }

          return merged;
        }
      }
    } catch {}
    return this.getAllReservations();
  },

  async fetchStaffReservationsFromServer(
    staffToken: string
  ): Promise<{ ok: boolean; unauthorized?: boolean; reservations: Reservation[] }> {
    if (!staffToken) {
      return { ok: false, unauthorized: true, reservations: [] };
    }
    try {
      const res = await fetch(`/api/reservations?_t=${Date.now()}`, {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${staffToken}` },
      });
      if (res.status === 401) {
        return { ok: false, unauthorized: true, reservations: [] };
      }
      if (!res.ok) {
        return { ok: false, reservations: this.getAllReservations() };
      }
      const data = (await res.json()) as {
        reservations?: Reservation[];
        deletedIds?: string[];
      };
      if (Array.isArray(data.reservations)) {
        const deletedSet = addLocalDeletedIds(
          Array.isArray(data.deletedIds) ? data.deletedIds : []
        );
        const { merged } = mergeReservationsList(
          data.reservations,
          this.getAllReservations(),
          deletedSet
        );
        try {
          localStorage.setItem(RESERVATIONS_STORAGE_KEY, JSON.stringify(merged));
          window.dispatchEvent(new CustomEvent('nichinan_data_update'));
        } catch {
          // ignore
        }
        return { ok: true, reservations: merged };
      }
      return { ok: false, reservations: this.getAllReservations() };
    } catch {
      return { ok: false, reservations: this.getAllReservations() };
    }
  },

  async syncMyReservationsFromServer(): Promise<Reservation[]> {
    const myIds = this.getMyReservationIds();
    if (myIds.length === 0) {
      return [];
    }
    try {
      const res = await fetch('/api/reservations/lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: myIds }),
      });
      if (!res.ok) {
        return [];
      }
      const data = (await res.json()) as { reservations?: Reservation[] };
      if (!Array.isArray(data.reservations)) {
        return [];
      }
      const existing = this.getAllReservations();
      const byId = new Map(existing.map((r) => [r.id, r]));
      for (const srv of data.reservations) {
        byId.set(srv.id, srv);
      }
      const merged = Array.from(byId.values());
      try {
        localStorage.setItem(RESERVATIONS_STORAGE_KEY, JSON.stringify(merged));
        window.dispatchEvent(new CustomEvent('nichinan_data_update'));
      } catch {
        // ignore
      }
      return data.reservations;
    } catch {
      return [];
    }
  },

  async updateReservationStatusOnServer(
    id: string,
    status: 'valid' | 'used' | 'cancelled',
    staffToken: string | null,
    assignedSpotId?: string | null,
    paymentMethod?: Reservation['paymentMethod'],
    allowCrossSpot: boolean = false
  ): Promise<{
    ok: boolean;
    unauthorized?: boolean;
    error?: string;
    reservation?: Reservation;
  }> {
    if (!staffToken) {
      return { ok: false, unauthorized: true, error: 'スタッフ認証が必要です。' };
    }
    try {
      const res = await fetch(`/api/reservations/${encodeURIComponent(id)}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${staffToken}`,
        },
        body: JSON.stringify({
          status,
          assignedSpotId: assignedSpotId || undefined,
          paymentMethod,
          allowCrossSpot,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        reservation?: Reservation;
        error?: string;
      };
      if (res.status === 401) {
        return { ok: false, unauthorized: true, error: data.error };
      }
      if (!res.ok || !data.reservation) {
        return { ok: false, error: data.error || '更新に失敗しました。' };
      }
      this.upsertReservationLocal(data.reservation);
      return { ok: true, reservation: data.reservation };
    } catch {
      return { ok: false, error: 'サーバーとの通信に失敗しました。' };
    }
  },

  async checkinQrOnServer(
    ticketOrId: string,
    staffToken: string | null,
    assignedSpotId?: string | null,
    paymentMethod?: Reservation['paymentMethod'],
    fallbackReservation?: Reservation
  ): Promise<{
    ok: boolean;
    unauthorized?: boolean;
    error?: string;
    reservation?: Reservation;
  }> {
    if (!staffToken) {
      return { ok: false, unauthorized: true, error: 'スタッフ認証が必要です。' };
    }
    try {
      const res = await fetch('/api/reservations/checkin-qr', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${staffToken}`,
        },
        body: JSON.stringify({
          ticketOrId,
          assignedSpotId: assignedSpotId || undefined,
          paymentMethod,
          fallbackReservation,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        reservation?: Reservation;
        error?: string;
      };
      if (res.status === 401) {
        return { ok: false, unauthorized: true, error: data.error };
      }
      if (!res.ok || !data.reservation) {
        return { ok: false, error: data.error || '受付処理に失敗しました。' };
      }
      this.upsertReservationLocal(data.reservation);
      return { ok: true, reservation: data.reservation };
    } catch {
      return { ok: false, error: 'サーバーとの通信に失敗しました。' };
    }
  },

  async deleteReservationOnServer(id: string, staffToken?: string | null): Promise<void> {
    try {
      const headers: Record<string, string> = {};
      if (staffToken) {
        headers.Authorization = `Bearer ${staffToken}`;
      }
      await fetch(`/api/reservations/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers,
      });
    } catch {
      // ignore network error and remove locally
    }
    this.deleteReservation(id);
  },

  getFavoriteSpotIds(): string[] {
    try {
      const data = localStorage.getItem(FAVORITES_STORAGE_KEY);
      if (data) {
        const parsed = JSON.parse(data);
        if (Array.isArray(parsed)) {
          return parsed;
        }
      }
    } catch {
      // ignore
    }
    return [];
  },

  toggleFavoriteSpot(spotId: string): string[] {
    const current = this.getFavoriteSpotIds();
    const exists = current.includes(spotId);
    const updated = exists ? current.filter((id) => id !== spotId) : [spotId, ...current];
    try {
      localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(updated));
      window.dispatchEvent(new CustomEvent('nichinan_data_update'));
    } catch {
      // ignore
    }
    return updated;
  },

  getSpotStatusOverrides(): Record<string, ManualOperatingOverride> {
    try {
      const data = localStorage.getItem(SPOT_STATUS_OVERRIDES_KEY);
      if (data) {
        const parsed = JSON.parse(data);
        if (parsed && typeof parsed === 'object') {
          return parsed;
        }
      }
    } catch {
      // ignore
    }
    return {};
  },

  getSpotStatusOverride(spotId: string): ManualOperatingOverride {
    const map = this.getSpotStatusOverrides();
    return map[spotId] || 'auto';
  },

  updateSpotStatusOverride(spotId: string, override: ManualOperatingOverride): void {
    const map = this.getSpotStatusOverrides();
    if (override === 'auto') {
      delete map[spotId];
    } else {
      map[spotId] = override;
    }
    try {
      localStorage.setItem(SPOT_STATUS_OVERRIDES_KEY, JSON.stringify(map));
      window.dispatchEvent(new CustomEvent('nichinan_data_update'));
    } catch {
      // ignore
    }
  },
};
