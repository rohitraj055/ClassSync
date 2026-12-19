"use server";

import { redirect } from "next/navigation";
import type {
  AcademicOption,
  AcademicOptionKind,
  AcademicOptionsResult,
} from "@/lib/academic-options";
import { createClient } from "@/lib/supabase/server";

export type ProfileSetupState = {
  error?: string;
};

type ServerSupabaseClient = Awaited<ReturnType<typeof createClient>>;

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function formValue(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function parseSmallInt(value: string): number | null {
  if (!/^\d+$/.test(value)) {
    return null;
  }

  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed <= 32767 ? parsed : null;
}

function parseDateOfBirth(value: string): string | null | undefined {
  if (!value) {
    return null;
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return undefined;
  }

  const [year, month, day] = value.split("-").map(Number);
  const parsedDate = new Date(0);
  parsedDate.setUTCHours(0, 0, 0, 0);
  parsedDate.setUTCFullYear(year, month - 1, day);

  if (
    year < 1 ||
    parsedDate.getUTCFullYear() !== year ||
    parsedDate.getUTCMonth() !== month - 1 ||
    parsedDate.getUTCDate() !== day ||
    value > new Date().toISOString().slice(0, 10)
  ) {
    return undefined;
  }

  return value;
}

async function authenticatedClient(): Promise<{
  supabase: ServerSupabaseClient;
  userId: string | null;
}> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();

  if (error || typeof data?.claims?.sub !== "string") {
    return { supabase, userId: null };
  }

  return { supabase, userId: data.claims.sub };
}

export async function getAcademicOptionsAction(
  kind: AcademicOptionKind,
  parentId: string,
  admissionYear?: number
): Promise<AcademicOptionsResult> {
  if (!UUID_PATTERN.test(parentId)) {
    return { options: [], error: "Select a valid academic option first." };
  }

  if (
    kind === "batches" &&
    (!Number.isInteger(admissionYear) ||
      admissionYear === undefined ||
      admissionYear < 1900 ||
      admissionYear > 32767)
  ) {
    return { options: [], error: "Enter a valid admission year to load batches." };
  }

  const { supabase, userId } = await authenticatedClient();

  if (!userId) {
    return { options: [], error: "Your session has expired. Please sign in again." };
  }

  if (kind === "programs") {
    const { data, error } = await supabase
      .from("academic_programs")
      .select("id, name, code, degree_type, duration_years")
      .eq("department_id", parentId)
      .eq("is_active", true)
      .order("name");

    if (error) {
      return { options: [], error: "Programmes could not be loaded. Try again." };
    }

    const options: AcademicOption[] = (data ?? []).map((program) => ({
      id: program.id,
      label: program.name,
      description: [
        program.code,
        program.degree_type,
        program.duration_years ? `${program.duration_years} years` : null,
      ]
        .filter(Boolean)
        .join(" · "),
    }));

    return { options };
  }

  if (kind === "semesters") {
    const { data, error } = await supabase
      .from("academic_semesters")
      .select("id, name, semester_number, academic_year_label")
      .eq("program_id", parentId)
      .eq("is_active", true)
      .order("semester_number");

    if (error) {
      return { options: [], error: "Semesters could not be loaded. Try again." };
    }

    const options: AcademicOption[] = (data ?? []).map((semester) => ({
      id: semester.id,
      label: semester.name,
      description: [
        `Semester ${semester.semester_number}`,
        semester.academic_year_label,
      ]
        .filter(Boolean)
        .join(" · "),
      semesterNumber: semester.semester_number,
    }));

    return { options };
  }

  if (kind === "batches") {
    const { data, error } = await supabase
      .from("batches")
      .select("id, batch_label, admission_year, graduation_year")
      .eq("program_id", parentId)
      .eq("admission_year", admissionYear!)
      .eq("is_active", true)
      .order("batch_label");

    if (error) {
      return { options: [], error: "Batches could not be loaded. Try again." };
    }

    const options: AcademicOption[] = (data ?? []).map((batch) => ({
      id: batch.id,
      label: batch.batch_label,
      description: `${batch.admission_year}–${batch.graduation_year}`,
      graduationYear: batch.graduation_year,
    }));

    return { options };
  }

  const { data, error } = await supabase
    .from("sections")
    .select("id, section_code, name")
    .eq("batch_id", parentId)
    .eq("is_active", true)
    .order("section_code");

  if (error) {
    return { options: [], error: "Sections could not be loaded. Try again." };
  }

  const options: AcademicOption[] = (data ?? []).map((section) => ({
    id: section.id,
    label: section.name,
    description: section.section_code,
  }));

  return { options };
}

