"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type {
  DashboardCollection,
  DashboardItem,
  DashboardPage,
  DashboardProfile,
  StudentDashboardData,
} from "@/lib/dashboard-data";

type IconName =
  | "dashboard"
  | "calendar"
  | "book"
  | "users"
  | "clock"
  | "settings"
  | "menu"
  | "close"
  | "arrow"
  | "chevron"
  | "pin"
  | "megaphone"
  | "file"
  | "layers";

function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
  };

  switch (name) {
    case "dashboard":
      return <svg {...common}><rect x="3" y="3" width="8" height="8" rx="2" /><rect x="14" y="3" width="7" height="5" rx="2" /><rect x="14" y="11" width="7" height="10" rx="2" /><rect x="3" y="14" width="8" height="7" rx="2" /></svg>;
    case "calendar":
      return <svg {...common}><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></svg>;
    case "book":
      return <svg {...common}><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 1 4 17.5z" /><path d="M4 17.5A2.5 2.5 0 0 1 6.5 15H20M8 7h8M8 10h6" /></svg>;
    case "users":
      return <svg {...common}><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM20 8v6M23 11h-6" /></svg>;
    case "clock":
      return <svg {...common}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>;
    case "settings":
      return <svg {...common}><circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.6a8 8 0 0 1-1.7 1L16 21h-3l-.3-2a8 8 0 0 1-1.8-.7l-1.7.7-1.5-2.5 1.4-1.2a8 8 0 0 1 0-2l-1.4-1.2 1.5-2.5 1.7.7a8 8 0 0 1 1.8-.7L13 7h3l.3 1.9a8 8 0 0 1 1.7 1l1.7-.6 1.4 2.4-1.4 1.1a8 8 0 0 1 0 2.2Z" /></svg>;
    case "menu":
      return <svg {...common}><path d="M4 7h16M4 12h16M4 17h16" /></svg>;
    case "close":
      return <svg {...common}><path d="m6 6 12 12M18 6 6 18" /></svg>;
    case "arrow":
      return <svg {...common}><path d="M7 17 17 7M7 7h10v10" /></svg>;
    case "chevron":
      return <svg {...common}><path d="m9 18 6-6-6-6" /></svg>;
    case "pin":
      return <svg {...common}><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></svg>;
    case "megaphone":
      return <svg {...common}><path d="m3 11 18-5v12L3 13v-2ZM11 15l2 6h-4l-2-7M21 10v4" /></svg>;
    case "file":
      return <svg {...common}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6M8 13h8M8 17h8" /></svg>;
    case "layers":
      return <svg {...common}><path d="m12 3 9 5-9 5-9-5 9-5ZM3 12l9 5 9-5M3 16l9 5 9-5" /></svg>;
  }
}

const navigation: {
  label: string;
  icon: IconName;
  href: string;
  page: DashboardPage;
}[] = [
  { label: "Dashboard", icon: "dashboard", href: "/", page: "dashboard" },
  { label: "My subjects", icon: "book", href: "/subjects", page: "subjects" },
  { label: "Timetable", icon: "clock", href: "/timetable", page: "timetable" },
  { label: "Announcements", icon: "megaphone", href: "/announcements", page: "announcements" },
  { label: "Study resources", icon: "file", href: "/resources", page: "resources" },
  { label: "Explore branches", icon: "users", href: "/explore", page: "explore" },
  { label: "My profile", icon: "settings", href: "/profile", page: "profile" },
];

const pageDetails: Record<DashboardPage, { title: string; description: string }> = {
  dashboard: {
    title: "Your academic overview",
    description: "A focused view of your programme, classes and campus updates.",
  },
  subjects: {
    title: "My subjects",
    description: "Courses and offerings connected to your academic profile.",
  },
  timetable: {
    title: "Today's timetable",
    description: "Your schedule is filtered to your programme and current semester.",
  },
  announcements: {
    title: "Announcements",
    description: "Campus updates available to your academic community.",
  },
  resources: {
    title: "Study resources",
    description: "Academic materials available to your programme and campus.",
  },
  explore: {
    title: "Explore other branches",
    description: "Discover programmes across IIEST without changing your profile.",
  },
  profile: {
    title: "Your profile",
    description: "Your academic identity and current enrolment details.",
  },
};

function initialsFor(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase() || "S"
  );
}

