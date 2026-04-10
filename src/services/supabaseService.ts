import { supabase } from '../supabase';
import { UserProfile, Point, Shift, Reservation, Participant } from '../types';

export const supabaseService = {
  // Profiles
  async getProfile(uid: string) {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', uid)
      .single();
    if (error) return null;
    return data as UserProfile;
  },

  async createProfile(profile: UserProfile) {
    const { error } = await supabase
      .from('profiles')
      .insert({
        id: profile.uid,
        display_name: profile.displayName,
        email: profile.email,
        photo_url: profile.photoURL,
        role: profile.role,
        created_at: profile.createdAt
      });
    return { error };
  },

  // Points
  async getPoints() {
    const { data, error } = await supabase
      .from('points')
      .select('*')
      .order('name');
    return { data, error };
  },

  // Shifts
  async getShifts() {
    const { data, error } = await supabase
      .from('shifts')
      .select('*')
      .order('start_time');
    return { data, error };
  },

  // Reservations
  async getReservations() {
    const { data, error } = await supabase
      .from('reservations')
      .select(`
        *,
        participants:reservation_participants(*)
      `);
    return { data, error };
  },

  async createReservation(reservation: Reservation) {
    const { error: resError } = await supabase
      .from('reservations')
      .insert({
        id: reservation.id,
        date: reservation.date,
        point_id: reservation.pointId,
        shift_id: reservation.shiftId,
        created_at: reservation.createdAt,
        updated_at: reservation.updatedAt
      });

    if (resError) return { error: resError };

    const participantsData = reservation.participants.map(p => ({
      reservation_id: reservation.id,
      user_id: p.uid,
      name: p.name
    }));

    const { error: partError } = await supabase
      .from('reservation_participants')
      .insert(participantsData);

    return { error: partError };
  },

  async deleteReservation(id: string) {
    const { error } = await supabase
      .from('reservations')
      .delete()
      .eq('id', id);
    return { error };
  }
};
