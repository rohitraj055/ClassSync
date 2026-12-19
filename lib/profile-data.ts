import type { createClient } from "@/lib/supabase/server";
import type { StudentProfile } from "@/lib/profile";

type ServerSupabaseClient = Awaited<ReturnType<typeof createClient>>;

const PROFILE_COLUMNS =
  "id, full_name, date_of_birth, roll_number, department, primary_department_id, academic_program_id, academic_semester_id, batch_id, section_id, admission_year, graduation_year, current_semester";

export async function getStudentProfile(
  supabase: ServerSupabaseClient,
  userId: string
): Promise<{ profile: StudentProfile | null; error: Error | null }> {
  const { data, error } = await supabase
    .from("profiles")
    .select(PROFILE_COLUMNS)
    .eq("id", userId)
    .maybeSingle();

  return { profile: data as StudentProfile | null, error };
}
