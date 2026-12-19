import { Suspense } from "react";
import Dashboard from "@/app/dashboard";
import { getStudentDashboardData, type DashboardPage } from "@/lib/dashboard-data";
import { requireStudentSession } from "@/lib/student-session";

export default function StudentPage({
  activePage,
}: {
  activePage: DashboardPage;
}) {
  return (
    <Suspense
      fallback={
        <main className="dashboard-loading" role="status">
          Loading your ClassSync workspace...
        </main>
      }
    >
      <StudentPageContent activePage={activePage} />
    </Suspense>
  );
}

async function StudentPageContent({
  activePage,
}: {
  activePage: DashboardPage;
}) {
  const student = await requireStudentSession();
  const dashboardData = await getStudentDashboardData(
    student.supabase,
    student.profile
  );

  return (
    <Dashboard
      activePage={activePage}
      profile={{
        full_name: student.profile.full_name,
        roll_number: student.profile.roll_number,
        admission_year: student.profile.admission_year,
        graduation_year: student.profile.graduation_year,
      }}
      displayName={student.displayName}
      email={student.email}
      data={dashboardData}
    />
  );
}
