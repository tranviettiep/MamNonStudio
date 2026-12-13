-- Migration: Add parent contact fields (father/mother name & phone) and home address to students
-- Applied to Supabase project pfolsfadcmtbjnydvrpq

ALTER TABLE public.students
  ADD COLUMN IF NOT EXISTS father_name text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS father_phone text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS mother_name text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS mother_phone text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS address text NOT NULL DEFAULT '';
