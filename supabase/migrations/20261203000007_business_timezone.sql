-- Bucket days/weeks/months in the business timezone (matches NEXT_PUBLIC_BUSINESS_TZ).
alter function public.dashboard_stats(uuid[], timestamptz, timestamptz) set timezone = 'Asia/Kolkata';
alter function public.report_monthly(uuid[], timestamptz, timestamptz) set timezone = 'Asia/Kolkata';
alter function public.insight_topics(uuid[], timestamptz, timestamptz) set timezone = 'Asia/Kolkata';
