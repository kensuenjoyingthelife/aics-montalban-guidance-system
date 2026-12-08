-- Student Research Questionnaire Responses (Built-in Google Form Alternative)
-- Run in Supabase SQL Editor when ready to deploy to production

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

CREATE INDEX IF NOT EXISTS idx_survey_responses_created_at
  ON public.survey_responses (created_at DESC);

ALTER TABLE public.survey_responses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow read survey_responses for monitor" ON public.survey_responses;
CREATE POLICY "Allow read survey_responses for monitor"
  ON public.survey_responses
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE OR REPLACE FUNCTION public.submit_survey_response(
  p_consent BOOLEAN,
  p_respondent_name TEXT,
  p_respondent_email TEXT,
  p_answers JSONB,
  p_overall_mean NUMERIC DEFAULT 0,
  p_student_number TEXT DEFAULT '',
  p_reasons JSONB DEFAULT '{}'::jsonb
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_id BIGINT;
BEGIN
  IF TRIM(COALESCE(p_respondent_name, '')) = '' OR TRIM(COALESCE(p_respondent_email, '')) = '' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'missing_profile');
  END IF;

  INSERT INTO public.survey_responses (
    consent,
    respondent_name,
    respondent_email,
    student_number,
    answers,
    reasons,
    overall_mean
  )
  VALUES (
    COALESCE(p_consent, true),
    TRIM(p_respondent_name),
    LOWER(TRIM(p_respondent_email)),
    TRIM(COALESCE(p_student_number, '')),
    COALESCE(p_answers, '{}'::jsonb),
    COALESCE(p_reasons, '{}'::jsonb),
    COALESCE(p_overall_mean, 0)
  )
  RETURNING id INTO v_id;

  RETURN jsonb_build_object('ok', true, 'id', v_id);
END;
$$;

GRANT EXECUTE ON FUNCTION public.submit_survey_response(BOOLEAN, TEXT, TEXT, JSONB, NUMERIC, TEXT, JSONB) TO anon, authenticated;
