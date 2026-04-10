-- Supabase Schema Migration
-- Created at: 2026-04-10

-- 1. Profiles table (extends Supabase Auth)
CREATE TABLE IF NOT EXISTS profiles (
  id UUID REFERENCES auth.users ON DELETE CASCADE PRIMARY KEY,
  display_name TEXT,
  email TEXT,
  photo_url TEXT,
  role TEXT CHECK (role IN ('admin', 'user')) DEFAULT 'user',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Points table
CREATE TABLE IF NOT EXISTS points (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Shifts table
CREATE TABLE IF NOT EXISTS shifts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  start_time TEXT NOT NULL, -- HH:mm
  end_time TEXT NOT NULL,   -- HH:mm
  active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Reservations table
CREATE TABLE IF NOT EXISTS reservations (
  id TEXT PRIMARY KEY, -- Format: YYYY-MM-DD-pointId-shiftId
  date DATE NOT NULL,
  point_id UUID REFERENCES points(id) ON DELETE CASCADE,
  shift_id UUID REFERENCES shifts(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Participants table (Relational approach for participants array)
CREATE TABLE IF NOT EXISTS reservation_participants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reservation_id TEXT REFERENCES reservations(id) ON DELETE CASCADE,
  user_id TEXT, -- Can be UUID or custom string for companions
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. App Config table for version synchronization
CREATE TABLE IF NOT EXISTS app_config (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

INSERT INTO app_config (key, value) VALUES ('min_client_version', '1.0.0') ON CONFLICT (key) DO NOTHING;

-- Enable Row Level Security (RLS)
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE points ENABLE ROW LEVEL SECURITY;
ALTER TABLE shifts ENABLE ROW LEVEL SECURITY;
ALTER TABLE reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE reservation_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE app_config ENABLE ROW LEVEL SECURITY;

-- RLS Policies
-- ... (existing policies)

-- App Config: Everyone can read, only admins can write
CREATE POLICY "App config is viewable by everyone" ON app_config FOR SELECT USING (true);
CREATE POLICY "Only admins can modify app config" ON app_config FOR ALL USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
);

-- Profiles: Users can read all profiles, but only update their own
CREATE POLICY "Public profiles are viewable by everyone" ON profiles FOR SELECT USING (true);
CREATE POLICY "Users can insert their own profile" ON profiles FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON profiles FOR UPDATE USING (auth.uid() = id);

-- Points: Everyone can read, only admins can write
CREATE POLICY "Points are viewable by everyone" ON points FOR SELECT USING (true);
CREATE POLICY "Only admins can modify points" ON points FOR ALL USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
);

-- Shifts: Everyone can read, only admins can write
CREATE POLICY "Shifts are viewable by everyone" ON shifts FOR SELECT USING (true);
CREATE POLICY "Only admins can modify shifts" ON shifts FOR ALL USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
);

-- Reservations: Everyone can read, authenticated users can create/update
CREATE POLICY "Reservations are viewable by everyone" ON reservations FOR SELECT USING (true);
CREATE POLICY "Authenticated users can create reservations" ON reservations FOR INSERT WITH CHECK (auth.role() = 'authenticated');
CREATE POLICY "Users can delete their own reservations" ON reservations FOR DELETE USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin') OR
  EXISTS (SELECT 1 FROM reservation_participants WHERE reservation_id = reservations.id AND user_id = auth.uid()::text)
);

-- Participants: Everyone can read, authenticated users can manage
CREATE POLICY "Participants are viewable by everyone" ON reservation_participants FOR SELECT USING (true);
CREATE POLICY "Authenticated users can manage participants" ON reservation_participants FOR ALL USING (auth.role() = 'authenticated');

-- Initial Data (matching INITIAL_POINTS and INITIAL_SHIFTS)
INSERT INTO points (id, name, active) VALUES
  ('00000000-0000-0000-0000-000000000001', 'Carrinho (Genaro)', true),
  ('00000000-0000-0000-0000-000000000002', 'Carrinho (Bosque)', true),
  ('00000000-0000-0000-0000-000000000003', 'Carrinho (Nova Dias D''Ávila)', true),
  ('00000000-0000-0000-0000-000000000004', 'Display (Genaro)', true),
  ('00000000-0000-0000-0000-000000000005', 'Display (Nova Dias D''Ávila)', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO shifts (id, start_time, end_time, active) VALUES
  ('00000000-0000-0000-0000-000000000011', '06:00', '08:00', true),
  ('00000000-0000-0000-0000-000000000012', '08:00', '10:00', true),
  ('00000000-0000-0000-0000-000000000013', '10:00', '12:00', true),
  ('00000000-0000-0000-0000-000000000014', '14:00', '16:00', true),
  ('00000000-0000-0000-0000-000000000015', '16:00', '18:00', true),
  ('00000000-0000-0000-0000-000000000016', '18:00', '20:00', true)
ON CONFLICT (id) DO NOTHING;
