-- ============================================================================
-- FuelGuard AI - Phase 1 Idempotent Supabase Schema & Row Level Security (RLS)
-- Safe to re-run: uses CREATE TABLE IF NOT EXISTS and DROP POLICY IF EXISTS.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Users & Preferences
CREATE TABLE IF NOT EXISTS public.users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'athlete' CHECK (role IN ('athlete', 'coach', 'healthcare', 'admin')),
  sport TEXT NOT NULL DEFAULT 'General Athletic',
  primary_goal TEXT NOT NULL DEFAULT 'Performance & Recovery',
  baseline_days INTEGER NOT NULL DEFAULT 7,
  consent_granted BOOLEAN NOT NULL DEFAULT FALSE,
  consent_timestamp TIMESTAMPTZ,
  consent_scopes TEXT[] NOT NULL DEFAULT '{}',
  preferences JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Daily Check-Ins
CREATE TABLE IF NOT EXISTS public.daily_checkins (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  check_in_time TEXT,
  activity_type TEXT NOT NULL DEFAULT 'Training',
  workout_duration INTEGER NOT NULL DEFAULT 0,
  perceived_intensity INTEGER NOT NULL DEFAULT 5 CHECK (perceived_intensity BETWEEN 1 AND 10),
  workload INTEGER NOT NULL DEFAULT 0,
  skipped_meals TEXT[] NOT NULL DEFAULT '{}',
  meal_regularity TEXT NOT NULL DEFAULT 'regular' CHECK (meal_regularity IN ('regular', 'irregular', 'erratic')),
  post_workout_fueling BOOLEAN NOT NULL DEFAULT TRUE,
  post_workout_food_description TEXT NOT NULL DEFAULT '',
  hydration_liters NUMERIC(4,2) NOT NULL DEFAULT 2.0,
  hydration_adequacy TEXT NOT NULL DEFAULT 'adequate' CHECK (hydration_adequacy IN ('optimal', 'adequate', 'insufficient')),
  sleep_hours NUMERIC(4,2) NOT NULL DEFAULT 7.5,
  sleep_quality INTEGER NOT NULL DEFAULT 7 CHECK (sleep_quality BETWEEN 1 AND 10),
  fatigue INTEGER NOT NULL DEFAULT 3 CHECK (fatigue BETWEEN 1 AND 10),
  soreness INTEGER NOT NULL DEFAULT 3 CHECK (soreness BETWEEN 1 AND 10),
  energy_level INTEGER NOT NULL DEFAULT 7 CHECK (energy_level BETWEEN 1 AND 10),
  performance_change TEXT NOT NULL DEFAULT 'stable' CHECK (performance_change IN ('improved', 'stable', 'declined')),
  performance_notes TEXT NOT NULL DEFAULT '',
  symptoms TEXT[] NOT NULL DEFAULT '{}',
  notes TEXT NOT NULL DEFAULT '',
  is_partial BOOLEAN NOT NULL DEFAULT FALSE,
  missing_fields TEXT[] NOT NULL DEFAULT '{}',
  voice_assisted BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_daily_checkins_user_date ON public.daily_checkins (user_id, date DESC);

-- 3. Risk Assessments
CREATE TABLE IF NOT EXISTS public.risk_assessments (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  check_in_id TEXT,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  rule_engine_version TEXT NOT NULL DEFAULT '1.0.0',
  score INTEGER NOT NULL CHECK (score BETWEEN 0 AND 100),
  band TEXT NOT NULL CHECK (band IN ('GREEN', 'YELLOW', 'ORANGE', 'RED')),
  band_name TEXT NOT NULL,
  contributing_factors JSONB NOT NULL DEFAULT '[]'::jsonb,
  missing_data_factors TEXT[] NOT NULL DEFAULT '{}',
  limitations TEXT[] NOT NULL DEFAULT '{}',
  recommendations TEXT[] NOT NULL DEFAULT '{}',
  emergency_alert JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_risk_assessments_user_ts ON public.risk_assessments (user_id, timestamp DESC);

-- 4. Wearable Observations
CREATE TABLE IF NOT EXISTS public.wearable_observations (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  device_or_provider_id TEXT NOT NULL,
  metric_type TEXT NOT NULL CHECK (
    metric_type IN (
      'STEPS',
      'HEART_RATE',
      'RESTING_HEART_RATE',
      'HEART_RATE_VARIABILITY',
      'SLEEP_DURATION',
      'ACTIVE_CALORIES',
      'SPO2'
    )
  ),
  numeric_value NUMERIC(10,2) NOT NULL,
  unit TEXT NOT NULL,
  start_timestamp TIMESTAMPTZ NOT NULL,
  end_timestamp TIMESTAMPTZ,
  source TEXT NOT NULL DEFAULT 'simulated',
  sample_type TEXT NOT NULL DEFAULT 'summary',
  data_quality_status TEXT NOT NULL DEFAULT 'simulated' CHECK (data_quality_status IN ('verified', 'simulated', 'stale')),
  sync_timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  provider_reference_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_wearable_obs_user_metric_ts ON public.wearable_observations (user_id, metric_type, start_timestamp DESC);

-- 5. Hardware / Wokwi Sensor Telemetry (Paginated / Bounded History)
CREATE TABLE IF NOT EXISTS public.sensor_telemetry (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id TEXT NOT NULL DEFAULT 'esp32-wokwi-node',
  temperature NUMERIC(6,2) NOT NULL,
  acceleration_x NUMERIC(6,2) NOT NULL DEFAULT 0,
  acceleration_y NUMERIC(6,2) NOT NULL DEFAULT 0,
  acceleration_z NUMERIC(6,2) NOT NULL DEFAULT 9.81,
  motion NUMERIC(6,2) NOT NULL,
  risk_level INTEGER NOT NULL CHECK (risk_level BETWEEN 0 AND 4),
  risk_name TEXT NOT NULL,
  message TEXT NOT NULL DEFAULT '',
  buzzer_silenced BOOLEAN NOT NULL DEFAULT FALSE,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_sensor_telemetry_recorded_at ON public.sensor_telemetry (recorded_at DESC);

-- 6. Notifications
CREATE TABLE IF NOT EXISTS public.notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'info' CHECK (severity IN ('info', 'warning', 'critical')),
  type TEXT NOT NULL DEFAULT 'system',
  read BOOLEAN NOT NULL DEFAULT FALSE,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_notifications_user_ts ON public.notifications (user_id, timestamp DESC);

-- 7. Security & Provenance Audit Logs
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT,
  action TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id TEXT,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  ip TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs (created_at DESC);

-- ============================================================================
-- ENABLE ROW LEVEL SECURITY (RLS) ON EVERY TABLE
-- ============================================================================
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_checkins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.risk_assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wearable_observations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sensor_telemetry ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- EXPLICIT RLS POLICIES (SELECT, INSERT, UPDATE, DELETE)
-- ============================================================================

-- users
DROP POLICY IF EXISTS users_select_own ON public.users;
CREATE POLICY users_select_own ON public.users FOR SELECT USING (auth.uid()::text = id);
DROP POLICY IF EXISTS users_insert_own ON public.users;
CREATE POLICY users_insert_own ON public.users FOR INSERT WITH CHECK (auth.uid()::text = id);
DROP POLICY IF EXISTS users_update_own ON public.users;
CREATE POLICY users_update_own ON public.users FOR UPDATE USING (auth.uid()::text = id) WITH CHECK (auth.uid()::text = id);
DROP POLICY IF EXISTS users_delete_own ON public.users;
CREATE POLICY users_delete_own ON public.users FOR DELETE USING (auth.uid()::text = id);

-- daily_checkins
DROP POLICY IF EXISTS checkins_select_own ON public.daily_checkins;
CREATE POLICY checkins_select_own ON public.daily_checkins FOR SELECT USING (auth.uid()::text = user_id);
DROP POLICY IF EXISTS checkins_insert_own ON public.daily_checkins;
CREATE POLICY checkins_insert_own ON public.daily_checkins FOR INSERT WITH CHECK (auth.uid()::text = user_id);
DROP POLICY IF EXISTS checkins_update_own ON public.daily_checkins;
CREATE POLICY checkins_update_own ON public.daily_checkins FOR UPDATE USING (auth.uid()::text = user_id) WITH CHECK (auth.uid()::text = user_id);
DROP POLICY IF EXISTS checkins_delete_own ON public.daily_checkins;
CREATE POLICY checkins_delete_own ON public.daily_checkins FOR DELETE USING (auth.uid()::text = user_id);

-- risk_assessments
DROP POLICY IF EXISTS risk_select_own ON public.risk_assessments;
CREATE POLICY risk_select_own ON public.risk_assessments FOR SELECT USING (auth.uid()::text = user_id);
DROP POLICY IF EXISTS risk_insert_own ON public.risk_assessments;
CREATE POLICY risk_insert_own ON public.risk_assessments FOR INSERT WITH CHECK (auth.uid()::text = user_id);
DROP POLICY IF EXISTS risk_update_own ON public.risk_assessments;
CREATE POLICY risk_update_own ON public.risk_assessments FOR UPDATE USING (auth.uid()::text = user_id) WITH CHECK (auth.uid()::text = user_id);
DROP POLICY IF EXISTS risk_delete_own ON public.risk_assessments;
CREATE POLICY risk_delete_own ON public.risk_assessments FOR DELETE USING (auth.uid()::text = user_id);

-- wearable_observations
DROP POLICY IF EXISTS wearables_select_own ON public.wearable_observations;
CREATE POLICY wearables_select_own ON public.wearable_observations FOR SELECT USING (auth.uid()::text = user_id);
DROP POLICY IF EXISTS wearables_insert_own ON public.wearable_observations;
CREATE POLICY wearables_insert_own ON public.wearable_observations FOR INSERT WITH CHECK (auth.uid()::text = user_id);
DROP POLICY IF EXISTS wearables_update_own ON public.wearable_observations;
CREATE POLICY wearables_update_own ON public.wearable_observations FOR UPDATE USING (auth.uid()::text = user_id) WITH CHECK (auth.uid()::text = user_id);
DROP POLICY IF EXISTS wearables_delete_own ON public.wearable_observations;
CREATE POLICY wearables_delete_own ON public.wearable_observations FOR DELETE USING (auth.uid()::text = user_id);

-- sensor_telemetry (authenticated users can read telemetry; backend service role manages writes/cleanup)
DROP POLICY IF EXISTS telemetry_select_authenticated ON public.sensor_telemetry;
CREATE POLICY telemetry_select_authenticated ON public.sensor_telemetry FOR SELECT USING (auth.role() IN ('authenticated', 'service_role'));
DROP POLICY IF EXISTS telemetry_insert_service ON public.sensor_telemetry;
CREATE POLICY telemetry_insert_service ON public.sensor_telemetry FOR INSERT WITH CHECK (auth.role() = 'service_role');
DROP POLICY IF EXISTS telemetry_update_service ON public.sensor_telemetry;
CREATE POLICY telemetry_update_service ON public.sensor_telemetry FOR UPDATE USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');
DROP POLICY IF EXISTS telemetry_delete_service ON public.sensor_telemetry;
CREATE POLICY telemetry_delete_service ON public.sensor_telemetry FOR DELETE USING (auth.role() = 'service_role');

-- notifications
DROP POLICY IF EXISTS notifications_select_own ON public.notifications;
CREATE POLICY notifications_select_own ON public.notifications FOR SELECT USING (auth.uid()::text = user_id);
DROP POLICY IF EXISTS notifications_insert_own ON public.notifications;
CREATE POLICY notifications_insert_own ON public.notifications FOR INSERT WITH CHECK (auth.uid()::text = user_id);
DROP POLICY IF EXISTS notifications_update_own ON public.notifications;
CREATE POLICY notifications_update_own ON public.notifications FOR UPDATE USING (auth.uid()::text = user_id) WITH CHECK (auth.uid()::text = user_id);
DROP POLICY IF EXISTS notifications_delete_own ON public.notifications;
CREATE POLICY notifications_delete_own ON public.notifications FOR DELETE USING (auth.uid()::text = user_id);

-- audit_logs (users can view own logs; backend service role inserts/manages audit trail)
DROP POLICY IF EXISTS audit_select_own ON public.audit_logs;
CREATE POLICY audit_select_own ON public.audit_logs FOR SELECT USING (auth.uid()::text = user_id);
DROP POLICY IF EXISTS audit_insert_service ON public.audit_logs;
CREATE POLICY audit_insert_service ON public.audit_logs FOR INSERT WITH CHECK (auth.role() = 'service_role');
DROP POLICY IF EXISTS audit_update_service ON public.audit_logs;
CREATE POLICY audit_update_service ON public.audit_logs FOR UPDATE USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');
DROP POLICY IF EXISTS audit_delete_service ON public.audit_logs;
CREATE POLICY audit_delete_service ON public.audit_logs FOR DELETE USING (auth.role() = 'service_role');
