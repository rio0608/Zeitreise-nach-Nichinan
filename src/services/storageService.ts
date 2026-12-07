import {
  NichinanSpot,
  OperationInfo,
  Reservation,
  CongestionLevel,
  ManualOperatingOverride,
} from '../types';
import { initialOperationInfo, nichinanSpotsData, sampleReservations } from '../data/initialData';

const OPERATION_STORAGE_KEY = 'nichinan_trip_operation_v2';
const RESERVATIONS_STORAGE_KEY = 'nichinan_trip_reservations_v2';
const MY_RESERVATIONS_KEY = 'nichinan_trip_my_reservations_v2';
const SPOTS_STORAGE_KEY = 'nichinan_trip_spots_v2';
const FAVORITES_STORAGE_KEY = 'nichinan_trip_favorites_v1';
const SPOT_STATUS_OVERRIDES_KEY = 'nichinan_trip_spot_status_overrides_v1';
const STAFF_ASSIGNED_SPOT_KEY = 'nichinan_staff_assigned_spot_v2';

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
          // Merge missing sample reservations so all venues have sample bookings available
          const existingIds = new Set(stored.map((r) => r.id));
          const missingSamples = sampleReservations.filter((s) => !existingIds.has(s.id));
          if (missingSamples.length > 0) {
            const merged = [...stored, ...missingSamples];
            try {
              localStorage.setItem(RESERVATIONS_STORAGE_KEY, JSON.stringify(merged));
            } catch {}
            return merged;
          }
          return stored;
        }
      }
    } catch {
      // ignore
    }
    // initialize with sample reservations
    try {
      localStorage.setItem(RESERVATIONS_STORAGE_KEY, JSON.stringify(sampleReservations));
    } catch {
      // ignore
    }
    return sampleReservations;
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

    try {
      localStorage.setItem(RESERVATIONS_STORAGE_KEY, JSON.stringify(updatedList));
      localStorage.setItem(MY_RESERVATIONS_KEY, JSON.stringify(updatedMyIds));
      window.dispatchEvent(new CustomEvent('nichinan_data_update'));
    } catch {
      // ignore
    }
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
