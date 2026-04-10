import { 
  db, 
  auth, 
  OperationType, 
  handleFirestoreError 
} from '../firebase';
import { 
  collection, 
  doc, 
  getDoc, 
  getDocs, 
  setDoc, 
  updateDoc, 
  deleteDoc, 
  query, 
  where, 
  orderBy, 
  onSnapshot,
  writeBatch,
  Timestamp
} from 'firebase/firestore';
import { UserProfile, Point, Shift, Reservation, Participant } from '../types';

export const firestoreService = {
  // Profiles
  async getProfile(uid: string) {
    const path = `profiles/${uid}`;
    try {
      const docSnap = await getDoc(doc(db, 'profiles', uid));
      if (docSnap.exists()) {
        return docSnap.data() as UserProfile;
      }
      return null;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  },

  async createProfile(profile: UserProfile) {
    const path = `profiles/${profile.uid}`;
    try {
      await setDoc(doc(db, 'profiles', profile.uid), {
        ...profile,
        updatedAt: new Date().toISOString()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  // Points
  async getPoints() {
    const path = 'points';
    try {
      const q = query(collection(db, 'points'), orderBy('name'));
      const querySnapshot = await getDocs(q);
      return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Point));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  // Shifts
  async getShifts() {
    const path = 'shifts';
    try {
      const q = query(collection(db, 'shifts'), orderBy('startTime'));
      const querySnapshot = await getDocs(q);
      return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Shift));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  // Reservations
  async getReservations() {
    const path = 'reservations';
    try {
      const querySnapshot = await getDocs(collection(db, 'reservations'));
      return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Reservation));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  async createReservation(reservation: Reservation) {
    const path = `reservations/${reservation.id}`;
    try {
      await setDoc(doc(db, 'reservations', reservation.id), {
        ...reservation,
        updatedAt: new Date().toISOString()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  async deleteReservation(id: string) {
    const path = `reservations/${id}`;
    try {
      await deleteDoc(doc(db, 'reservations', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  async createPoint(point: Point) {
    const path = `points/${point.id}`;
    try {
      await setDoc(doc(db, 'points', point.id), point);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  async createShift(shift: Shift) {
    const path = `shifts/${shift.id}`;
    try {
      await setDoc(doc(db, 'shifts', shift.id), shift);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  // Real-time Listeners
  subscribeToReservations(callback: (reservations: Reservation[]) => void) {
    const q = collection(db, 'reservations');
    return onSnapshot(q, (snapshot) => {
      const reservations = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Reservation));
      callback(reservations);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'reservations');
    });
  },

  subscribeToPoints(callback: (points: Point[]) => void) {
    const q = query(collection(db, 'points'), orderBy('name'));
    return onSnapshot(q, (snapshot) => {
      const points = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Point));
      callback(points);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'points');
    });
  },

  subscribeToShifts(callback: (shifts: Shift[]) => void) {
    const q = query(collection(db, 'shifts'), orderBy('startTime'));
    return onSnapshot(q, (snapshot) => {
      const shifts = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Shift));
      callback(shifts);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'shifts');
    });
  }
};