function Sidebar({
  activePage,
  onNavigate,
  open,
  displayName,
  email,
  initials,
  academic,
}: {
  activePage: DashboardPage;
  onNavigate: () => void;
  open: boolean;
  displayName: string;
  email: string;
  initials: string;
  academic: StudentDashboardData["academic"];
}) {
  return (
    <aside className={`sidebar ${open ? "sidebar-open" : ""}`}>
      <Link className="brand" href="/" onClick={onNavigate} aria-label="ClassSync dashboard">
        <span className="brand-mark"><span /></span>
        <span className="brand-name">class<span>sync</span></span>
      </Link>

      <div className="workspace-label">STUDENT WORKSPACE</div>
      <nav className="nav-list" aria-label="Main navigation">
        {navigation.map((item) => (
          <Link
            href={item.href}
            className={`nav-item ${activePage === item.page ? "active" : ""}`}
            aria-current={activePage === item.page ? "page" : undefined}
            key={item.page}
            onClick={onNavigate}
          >
            <Icon name={item.icon} size={18} />
            <span>{item.label}</span>
          </Link>
        ))}
      </nav>

      <div className="sidebar-bottom">
        <div className="term-card">
          <div className="term-icon"><Icon name="calendar" size={16} /></div>
          <div>
            <span className="term-caption">YOUR CURRENT TERM</span>
            <strong>{academic.semester}</strong>
            <small>{academic.academicYear || academic.batch}</small>
          </div>
        </div>
        <Link className="profile-button" href="/profile" onClick={onNavigate}>
          <span className="avatar">{initials}</span>
          <span className="profile-copy"><strong>{displayName}</strong><small>{email || "Student account"}</small></span>
          <span className="profile-menu" aria-hidden="true">···</span>
        </Link>
      </div>
    </aside>
  );
}

function PanelTitle({
  eyebrow,
  title,
  href,
  action,
}: {
  eyebrow?: string;
  title: string;
  href?: string;
  action?: string;
}) {
  return (
    <div className="panel-title">
      <div>
        {eyebrow && <span className="panel-eyebrow">{eyebrow}</span>}
        <h2>{title}</h2>
      </div>
      {href && action && (
        <Link className="text-link" href={href}>
          {action}<Icon name="chevron" size={15} />
        </Link>
      )}
    </div>
  );
}

function EmptyState({ title, message }: { title: string; message: string }) {
  return (
    <div className="dashboard-empty">
      <span className="empty-icon"><Icon name="layers" size={20} /></span>
      <strong>{title}</strong>
      <p>{message}</p>
    </div>
  );
}

function RecordList({
  collection,
  emptyTitle,
  emptyMessage,
  limit,
}: {
  collection: DashboardCollection;
  emptyTitle: string;
  emptyMessage: string;
  limit?: number;
}) {
  if (collection.error) {
    return <p className="dashboard-inline-error" role="status">{collection.error}</p>;
  }

  const items = limit ? collection.items.slice(0, limit) : collection.items;

  if (!items.length) {
    return <EmptyState title={emptyTitle} message={emptyMessage} />;
  }

  return (
    <div className="dashboard-record-list">
      {items.map((item) => <RecordCard item={item} key={item.id} />)}
    </div>
  );
}

function RecordCard({ item }: { item: DashboardItem }) {
  return (
    <article className="dashboard-record">
      <div className="dashboard-record-icon"><Icon name="file" size={16} /></div>
      <div className="dashboard-record-copy">
        <h3>{item.title}</h3>
        <p>{item.summary}</p>
        {item.details.length > 0 && (
          <div className="dashboard-record-meta">
            {item.details.map((detail) => <span key={detail}>{detail}</span>)}
          </div>
        )}
      </div>
      {item.dateLabel && <time className="dashboard-record-date">{item.dateLabel}</time>}
    </article>
  );
}

function CollectionPanel({
  title,
  eyebrow,
  collection,
  href,
  action,
  emptyTitle,
  emptyMessage,
  limit,
}: {
  title: string;
  eyebrow: string;
  collection: DashboardCollection;
  href: string;
  action: string;
  emptyTitle: string;
  emptyMessage: string;
  limit?: number;
}) {
  return (
    <section className="panel dashboard-data-panel">
      <PanelTitle eyebrow={eyebrow} title={title} href={href} action={action} />
      <RecordList
        collection={collection}
        emptyTitle={emptyTitle}
        emptyMessage={emptyMessage}
        limit={limit}
      />
    </section>
  );
}

function AcademicOverview({ data }: { data: StudentDashboardData }) {
  const cards = [
    { label: "Department", value: data.academic.department, icon: "users" as const, tone: "blue" },
    { label: "Programme", value: data.academic.programme, icon: "book" as const, tone: "violet" },
    { label: "Current semester", value: data.academic.semester, icon: "calendar" as const, tone: "amber" },
    { label: "Cohort", value: data.academic.batch, icon: "layers" as const, tone: "green" },
  ];

  return (
    <>
      {data.academic.error && <p className="dashboard-inline-error" role="status">{data.academic.error}</p>}
      <section className="stats-grid grid grid-cols-2 gap-2.5 min-[768px]:grid-cols-4 min-[768px]:gap-[15px]" aria-label="Academic profile summary">
        {cards.map((card) => (
          <article className="stat-card" key={card.label}>
            <div className={`stat-icon ${card.tone}`}><Icon name={card.icon} size={18} /></div>
            <div className="stat-label">{card.label}</div>
            <div className="stat-value stat-value-text">{card.value}</div>
            <div className="stat-detail">{card.label === "Cohort" ? data.academic.section : "From your academic profile"}</div>
          </article>
        ))}
      </section>
    </>
  );
}