export async function updateProfileAction(
  _previousState: ProfileSetupState,
  formData: FormData
): Promise<ProfileSetupState> {
  const { supabase, userId } = await authenticatedClient();

  if (!userId) {
    return { error: "Your session has expired. Please sign in again." };
  }

  const fullName = formValue(formData, "fullName");
  const rollNumber = formValue(formData, "rollNumber");
  const departmentId = formValue(formData, "departmentId");
  const programId = formValue(formData, "programId");
  const semesterId = formValue(formData, "semesterId");
  const batchId = formValue(formData, "batchId");
  const sectionId = formValue(formData, "sectionId");
  const admissionYear = parseSmallInt(formValue(formData, "admissionYear"));
  const dateOfBirth = parseDateOfBirth(formValue(formData, "dateOfBirth"));

  if (!fullName || fullName.length > 100) {
    return { error: "Enter a full name of 100 characters or fewer." };
  }

  if (!rollNumber || rollNumber.length > 50) {
    return { error: "Enter a roll number of 50 characters or fewer." };
  }

  if (
    !UUID_PATTERN.test(departmentId) ||
    !UUID_PATTERN.test(programId) ||
    !UUID_PATTERN.test(semesterId) ||
    !UUID_PATTERN.test(batchId) ||
    (sectionId && !UUID_PATTERN.test(sectionId))
  ) {
    return { error: "Choose a department, programme, semester and batch." };
  }

  if (admissionYear === null || admissionYear < 1900) {
    return { error: "Enter a valid admission year." };
  }

  if (dateOfBirth === undefined) {
    return { error: "Enter a valid date of birth that is not in the future." };
  }

  const { data: department, error: departmentError } = await supabase
    .from("departments")
    .select("id, name")
    .eq("id", departmentId)
    .eq("is_active", true)
    .maybeSingle();

  if (departmentError || !department) {
    return { error: "The selected department is unavailable. Choose it again." };
  }

  const { data: program, error: programError } = await supabase
    .from("academic_programs")
    .select("id")
    .eq("id", programId)
    .eq("department_id", departmentId)
    .eq("is_active", true)
    .maybeSingle();

  if (programError || !program) {
    return { error: "The selected programme does not belong to that department." };
  }

  const { data: semester, error: semesterError } = await supabase
    .from("academic_semesters")
    .select("id, semester_number")
    .eq("id", semesterId)
    .eq("program_id", programId)
    .eq("is_active", true)
    .maybeSingle();

  if (
    semesterError ||
    !semester ||
    !Number.isInteger(semester.semester_number) ||
    semester.semester_number < 1
  ) {
    return { error: "The selected semester is unavailable for that programme." };
  }

  const { data: batch, error: batchError } = await supabase
    .from("batches")
    .select("id, admission_year, graduation_year")
    .eq("id", batchId)
    .eq("program_id", programId)
    .eq("admission_year", admissionYear)
    .eq("is_active", true)
    .maybeSingle();

  if (
    batchError ||
    !batch ||
    !Number.isInteger(batch.graduation_year) ||
    batch.graduation_year <= admissionYear
  ) {
    return { error: "The selected batch does not match your programme and admission year." };
  }

  if (sectionId) {
    const { data: section, error: sectionError } = await supabase
      .from("sections")
      .select("id")
      .eq("id", sectionId)
      .eq("batch_id", batchId)
      .eq("is_active", true)
      .maybeSingle();

    if (sectionError || !section) {
      return { error: "The selected section is not available for that batch." };
    }
  }

  const { data: updatedProfile, error: updateError } = await supabase
    .from("profiles")
    .update({
      full_name: fullName,
      roll_number: rollNumber,
      department: department.name,
      primary_department_id: departmentId,
      academic_program_id: programId,
      academic_semester_id: semesterId,
      batch_id: batchId,
      section_id: sectionId || null,
      admission_year: admissionYear,
      graduation_year: batch.graduation_year,
      current_semester: semester.semester_number,
      date_of_birth: dateOfBirth,
    })
    .eq("id", userId)
    .select("id")
    .maybeSingle();

  if (updateError) {
    return { error: "We couldn't save your profile. Please try again." };
  }

  if (!updatedProfile) {
    return { error: "Your profile record could not be found. Please contact support." };
  }

  redirect("/");
}
