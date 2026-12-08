-- Student Research Questionnaire — SAFE version (no public read; monitor password gates the read).
-- Replaces the public-read policy in survey-responses.sql. Run in Supabase SQL Editor / Management API.
CREATE TABLE IF NOT EXISTS public.survey_responses (
  id BIGSERIAL PRIMARY KEY,
  consent BOOLEAN NOT NULL DEFAULT true,
  respondent_name TEXT NOT NULL,
  respondent_email TEXT NOT NULL,
  student_number TEXT NOT NULL DEFAULT '',
  answers JSONB NOT NULL DEFAULT '{}'::jsonb,
  reasons JSONB NOT NULL DEFAULT '{}'::jsonb,
  overall_mean NUMERIC(4,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_survey_responses_created_at ON public.survey_responses (created_at DESC);
ALTER TABLE public.survey_responses ENABLE ROW LEVEL SECURITY;

-- No anon/authenticated read: the table holds minors' names, emails and answers (RA 10173).
DROP POLICY IF EXISTS "Allow read survey_responses for monitor" ON public.survey_responses;

-- Submit (student sign-out): write only, through this function. No read is granted.
CREATE OR REPLACE FUNCTION public.submit_survey_response(
  p_consent BOOLEAN, p_respondent_name TEXT, p_respondent_email TEXT, p_answers JSONB,
  p_overall_mean NUMERIC DEFAULT 0, p_student_number TEXT DEFAULT '', p_reasons JSONB DEFAULT '{}'::jsonb
) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v_id BIGINT;
BEGIN
  IF TRIM(COALESCE(p_respondent_name, '')) = '' OR TRIM(COALESCE(p_respondent_email, '')) = '' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'missing_profile');
  END IF;
  INSERT INTO public.survey_responses (consent, respondent_name, respondent_email, student_number, answers, reasons, overall_mean)
  VALUES (COALESCE(p_consent, true), TRIM(p_respondent_name), LOWER(TRIM(p_respondent_email)),
          TRIM(COALESCE(p_student_number, '')), COALESCE(p_answers, '{}'::jsonb), COALESCE(p_reasons, '{}'::jsonb), COALESCE(p_overall_mean, 0))
  RETURNING id INTO v_id;
  RETURN jsonb_build_object('ok', true, 'id', v_id);
END; $$;
GRANT EXECUTE ON FUNCTION public.submit_survey_response(BOOLEAN, TEXT, TEXT, JSONB, NUMERIC, TEXT, JSONB) TO anon, authenticated;

-- Read (monitor only): the database checks the monitor password, like monitor_accounts.
CREATE OR REPLACE FUNCTION public.monitor_survey_responses(p_pass TEXT)
RETURNS SETOF public.survey_responses LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path TO 'public', 'extensions' AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.monitor_secret s WHERE s.pass_hash = crypt(COALESCE(p_pass, ''), s.pass_hash)) THEN
    PERFORM pg_sleep(1);
    RAISE EXCEPTION 'wrong monitor password' USING errcode = '28P01';
  END IF;
  RETURN QUERY SELECT * FROM public.survey_responses ORDER BY created_at DESC LIMIT 2000;
END; $$;
REVOKE ALL ON FUNCTION public.monitor_survey_responses(TEXT) FROM public;
GRANT EXECUTE ON FUNCTION public.monitor_survey_responses(TEXT) TO anon, authenticated;
