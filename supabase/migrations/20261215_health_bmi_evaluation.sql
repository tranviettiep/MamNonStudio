-- Migration: Expand bmi_status check constraint for full WHO 2006/2007 BMI-for-age evaluation
-- Applied to Supabase project pfolsfadcmtbjnydvrpq

ALTER TABLE public.health_measurements
  DROP CONSTRAINT IF EXISTS health_measurements_bmi_status_check;

ALTER TABLE public.health_measurements
  ADD CONSTRAINT health_measurements_bmi_status_check
  CHECK (
    bmi_status IN (
      'severely_wasted',
      'wasted',
      'normal',
      'risk_overweight',
      'overweight',
      'obese',
      'none'
    )
  );
