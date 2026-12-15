-- Store every instant as timestamptz, and keep the database clock in UTC.
-- Existing timestamp-without-time-zone values are UTC clock readings.
-- Running this again is a no-op once the columns are timestamptz.
DO $$
BEGIN
  EXECUTE format('ALTER DATABASE %I SET timezone TO ''UTC''', current_database());
END $$;
DO $$
DECLARE
  column_row record;
BEGIN
  FOR column_row IN
    SELECT table_name, column_name
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND data_type = 'timestamp without time zone'
  LOOP
    EXECUTE format(
      'ALTER TABLE %I ALTER COLUMN %I TYPE timestamptz(3) USING %I AT TIME ZONE ''UTC''',
      column_row.table_name,
      column_row.column_name,
      column_row.column_name
    );
  END LOOP;
END $$;
