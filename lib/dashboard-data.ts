import type { createClient } from "@/lib/supabase/server";
import type { StudentProfile } from "@/lib/profile";

type ServerSupabaseClient = Awaited<ReturnType<typeof createClient>>;
type ContentRecord = Record<string, unknown>;

export type DashboardPage =
  | "dashboard"
  | "subjects"
  | "timetable"
  | "announcements"
  | "resources"
  | "explore"
  | "profile";

export type DashboardProfile = Pick<
  StudentProfile,
  "full_name" | "roll_number" | "admission_year" | "graduation_year"
>;

export type DashboardItem = {
  id: string;
  title: string;
  summary: string;
  details: string[];
  dateLabel: string;
};

export type DashboardCollection = {
  items: DashboardItem[];
  error: string | null;
};

export type ExploreProgramme = {
  id: string;
  name: string;
  code: string | null;
};

export type ExploreDepartment = {
  id: string;
  name: string;
  code: string | null;
  description: string | null;
  programmes: ExploreProgramme[];
  subjectCount: number;
  resourceCount: number;
};

export type StudentDashboardData = {
  academic: {
    department: string;
    programme: string;
    semester: string;
    academicYear: string;
    batch: string;
    section: string;
    error: string | null;
  };
  subjects: DashboardCollection;
  timetable: DashboardCollection;
  announcements: DashboardCollection;
  resources: DashboardCollection;
  departments: ExploreDepartment[];
  departmentsError: string | null;
};

const PROFILE_SCOPE_KEYS =
  /(department|program|semester|batch|section|course|offering|audience|target|scope)/i;
const TITLE_KEYS = /(title|name|subject|course|label|heading|code)/i;
const SUMMARY_KEYS = /(description|summary|body|content|text|detail)/i;
const DETAIL_KEYS = /(code|type|category|date|time|room|location|semester)/i;
const DATE_KEYS = /(created|published|updated|start|date|time|day)/i;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isRecord(value: unknown): value is ContentRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function recordsFrom(data: unknown): ContentRecord[] {
  return Array.isArray(data) ? data.filter(isRecord) : [];
}

function stringsIn(value: unknown): string[] {
  if (typeof value === "string") {
    return [value];
  }

  if (Array.isArray(value)) {
    return value.flatMap(stringsIn);
  }

  if (isRecord(value)) {
    return Object.values(value).flatMap(stringsIn);
  }

  return [];
}

function rowMatches(row: ContentRecord, ids: Set<string>): boolean {
  return stringsIn(row).some((value) => ids.has(value));
}

function isGlobalOrScopedTo(
  row: ContentRecord,
  ids: Set<string>
): boolean {
  if (rowMatches(row, ids)) {
    return true;
  }

  const hasOtherScope = Object.entries(row).some(
    ([key, value]) =>
      PROFILE_SCOPE_KEYS.test(key) &&
      stringsIn(value).some((entry) => UUID_PATTERN.test(entry))
  );

  return !hasOtherScope;
}

function recordId(row: ContentRecord, fallback: string): string {
  const id = row.id;
  return typeof id === "string" && id ? id : fallback;
}

function firstText(
  row: ContentRecord,
  pattern: RegExp,
  excluded: Set<string> = new Set()
): string {
  for (const [key, value] of Object.entries(row)) {
    if (
      pattern.test(key) &&
      !excluded.has(key) &&
      typeof value === "string" &&
      value.trim() &&
      !UUID_PATTERN.test(value)
    ) {
      return value.trim();
    }
  }

  return "";
}

function dateValue(row: ContentRecord): number {
  for (const [key, value] of Object.entries(row)) {
    if (DATE_KEYS.test(key) && typeof value === "string") {
      const timestamp = Date.parse(value);
      if (Number.isFinite(timestamp)) {
        return timestamp;
      }
    }
  }

  return 0;
}

function formatDate(row: ContentRecord): string {
  const timestamp = dateValue(row);
  return timestamp
    ? new Intl.DateTimeFormat("en", {
        month: "short",
        day: "numeric",
        year: "numeric",
      }).format(timestamp)
    : "";
}

