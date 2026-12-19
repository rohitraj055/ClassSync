"use client";

import { useActionState, useEffect, useState } from "react";
import {
  getAcademicOptionsAction,
  updateProfileAction,
  type ProfileSetupState,
} from "@/app/profile/setup/actions";
import type {
  AcademicOption,
  AcademicOptionKind,
  DepartmentOption,
} from "@/lib/academic-options";
import type { StudentProfile } from "@/lib/profile";

const initialState: ProfileSetupState = {};

function useAcademicOptions(
  kind: AcademicOptionKind,
  parentId: string,
  admissionYear?: number
) {
  const requestKey = `${kind}:${parentId}:${admissionYear ?? ""}`;
  const requestEnabled =
    Boolean(parentId) && !(kind === "batches" && admissionYear === undefined);
  const [result, setResult] = useState<{
    key: string;
    options: AcademicOption[];
    error: string;
    loaded: boolean;
  }>({ key: "", options: [], error: "", loaded: false });

  useEffect(() => {
    let active = true;

    if (!requestEnabled) {
      return;
    }

    void getAcademicOptionsAction(kind, parentId, admissionYear)
      .then((actionResult) => {
        if (!active) {
          return;
        }

        setResult({
          key: requestKey,
          options: actionResult.options,
          error: actionResult.error ?? "",
          loaded: true,
        });
      })
      .catch((cause: unknown) => {
        if (!active) {
          return;
        }

        console.error("Unable to load academic onboarding options.", cause);
        setResult({
          key: requestKey,
          options: [],
          error: "Options could not be loaded. Refresh the page to try again.",
          loaded: true,
        });
      });

    return () => {
      active = false;
    };
  }, [admissionYear, kind, parentId, requestEnabled, requestKey]);

  const hasCurrentResult = result.key === requestKey && result.loaded;

  return {
    options: hasCurrentResult ? result.options : [],
    loading: requestEnabled && !hasCurrentResult,
    error: hasCurrentResult ? result.error : "",
  };
}

function hintText(
  loading: boolean,
  error: string,
  emptyText: string
): string {
  if (loading) {
    return "Loading options…";
  }

  return error || emptyText;
}

