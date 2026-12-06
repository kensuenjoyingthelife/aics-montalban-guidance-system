-- Certificate of Participation requests collected on student Sign Out
-- Run in Supabase SQL Editor: https://supabase.com/dashboard/project/mfkudukapnvbmwcfhhzn/sql/new

CREATE TABLE IF NOT EXISTS public.certificate_requests (
  id BIGSERIAL PRIMARY KEY,
  student_number TEXT NOT NULL UNIQUE,
  last_name TEXT NOT NULL,
  first_name TEXT NOT NULL,
  middle_name TEXT NOT NULL DEFAULT '',
  formatted_full_name TEXT NOT NULL,
  gmail TEXT NOT NULL,
  grade_section TEXT NOT NULL DEFAULT '',
  certificate_code TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.certificate_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow read for monitor" ON public.certificate_requests;
CREATE POLICY "Allow read for monitor"
  ON public.certificate_requests
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE OR REPLACE FUNCTION public.submit_certificate_request(
  p_student_number TEXT,
  p_last_name TEXT,
  p_first_name TEXT,
  p_middle_name TEXT,
  p_gmail TEXT,
  p_grade_section TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_ln TEXT := UPPER(TRIM(COALESCE(p_last_name, '')));
  v_fn TEXT := UPPER(TRIM(COALESCE(p_first_name, '')));
  v_mn TEXT := UPPER(TRIM(COALESCE(p_middle_name, '')));
  v_formatted TEXT;
  v_code TEXT;
BEGIN
  IF v_ln = '' OR v_fn = '' OR TRIM(COALESCE(p_gmail, '')) = '' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'missing_fields');
  END IF;

  v_formatted := v_ln || ', ' || v_fn || CASE WHEN v_mn <> '' THEN ', ' || v_mn ELSE '' END;
  v_code := 'AICS-CERT-2026-' || UPPER(SUBSTRING(MD5(p_student_number || '-AICS') FROM 1 FOR 6));

  INSERT INTO public.certificate_requests (
    student_number, last_name, first_name, middle_name, formatted_full_name, gmail, grade_section, certificate_code, updated_at
  )
  VALUES (
    TRIM(p_student_number), v_ln, v_fn, v_mn, v_formatted, LOWER(TRIM(p_gmail)), COALESCE(TRIM(p_grade_section), ''), v_code, NOW()
  )
  ON CONFLICT (student_number) DO UPDATE SET
    last_name = EXCLUDED.last_name,
    first_name = EXCLUDED.first_name,
    middle_name = EXCLUDED.middle_name,
    formatted_full_name = EXCLUDED.formatted_full_name,
    gmail = EXCLUDED.gmail,
    grade_section = EXCLUDED.grade_section,
    updated_at = NOW();

  RETURN jsonb_build_object('ok', true, 'formattedFullName', v_formatted, 'certificateCode', v_code);
END;
$$;