function toDashboardItems(
  rows: ContentRecord[],
  namespace: string
): DashboardItem[] {
  return [...rows]
    .sort((left, right) => dateValue(right) - dateValue(left))
    .map((row, index) => {
      const title = firstText(row, TITLE_KEYS);
      const summary = firstText(row, SUMMARY_KEYS, new Set(["title"]));
      const details = Object.entries(row)
        .filter(
          ([key, value]) =>
            DETAIL_KEYS.test(key) &&
            typeof value !== "object" &&
            value !== null &&
            !UUID_PATTERN.test(String(value))
        )
        .map(([key, value]) => `${key.replace(/_/g, " ")}: ${String(value)}`)
        .slice(0, 2);

      return {
        id: recordId(row, `${namespace}-${index}`),
        title: title || "Academic record",
        summary: summary
          ? summary.length > 220
            ? `${summary.slice(0, 217)}...`
            : summary
          : "More information is not available for this record.",
        details,
        dateLabel: formatDate(row),
      };
    });
}

function isScheduledToday(row: ContentRecord, today: string, weekday: string): boolean {
  for (const [key, value] of Object.entries(row)) {
    if (typeof value !== "string" || !/(date|day|weekday|scheduled)/i.test(key)) {
      continue;
    }

    if (/^\d{4}-\d{2}-\d{2}/.test(value) && value.slice(0, 10) === today) {
      return true;
    }

    if (
      /(day|weekday)/i.test(key) &&
      [weekday, weekday.slice(0, 3)].includes(value.trim().toLowerCase())
    ) {
      return true;
    }
  }

  return false;
}

function errorMessage(error: unknown, label: string): string | null {
  return error ? `${label} could not be loaded. Please try again later.` : null;
}

function queryError(...errors: unknown[]): string | null {
  return errors.some(Boolean)
    ? "Some academic data could not be loaded. Refresh to try again."
    : null;
}

function localDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export async function getStudentDashboardData(
  supabase: ServerSupabaseClient,
  profile: StudentProfile
): Promise<StudentDashboardData> {
  const [
    departmentsResult,
    programmesResult,
    semestersResult,
    batchResult,
    sectionResult,
    coursesResult,
    offeringsResult,
    timetableResult,
    announcementsResult,
    resourcesResult,
  ] = await Promise.all([
    supabase
      .from("departments")
      .select("id, name, code, description, is_active")
      .eq("is_active", true)
      .order("name"),
    supabase
      .from("academic_programs")
      .select("id, department_id, name, code, degree_type, duration_years, is_active")
      .eq("is_active", true)
      .order("name"),
    supabase
      .from("academic_semesters")
      .select("id, program_id, name, semester_number, academic_year_label, starts_on, ends_on, is_active")
      .eq("is_active", true)
      .order("semester_number"),
    supabase
      .from("batches")
      .select("id, program_id, admission_year, graduation_year, batch_label, is_active")
      .eq("id", profile.batch_id)
      .maybeSingle(),
    profile.section_id
      ? supabase
          .from("sections")
          .select("id, batch_id, section_code, name, is_active")
          .eq("id", profile.section_id)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    supabase.from("courses").select("*").limit(100),
    supabase.from("course_offerings").select("*").limit(100),
    supabase.from("timetable_entries").select("*").limit(100),
    supabase.from("announcements").select("*").limit(100),
    supabase.from("academic_resources").select("*").limit(100),
  ]);

  const departments = departmentsResult.data ?? [];
  const programmes = programmesResult.data ?? [];
  const semesters = semestersResult.data ?? [];
  const department = departments.find(
    (item) => item.id === profile.primary_department_id
  );
  const programme = programmes.find(
    (item) => item.id === profile.academic_program_id
  );
  const semester = semesters.find(
    (item) => item.id === profile.academic_semester_id
  );

  const ownAcademicIds = new Set(
    [
      profile.academic_program_id,
      profile.academic_semester_id,
      profile.batch_id,
      profile.section_id,
    ].filter((value): value is string => Boolean(value))
  );
  const courseRows = recordsFrom(coursesResult.data);
  const offeringRows = recordsFrom(offeringsResult.data);
  const matchedOfferings = offeringRows.filter((row) =>
    rowMatches(row, ownAcademicIds)
  );
  const courseIds = new Set(
    courseRows
      .map((row) => row.id)
      .filter((value): value is string => typeof value === "string")
  );
  const offeredCourseIds = new Set(
    matchedOfferings
      .flatMap(stringsIn)
      .filter((value) => courseIds.has(value))
  );
  const matchedCourses = courseRows.filter(
    (row) =>
      rowMatches(row, ownAcademicIds) ||
      (typeof row.id === "string" && offeredCourseIds.has(row.id))
  );
  const subjectRows = matchedCourses.length
    ? matchedCourses
    : matchedOfferings;
  const ownContentIds = new Set([
    ...[
      profile.primary_department_id,
      profile.academic_program_id,
      profile.academic_semester_id,
      profile.batch_id,
      profile.section_id,
    ].filter((value): value is string => Boolean(value)),
    ...matchedOfferings.map((row) => recordId(row, "")),
    ...matchedCourses.map((row) => recordId(row, "")),
  ]);
  ownContentIds.delete("");

  const timelineIds = new Set([
    ...ownAcademicIds,
    ...matchedOfferings.map((row) => recordId(row, "")),
    ...matchedCourses.map((row) => recordId(row, "")),
  ]);
  timelineIds.delete("");
  const today = new Date();
  const todayKey = localDateKey(today);
  const weekday = new Intl.DateTimeFormat("en", { weekday: "long" })
    .format(today)
    .toLowerCase();
  const todayRows = recordsFrom(timetableResult.data).filter(
    (row) =>
      rowMatches(row, timelineIds) &&
      isScheduledToday(row, todayKey, weekday)
  );
  const announcementRows = recordsFrom(announcementsResult.data).filter(
    (row) => isGlobalOrScopedTo(row, ownContentIds)
  );
  const resourceRows = recordsFrom(resourcesResult.data).filter((row) =>
    isGlobalOrScopedTo(row, ownContentIds)
  );

  const exploreDepartments = departments.map((item) => {
    const departmentProgrammes = programmes.filter(
      (program) => program.department_id === item.id
    );
    const departmentScopeIds = new Set([
      item.id,
      ...departmentProgrammes.map((program) => program.id),
    ]);

    return {
      id: item.id,
      name: item.name,
      code: item.code,
      description: item.description,
      programmes: departmentProgrammes.map((program) => ({
        id: program.id,
        name: program.name,
        code: program.code,
      })),
      subjectCount: courseRows.filter((row) =>
        rowMatches(row, departmentScopeIds)
      ).length,
      resourceCount: recordsFrom(resourcesResult.data).filter((row) =>
        rowMatches(row, departmentScopeIds)
      ).length,
    };
  });

  const batch = batchResult.data;
  const section = sectionResult.data;

  return {
    academic: {
      department: department?.name || profile.department || "Department unavailable",
      programme: programme?.name || "Programme unavailable",
      semester:
        semester?.name ||
        (profile.current_semester
          ? `Semester ${profile.current_semester}`
          : "Semester unavailable"),
      academicYear: semester?.academic_year_label || "",
      batch:
        batch?.batch_label ||
        `${profile.admission_year}–${profile.graduation_year}`,
      section: section
        ? section.name || section.section_code || "Section assigned"
        : profile.section_id
          ? "Section details unavailable"
          : "No section assigned",
      error: queryError(
        departmentsResult.error,
        programmesResult.error,
        semestersResult.error,
        batchResult.error,
        sectionResult.error
      ),
    },
    subjects: {
      items: toDashboardItems(subjectRows, "subject"),
      error: errorMessage(
        coursesResult.error || offeringsResult.error,
        "Subjects"
      ),
    },
    timetable: {
      items: toDashboardItems(todayRows, "timetable"),
      error: errorMessage(timetableResult.error, "Today's timetable"),
    },
    announcements: {
      items: toDashboardItems(announcementRows, "announcement"),
      error: errorMessage(announcementsResult.error, "Announcements"),
    },
    resources: {
      items: toDashboardItems(resourceRows, "resource"),
      error: errorMessage(resourcesResult.error, "Study resources"),
    },
    departments: exploreDepartments,
    departmentsError: errorMessage(
      departmentsResult.error || programmesResult.error,
      "Department explorer"
    ),
  };
}
