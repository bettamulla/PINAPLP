-- Add the persisted source/article tier columns safely on fresh and existing databases.
ALTER TABLE "articles" ADD COLUMN IF NOT EXISTS "tier" varchar(20);
--> statement-breakpoint
ALTER TABLE "news_sources" ADD COLUMN IF NOT EXISTS "tier" varchar(20);
--> statement-breakpoint

-- Translate the original numeric tiers and give older unclassified rows a safe default.
UPDATE "articles"
SET "tier" = CASE lower(trim("tier"))
  WHEN '2' THEN 'deep_cut'
  WHEN 'deep cuts' THEN 'deep_cut'
  WHEN '3' THEN 'manual'
  WHEN 'manual' THEN 'manual'
  WHEN 'mainstream' THEN 'mainstream'
  WHEN '1' THEN 'mainstream'
  ELSE 'mainstream'
END
WHERE "tier" IS NULL
   OR lower(trim("tier")) NOT IN ('mainstream', 'deep_cut', 'deep cuts', 'manual', '1', '2', '3');
--> statement-breakpoint

-- Preserve the most common existing article tier for each source.
WITH tier_counts AS (
  SELECT "source_id", "tier", count(*) AS "story_count"
  FROM "articles"
  WHERE "tier" IN ('mainstream', 'deep_cut', 'manual')
  GROUP BY "source_id", "tier"
), ranked_tiers AS (
  SELECT
    "source_id",
    "tier",
    row_number() OVER (
      PARTITION BY "source_id"
      ORDER BY "story_count" DESC, "tier" ASC
    ) AS "rank"
  FROM tier_counts
)
UPDATE "news_sources" AS source
SET "tier" = ranked_tiers."tier"
FROM ranked_tiers
WHERE source."id" = ranked_tiers."source_id"
  AND ranked_tiers."rank" = 1
  AND (source."tier" IS NULL OR source."tier" NOT IN ('mainstream', 'deep_cut', 'manual'));
--> statement-breakpoint

UPDATE "news_sources"
SET "tier" = CASE lower(trim("tier"))
  WHEN '2' THEN 'deep_cut'
  WHEN 'deep cuts' THEN 'deep_cut'
  WHEN '3' THEN 'manual'
  WHEN 'manual' THEN 'manual'
  WHEN 'mainstream' THEN 'mainstream'
  WHEN '1' THEN 'mainstream'
  ELSE 'mainstream'
END
WHERE "tier" IS NULL
   OR lower(trim("tier")) NOT IN ('mainstream', 'deep_cut', 'deep cuts', 'manual', '1', '2', '3');
--> statement-breakpoint

ALTER TABLE "articles" ALTER COLUMN "tier" SET DEFAULT 'mainstream';
--> statement-breakpoint
ALTER TABLE "articles" ALTER COLUMN "tier" SET NOT NULL;
--> statement-breakpoint
ALTER TABLE "news_sources" ALTER COLUMN "tier" SET DEFAULT 'mainstream';
--> statement-breakpoint
ALTER TABLE "news_sources" ALTER COLUMN "tier" SET NOT NULL;
