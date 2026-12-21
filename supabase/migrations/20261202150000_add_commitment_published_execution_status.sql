-- Migration: Add commitment_published execution status between delivered and completed
-- Timestamp: 20261202150000

-- 1. Add commitment_published enum value before completed
ALTER TYPE public.demand_item_execution_status
  ADD VALUE IF NOT EXISTS 'commitment_published' BEFORE 'completed';

-- 2. Update sync_demand_product_commitment_status trigger function to include commitment_published
CREATE OR REPLACE FUNCTION public.sync_demand_product_commitment_status()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.commitment_number IS NOT NULL AND (
    TG_OP = 'INSERT'
    OR OLD.execution_status IS DISTINCT FROM NEW.execution_status
    OR OLD.commitment_number IS DISTINCT FROM NEW.commitment_number
  ) THEN
    IF NEW.execution_status IN (
      'commitment_issued',
      'commitment_sent',
      'commitment_confirmed',
      'shipped',
      'delivered',
      'commitment_published',
      'completed',
      'cancelled',
      'error'
    ) THEN
      UPDATE public.demand_commitments
      SET
        status = NEW.execution_status,
        error_details = CASE WHEN NEW.execution_status = 'error' THEN NEW.execution_error_details ELSE error_details END,
        updated_at = NOW()
      WHERE commitment_number = NEW.commitment_number
        AND status <> NEW.execution_status;
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