function ExplorePanel({ data }: { data: StudentDashboardData }) {
  return (
    <section className="panel dashboard-data-panel explore-panel">
      <PanelTitle
        eyebrow="CONNECTED ACROSS BRANCHES"
        title="Explore other departments"
        href="/explore"
        action="Explore all"
      />
      {data.departmentsError ? (
        <p className="dashboard-inline-error" role="status">{data.departmentsError}</p>
      ) : data.departments.length ? (
        <div className="explore-grid">
          {data.departments.slice(0, 6).map((department) => (
            <article className="explore-card" key={department.id}>
              <span className="explore-code">{department.code || "IIEST"}</span>
              <h3>{department.name}</h3>
              <p>{department.description || `${department.programmes.length} academic programmes`}</p>
              <div className="explore-programmes">
                {department.programmes.slice(0, 3).map((programme) => (
                  <span key={programme.id}>{programme.name}</span>
                ))}
                {department.programmes.length > 3 && (
                  <span>+{department.programmes.length - 3} more</span>
                )}
              </div>
              <div className="explore-counts">
                <span>{department.subjectCount} subjects</span>
                <span>{department.resourceCount} resources</span>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState
          title="Department catalogue is empty"
          message="Departments will appear here when the academic catalogue is available."
        />
      )}
    </section>
  );
}

function ProfilePanel({
  profile,
  data,
  displayName,
  email,
}: {
  profile: DashboardProfile;
  data: StudentDashboardData;
  displayName: string;
  email: string;
}) {
  const details = [
    ["Full name", displayName],
    ["Email", email || "Not provided"],
    ["Roll number", profile.roll_number || "Not provided"],
    ["Department", data.academic.department],
    ["Programme", data.academic.programme],
    ["Current semester", data.academic.semester],
    ["Admission year", profile.admission_year?.toString() || "Not provided"],
    ["Graduation year", profile.graduation_year?.toString() || "Not provided"],
    ["Batch", data.academic.batch],
    ["Section", data.academic.section],
  ];

  return (
    <section className="panel dashboard-data-panel profile-detail-panel">
      <PanelTitle eyebrow="YOUR ACADEMIC IDENTITY" title="Profile details" />
      <dl className="profile-detail-grid">
        {details.map(([label, value]) => (
          <div className="profile-detail" key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <Link className="profile-edit-link" href="/profile/setup">
        Update academic profile <Icon name="arrow" size={15} />
      </Link>
    </section>
  );
}

export default function Dashboard({
  activePage,
  profile,
  displayName,
  email,
  data,
}: {
  activePage: DashboardPage;
  profile: DashboardProfile;
  displayName: string;
  email: string;
  data: StudentDashboardData;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const router = useRouter();
  const initials = initialsFor(displayName);
  const { title, description } = pageDetails[activePage];

  async function handleLogout() {
    setLoggingOut(true);
    setLogoutError("");

    const supabase = createClient();
    const { error } = await supabase.auth.signOut();

    if (error) {
      setLogoutError("We couldn't log you out. Please try again.");
      setLoggingOut(false);
      return;
    }

    router.replace("/login");
    router.refresh();
  }

  return (
    <div className="dashboard-shell min-h-screen bg-background text-foreground">
      <div className="mobile-bar">
        <button className="icon-button mobile-menu-button" type="button" onClick={() => setSidebarOpen(!sidebarOpen)} aria-label={sidebarOpen ? "Close menu" : "Open menu"}>
          <Icon name={sidebarOpen ? "close" : "menu"} />
        </button>
        <Link className="brand mobile-brand" href="/"><span className="brand-mark"><span /></span><span className="brand-name">class<span>sync</span></span></Link>
        <Link className="icon-button mobile-bell" href="/announcements" aria-label="Announcements"><Icon name="megaphone" /></Link>
      </div>
      {sidebarOpen && <button className="sidebar-backdrop" type="button" aria-label="Close navigation" onClick={() => setSidebarOpen(false)} />}
      <Sidebar
        activePage={activePage}
        open={sidebarOpen}
        onNavigate={() => setSidebarOpen(false)}
        displayName={displayName}
        email={email}
        initials={initials}
        academic={data.academic}
      />

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumb"><span>Student workspace</span><Icon name="chevron" size={14} /><strong>{pageDetails[activePage].title}</strong></div>
          <div className="topbar-actions">
            <Link className="icon-button notification-button" href="/announcements" aria-label="View announcements"><Icon name="megaphone" size={18} /></Link>
            <span className="topbar-divider" />
            <div className="topbar-user"><span className="avatar small-avatar">{initials}</span><span>{displayName}</span></div>
            <button className="logout-button" type="button" onClick={handleLogout} disabled={loggingOut}>
              {loggingOut ? "Signing out..." : "Sign out"}
            </button>
          </div>
        </header>

        <div className="dashboard-content">
          {logoutError && <p className="dashboard-auth-error" role="alert">{logoutError}</p>}
          <section className="welcome-row">
            <div>
              <div className="welcome-kicker"><span className="sun-icon">✦</span> PERSONALIZED FOR YOUR ACADEMICS</div>
              <h1>{activePage === "dashboard" ? `Welcome, ${displayName.split(/\s+/)[0]}` : title}<span>.</span></h1>
              <p>{description}</p>
            </div>
            <div className="campus-chip"><span className="campus-pulse" />IIEST Shibpur <span className="campus-separator">·</span> Student portal</div>
          </section>

          {activePage === "dashboard" && (
            <>
              <AcademicOverview data={data} />
              <div className="primary-grid">
                <CollectionPanel
                  eyebrow="YOUR PROGRAMME"
                  title="My subjects"
                  collection={data.subjects}
                  href="/subjects"
                  action="All subjects"
                  emptyTitle="No subjects available yet"
                  emptyMessage="Subjects for your programme and semester will appear here when they are published."
                  limit={4}
                />
                <CollectionPanel
                  eyebrow="YOUR DAY"
                  title="Today's timetable"
                  collection={data.timetable}
                  href="/timetable"
                  action="Full timetable"
                  emptyTitle="Nothing scheduled today"
                  emptyMessage="There are no timetable entries available for your academic profile today."
                  limit={4}
                />
              </div>
              <div className="secondary-grid">
                <CollectionPanel
                  eyebrow="CAMPUS UPDATES"
                  title="Recent announcements"
                  collection={data.announcements}
                  href="/announcements"
                  action="All announcements"
                  emptyTitle="No announcements yet"
                  emptyMessage="Relevant academic and campus announcements will appear here."
                  limit={3}
                />
                <CollectionPanel
                  eyebrow="LEARN AND SHARE"
                  title="Latest study resources"
                  collection={data.resources}
                  href="/resources"
                  action="Browse resources"
                  emptyTitle="No study resources yet"
                  emptyMessage="Resources shared with your academic community will appear here."
                  limit={3}
                />
              </div>
              <ExplorePanel data={data} />
            </>
          )}

          {activePage === "subjects" && (
            <CollectionPanel
              eyebrow="PROGRAMME AND SEMESTER"
              title="Subjects for your profile"
              collection={data.subjects}
              href="/explore"
              action="Explore departments"
              emptyTitle="No subjects available yet"
              emptyMessage="Your programme and semester have no published subject offerings yet."
            />
          )}

          {activePage === "timetable" && (
            <CollectionPanel
              eyebrow="TODAY"
              title="Your schedule"
              collection={data.timetable}
              href="/subjects"
              action="View subjects"
              emptyTitle="Nothing scheduled today"
              emptyMessage="There are no timetable entries available for your academic profile today."
            />
          )}

          {activePage === "announcements" && (
            <CollectionPanel
              eyebrow="CAMPUS UPDATES"
              title="For your academic community"
              collection={data.announcements}
              href="/explore"
              action="Explore branches"
              emptyTitle="No announcements yet"
              emptyMessage="Relevant announcements will appear here when they are available."
            />
          )}

          {activePage === "resources" && (
            <CollectionPanel
              eyebrow="LEARN AND SHARE"
              title="Academic resources"
              collection={data.resources}
              href="/explore"
              action="Explore branches"
              emptyTitle="No study resources yet"
              emptyMessage="Resources shared with your academic community will appear here."
            />
          )}

          {activePage === "explore" && <ExplorePanel data={data} />}

          {activePage === "profile" && (
            <>
              {data.academic.error && <p className="dashboard-inline-error" role="status">{data.academic.error}</p>}
              <ProfilePanel profile={profile} data={data} displayName={displayName} email={email} />
            </>
          )}

          <footer className="dashboard-footer"><span>ClassSync</span><span>Personalized by branch. Connected across branches.</span><span>IIEST Shibpur</span></footer>
        </div>
      </main>
    </div>
  );
}
