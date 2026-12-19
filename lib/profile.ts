// Application profile projection; this is not a generated Supabase Database type.
export type StudentProfile = {
  id: string;
  full_name: string | null;
  date_of_birth: string | null;
  roll_number: string | null;
  department: string | null;
  primary_department_id: string | null;
  academic_program_id: string | null;
  academic_semester_id: string | null;
  batch_id: string | null;
  section_id: string | null;
  admission_year: number | null;
  graduation_year: number | null;
  current_semester: number | null;
};

export function isAcademicProfileComplete(profile: StudentProfile | null): boolean {
  if (!profile) {
    return false;
  }

  const admissionYear = profile.admission_year;
  const graduationYear = profile.graduation_year;
  const currentSemester = profile.current_semester;

  return Boolean(
    profile.full_name?.trim() &&
      profile.roll_number?.trim() &&
      profile.primary_department_id &&
      profile.academic_program_id &&
      profile.academic_semester_id &&
      profile.batch_id &&
      admissionYear !== null &&
      graduationYear !== null &&
      currentSemester !== null &&
      Number.isInteger(admissionYear) &&
      Number.isInteger(graduationYear) &&
      Number.isInteger(currentSemester) &&
      admissionYear >= 1900 &&
      graduationYear > admissionYear &&
      currentSemester > 0
  );
}