export default function ProfileForm({
  profile,
  departments,
  departmentLoadError,
  suggestedName,
  maxDate,
}: {
  profile: StudentProfile;
  departments: DepartmentOption[];
  departmentLoadError: string;
  suggestedName: string;
  maxDate: string;
}) {
  const [state, formAction, pending] = useActionState(updateProfileAction, initialState);
  const [fullName, setFullName] = useState(
    profile.full_name?.trim() || suggestedName
  );
  const [rollNumber, setRollNumber] = useState(profile.roll_number ?? "");
  const [departmentId, setDepartmentId] = useState(
    profile.primary_department_id ?? ""
  );
  const [programId, setProgramId] = useState(profile.academic_program_id ?? "");
  const [semesterId, setSemesterId] = useState(
    profile.academic_semester_id ?? ""
  );
  const [admissionYear, setAdmissionYear] = useState(
    profile.admission_year?.toString() ?? ""
  );
  const [batchId, setBatchId] = useState(profile.batch_id ?? "");
  const [sectionId, setSectionId] = useState(profile.section_id ?? "");

  const admissionYearNumber = /^\d+$/.test(admissionYear)
    ? Number(admissionYear)
    : undefined;
  const programs = useAcademicOptions("programs", departmentId);
  const semesters = useAcademicOptions("semesters", programId);
  const batches = useAcademicOptions(
    "batches",
    programId,
    admissionYearNumber
  );
  const sections = useAcademicOptions("sections", batchId);

  const selectedSemester = semesters.options.find(
    (option) => option.id === semesterId
  );
  const selectedBatch = batches.options.find((option) => option.id === batchId);
  const graduationYear = selectedBatch?.graduationYear?.toString() ?? "";
  const personalComplete = Boolean(fullName.trim() && rollNumber.trim());
  const academicComplete = Boolean(departmentId && programId && semesterId);
  const cohortComplete = Boolean(
    admissionYearNumber &&
      admissionYearNumber >= 1900 &&
      batchId &&
      graduationYear
  );
  const activeStep = !personalComplete
    ? 1
    : !academicComplete
      ? 2
      : !cohortComplete
        ? 3
        : 4;
  const catalogLoading =
    programs.loading ||
    semesters.loading ||
    batches.loading ||
    sections.loading;
  const formReady = Boolean(
    personalComplete &&
      departmentId &&
      departments.some((department) => department.id === departmentId) &&
      programId &&
      programs.options.some((program) => program.id === programId) &&
      semesterId &&
      selectedSemester?.semesterNumber &&
      admissionYearNumber &&
      admissionYearNumber >= 1900 &&
      batchId &&
      selectedBatch?.graduationYear &&
      (!sectionId ||
        sections.options.some((section) => section.id === sectionId))
  );

  function handleDepartmentChange(value: string) {
    setDepartmentId(value);
    setProgramId("");
    setSemesterId("");
    setBatchId("");
    setSectionId("");
  }

  function handleProgramChange(value: string) {
    setProgramId(value);
    setSemesterId("");
    setBatchId("");
    setSectionId("");
  }

  function handleAdmissionYearChange(value: string) {
    setAdmissionYear(value);
    setBatchId("");
    setSectionId("");
  }

  function handleBatchChange(value: string) {
    setBatchId(value);
    setSectionId("");
  }

  return (
    <form className="auth-form profile-setup-form" action={formAction}>
      <ol className="onboarding-progress" aria-label="Profile setup progress">
        {["Personal details", "Academic programme", "Your cohort"].map(
          (step, index) => {
            const stepNumber = index + 1;
            const isCurrent = stepNumber === activeStep;
            const isComplete = stepNumber < activeStep;

            return (
              <li
                className={`onboarding-step${isCurrent ? " current" : ""}${isComplete ? " complete" : ""}`}
                key={step}
                aria-current={isCurrent ? "step" : undefined}
              >
                <span className="onboarding-step-number">
                  {isComplete ? "✓" : stepNumber}
                </span>
                <span>{step}</span>
              </li>
            );
          }
        )}
      </ol>

      <div className="profile-fields">
        <div className="profile-field">
          <label htmlFor="profileFullName">Full name</label>
          <input
            id="profileFullName"
            name="fullName"
            type="text"
            autoComplete="name"
            maxLength={100}
            value={fullName}
            onChange={(event) => setFullName(event.currentTarget.value)}
            required
          />
        </div>

        <div className="profile-field">
          <label htmlFor="rollNumber">Roll number</label>
          <input
            id="rollNumber"
            name="rollNumber"
            type="text"
            autoComplete="off"
            maxLength={50}
            value={rollNumber}
            onChange={(event) => setRollNumber(event.currentTarget.value)}
            required
          />
        </div>

        <div className="profile-field">
          <label htmlFor="departmentId">Department</label>
          <select
            id="departmentId"
            name="departmentId"
            value={departmentId}
            onChange={(event) => handleDepartmentChange(event.currentTarget.value)}
            disabled={Boolean(departmentLoadError) || departments.length === 0}
            required
          >
            <option value="">Select a department</option>
            {departments.map((department) => (
              <option key={department.id} value={department.id}>
                {department.name}{department.code ? ` (${department.code})` : ""}
              </option>
            ))}
          </select>
          {(departmentLoadError || departments.length === 0) && (
            <span className="field-hint error" role="status">
              {departmentLoadError || "No active departments are available."}
            </span>
          )}
        </div>

        <div className="profile-field">
          <label htmlFor="programId">Academic programme</label>
          <select
            id="programId"
            name="programId"
            value={programId}
            onChange={(event) => handleProgramChange(event.currentTarget.value)}
            disabled={!departmentId || programs.loading || Boolean(programs.error)}
            required
          >
            <option value="">Select a programme</option>
            {programs.options.map((program) => (
              <option key={program.id} value={program.id}>
                {program.label}{program.description ? ` · ${program.description}` : ""}
              </option>
            ))}
          </select>
          <span className={`field-hint${programs.error ? " error" : ""}`} role={programs.error ? "alert" : "status"}>
            {hintText(
              programs.loading,
              programs.error,
              departmentId
                ? programs.options.length
                  ? "Programmes are filtered by your department."
                  : "No active programmes are available for this department."
                : "Choose a department first."
            )}
          </span>
        </div>

        <div className="profile-field">
          <label htmlFor="admissionYear">Admission year</label>
          <input
            id="admissionYear"
            name="admissionYear"
            type="number"
            inputMode="numeric"
            min={1900}
            max={32767}
            step={1}
            value={admissionYear}
            onChange={(event) => handleAdmissionYearChange(event.currentTarget.value)}
            required
          />
          <span className={`field-hint${batches.error ? " error" : ""}`} role={batches.error ? "alert" : "status"}>
            {batches.error || "Your admission year determines the available batch."}
          </span>
        </div>

        <div className="profile-field">
          <label htmlFor="semesterId">Current semester</label>
          <select
            id="semesterId"
            name="semesterId"
            value={semesterId}
            onChange={(event) => setSemesterId(event.currentTarget.value)}
            disabled={!programId || semesters.loading || Boolean(semesters.error)}
            required
          >
            <option value="">Select a semester</option>
            {semesters.options.map((semester) => (
              <option key={semester.id} value={semester.id}>
                {semester.description || semester.label}
              </option>
            ))}
          </select>
          <span className={`field-hint${semesters.error ? " error" : ""}`} role={semesters.error ? "alert" : "status"}>
            {hintText(
              semesters.loading,
              semesters.error,
              programId
                ? semesters.options.length
                  ? "Semester options are filtered by your programme."
                  : "No active semesters are available for this programme."
                : "Choose a programme first."
            )}
          </span>
        </div>

        <div className="profile-field">
          <label htmlFor="graduationYear">Graduation year</label>
          <input
            id="graduationYear"
            type="number"
            value={graduationYear}
            readOnly
            placeholder="Choose your batch"
            aria-describedby="graduationYearHint"
          />
          <span className="field-hint" id="graduationYearHint">
            Set from the selected batch.
          </span>
        </div>

        <div className="profile-field">
          <label htmlFor="batchId">Academic batch</label>
          <select
            id="batchId"
            name="batchId"
            value={batchId}
            onChange={(event) => handleBatchChange(event.currentTarget.value)}
            disabled={
              !programId ||
              !admissionYearNumber ||
              batches.loading ||
              Boolean(batches.error)
            }
            required
          >
            <option value="">Select a batch</option>
            {batches.options.map((batch) => (
              <option key={batch.id} value={batch.id}>
                {batch.label}{batch.description ? ` · ${batch.description}` : ""}
              </option>
            ))}
          </select>
          <span className={`field-hint${batches.error ? " error" : ""}`} role={batches.error ? "alert" : "status"}>
            {hintText(
              batches.loading,
              batches.error,
              !programId || !admissionYearNumber
                ? "Choose a programme and admission year first."
                : batches.options.length
                  ? "Batches are filtered by your programme and admission year."
                  : "No active batch is configured for this programme and year."
            )}
          </span>
        </div>

        <div className="profile-field">
          <label htmlFor="sectionId">Section <span className="field-optional">(optional)</span></label>
          <select
            id="sectionId"
            name="sectionId"
            value={sectionId}
            onChange={(event) => setSectionId(event.currentTarget.value)}
            disabled={!batchId || sections.loading || Boolean(sections.error) || sections.options.length === 0}
          >
            <option value="">No section selected</option>
            {sections.options.map((section) => (
              <option key={section.id} value={section.id}>
                {section.label}{section.description ? ` · ${section.description}` : ""}
              </option>
            ))}
          </select>
          <span className={`field-hint${sections.error ? " error" : ""}`} role={sections.error ? "alert" : "status"}>
            {hintText(
              sections.loading,
              sections.error,
              batchId
                ? sections.options.length
                  ? "Sections are filtered by your batch."
                  : "No active sections are configured for this batch."
                : "Choose a batch first."
            )}
          </span>
        </div>

        <div className="profile-field">
          <label htmlFor="dateOfBirth">Date of birth <span className="field-optional">(optional)</span></label>
          <input
            id="dateOfBirth"
            name="dateOfBirth"
            type="date"
            autoComplete="bday"
            max={maxDate}
            defaultValue={profile.date_of_birth ?? ""}
          />
        </div>
      </div>

      {state.error && <p className="auth-message error" role="alert">{state.error}</p>}

      <button
        className="auth-submit"
        type="submit"
        disabled={pending || catalogLoading || !formReady}
      >
        {pending ? "Saving profile..." : "Save and continue"}
      </button>
    </form>
  );
}
