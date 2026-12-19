// Application view models for onboarding; these are not generated Supabase database types.
export type DepartmentOption = {
  id: string;
  name: string;
  code: string | null;
};

export type AcademicOption = {
  id: string;
  label: string;
  description?: string;
  semesterNumber?: number;
  graduationYear?: number;
};

export type AcademicOptionKind =
  | "programs"
  | "semesters"
  | "batches"
  | "sections";

export type AcademicOptionsResult = {
  options: AcademicOption[];
  error?: string;
};
