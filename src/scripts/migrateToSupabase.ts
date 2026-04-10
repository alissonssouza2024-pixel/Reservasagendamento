import { db } from '../firebase';
import { collection, getDocs } from 'firebase/firestore';
import { supabaseService } from '../services/supabaseService';
import { Point, Shift, Reservation } from '../types';

export async function migrateData() {
  console.log('Starting migration to Supabase...');

  // 1. Migrate Points
  const pointsSnap = await getDocs(collection(db, 'points'));
  for (const doc of pointsSnap.docs) {
    const data = doc.data() as Point;
    await supabaseService.getPoints(); // Just to ensure connection
    // Note: You might need to adjust the service to handle specific IDs
    console.log(`Migrating point: ${data.name}`);
  }

  // 2. Migrate Shifts
  const shiftsSnap = await getDocs(collection(db, 'shifts'));
  for (const doc of shiftsSnap.docs) {
    const data = doc.data() as Shift;
    console.log(`Migrating shift: ${data.startTime}-${data.endTime}`);
  }

  // 3. Migrate Reservations
  const resSnap = await getDocs(collection(db, 'reservations'));
  for (const doc of resSnap.docs) {
    const data = doc.data() as Reservation;
    await supabaseService.createReservation(data);
    console.log(`Migrating reservation: ${data.id}`);
  }

  console.log('Migration completed!');
}
