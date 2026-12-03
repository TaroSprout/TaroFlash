SET check_function_bodies = false;

CREATE FUNCTION public.elapsed_stability_ratio(p_last_review date, p_stability real) RETURNS double precision
    LANGUAGE sql STABLE
    AS $$
  SELECT CASE
    WHEN p_stability > 0 AND p_last_review IS NOT NULL THEN
      GREATEST(0, EXTRACT(EPOCH FROM (now() - (p_last_review::timestamp AT TIME ZONE 'UTC'))) / 86400.0)::double precision
        / p_stability
  END;
$$;


ALTER FUNCTION public.elapsed_stability_ratio(p_last_review date, p_stability real) OWNER TO postgres;


GRANT ALL ON FUNCTION public.elapsed_stability_ratio(p_last_review date, p_stability real) TO anon;
GRANT ALL ON FUNCTION public.elapsed_stability_ratio(p_last_review date, p_stability real) TO authenticated;
GRANT ALL ON FUNCTION public.elapsed_stability_ratio(p_last_review date, p_stability real) TO service_role;
