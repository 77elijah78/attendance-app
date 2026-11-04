/** Additive upgrade: missing identifiers on legacy employees remain NULL until supplied. */
export const MIGRATION_V2=`
  ALTER TABLE employees ADD COLUMN fatherName TEXT NOT NULL DEFAULT '';
  ALTER TABLE employees ADD COLUMN nationalId TEXT CHECK (nationalId IS NULL OR length(trim(nationalId)) > 0);
  ALTER TABLE employees ADD COLUMN companyCode TEXT NOT NULL DEFAULT '';
  ALTER TABLE employees ADD COLUMN bankAccount TEXT NOT NULL DEFAULT '';
  CREATE UNIQUE INDEX employees_national_id_unique ON employees(nationalId) WHERE nationalId IS NOT NULL;
  CREATE INDEX employees_company_code_idx ON employees(companyCode);
  PRAGMA user_version = 2;
`;
