-- Migration: Health checks (cân đo định kỳ) & Monthly meal calendars (công ăn tháng)
-- Applied to Supabase project pfolsfadcmtbjnydvrpq

CREATE TABLE IF NOT EXISTS public.monthly_meal_calendars (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  school_year_id uuid REFERENCES public.school_years(id) ON DELETE SET NULL,
  year_month text NOT NULL CHECK (year_month ~ '^\d{4}-\d{2}$'),
  excluded_dates text[] NOT NULL DEFAULT '{}',
  note text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, year_month)
);

CREATE INDEX IF NOT EXISTS idx_monthly_meal_calendars_user_ym
  ON public.monthly_meal_calendars (user_id, year_month);

ALTER TABLE public.monthly_meal_calendars ENABLE ROW LEVEL SECURITY;

CREATE POLICY monthly_meal_calendars_select ON public.monthly_meal_calendars
  FOR SELECT USING ((SELECT auth.uid()) = user_id);
CREATE POLICY monthly_meal_calendars_insert ON public.monthly_meal_calendars
  FOR INSERT WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY monthly_meal_calendars_update ON public.monthly_meal_calendars
  FOR UPDATE USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY monthly_meal_calendars_delete ON public.monthly_meal_calendars
  FOR DELETE USING ((SELECT auth.uid()) = user_id);

CREATE TABLE IF NOT EXISTS public.health_check_rounds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  school_year_id uuid REFERENCES public.school_years(id) ON DELETE SET NULL,
  round_number integer NOT NULL DEFAULT 1 CHECK (round_number BETWEEN 1 AND 12),
  title text NOT NULL DEFAULT '',
  check_date date NOT NULL DEFAULT CURRENT_DATE,
  authority_name text NOT NULL DEFAULT '',
  campus_name text NOT NULL DEFAULT '',
  location_name text NOT NULL DEFAULT '',
  principal_name text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_health_check_rounds_user_date
  ON public.health_check_rounds (user_id, check_date DESC);

ALTER TABLE public.health_check_rounds ENABLE ROW LEVEL SECURITY;

CREATE POLICY health_check_rounds_select ON public.health_check_rounds
  FOR SELECT USING ((SELECT auth.uid()) = user_id);
CREATE POLICY health_check_rounds_insert ON public.health_check_rounds
  FOR INSERT WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY health_check_rounds_update ON public.health_check_rounds
  FOR UPDATE USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY health_check_rounds_delete ON public.health_check_rounds
  FOR DELETE USING ((SELECT auth.uid()) = user_id);

CREATE TABLE IF NOT EXISTS public.health_measurements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  round_id uuid NOT NULL REFERENCES public.health_check_rounds(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  weight_kg numeric(5,2),
  height_cm numeric(5,1),
  weight_status text NOT NULL DEFAULT 'normal' CHECK (weight_status IN ('normal', 'underweight', 'none')),
  height_status text NOT NULL DEFAULT 'normal' CHECK (height_status IN ('normal', 'stunted', 'none')),
  bmi_status text NOT NULL DEFAULT 'normal' CHECK (bmi_status IN ('normal', 'overweight', 'obese')),
  manual_override boolean NOT NULL DEFAULT false,
  note text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (round_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_health_measurements_user_round
  ON public.health_measurements (user_id, round_id);
CREATE INDEX IF NOT EXISTS idx_health_measurements_student
  ON public.health_measurements (student_id);

ALTER TABLE public.health_measurements ENABLE ROW LEVEL SECURITY;

CREATE POLICY health_measurements_select ON public.health_measurements
  FOR SELECT USING ((SELECT auth.uid()) = user_id);
CREATE POLICY health_measurements_insert ON public.health_measurements
  FOR INSERT WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY health_measurements_update ON public.health_measurements
  FOR UPDATE USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY health_measurements_delete ON public.health_measurements
  FOR DELETE USING ((SELECT auth.uid()) = user_id);
