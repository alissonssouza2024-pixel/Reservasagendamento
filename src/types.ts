export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  role: 'admin' | 'user';
  createdAt: string;
}

export interface Point {
  id: string;
  name: string;
  description: string;
  active: boolean;
}

export interface Shift {
  id: string;
  startTime: string; // HH:mm
  endTime: string;   // HH:mm
  active: boolean;
}

export interface Reservation {
  id: string;
  date: string; // YYYY-MM-DD
  pointId: string;
  shiftId: string;
  participants: Participant[];
  createdAt: string;
  updatedAt: string;
}

export interface Participant {
  uid: string;
  name: string;
}
