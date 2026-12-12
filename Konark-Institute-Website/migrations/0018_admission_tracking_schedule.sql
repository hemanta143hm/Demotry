ALTER TABLE d1_admission_application ADD COLUMN reporting_date TEXT DEFAULT '';
ALTER TABLE d1_admission_application ADD COLUMN reporting_time TEXT DEFAULT '';
ALTER TABLE d1_admission_application ADD COLUMN reporting_venue TEXT DEFAULT '';
ALTER TABLE d1_admission_application ADD COLUMN required_documents TEXT DEFAULT '[]';
ALTER TABLE d1_admission_application ADD COLUMN admission_instructions TEXT DEFAULT '';
ALTER TABLE d1_admission_application ADD COLUMN decision_message TEXT DEFAULT '';
