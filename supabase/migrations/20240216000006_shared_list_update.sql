-- Allow authenticated users to update shared_list (for reordering)
-- Drop existing policy if it exists
DROP POLICY IF EXISTS "shared_list_update" ON shared_list;
-- Create policy with both USING and WITH CHECK clauses
CREATE POLICY "shared_list_update" ON shared_list 
  FOR UPDATE 
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);
