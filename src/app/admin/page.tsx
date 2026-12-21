
const statistics = [
  { title: "Total Students", value: "0", icon: "🎓", color: "bg-blue-100" },
  { title: "Total Teachers", value: "0", icon: "👩‍🏫", color: "bg-green-100" },
  { title: "Classes", value: "0", icon: "🏫", color: "bg-purple-100" },
  { title: "Examinations", value: "0", icon: "📝", color: "bg-yellow-100" },
];

const activities = [
  "Student registration",
  "Teacher management",
  "Class Patron Management",
  "Class management",
  "Examination management",
  "Results publication",
  "SMS notifications",
  "Payment management",
];
const activityIcons = [
  "👨‍🎓",
  "👩‍🏫",
  "🛡️",
  "🏫",
  "📝",
  "📊",
  "📩",
  "💳",
];
const activityLinks: Record<string, string> = {
  "Student registration": "/admin/students",
  "Teacher management": "/admin/teachers",
  "Class Patron Management": "/admin/class-patrons",
  "Class management": "/admin/classes",
  "Examination management": "/admin/results",
  "Results publication": "/admin/results",
};

export default function AdminDashboard() {
  return (
    <main className="min-h-screen bg-slate-100 flex">
      <aside className="hidden md:flex w-64 bg-blue-950 text-white flex-col p-6">
        <h1 className="text-2xl font-extrabold">LONGIDO</h1>
        <p className="text-xs text-blue-300 mt-1">ADMINISTRATION</p>

        <nav className="mt-12 space-y-3">
          <a href="/admin" className="block bg-blue-800 p-3 rounded-lg">
            🏠 Dashboard
          </a>

          {activities.map((activity) => {
            const href = activityLinks[activity];

            return href ? (
              <a
                key={activity}
                href={href}
                className="block p-3 rounded-lg hover:bg-blue-900 text-sm"
              >
                {activity}
              </a>
            ) : (
              <div
                key={activity}
                className="p-3 rounded-lg text-sm text-blue-300 opacity-70"
              >
                {activity}
                <span className="block text-xs mt-1">Coming soon</span>
              </div>
            );
          })}

          <a href="/" className="block p-3 mt-8 text-blue-200">
            ← Back to Website
          </a>
        </nav>
      </aside>

      <section className="flex-1 p-6 md:p-10">
        <header className="flex flex-wrap justify-between items-center gap-4 mb-10">
          <div>
            <h2 className="text-3xl font-extrabold text-blue-950">
              Admin Dashboard
            </h2>
            <p className="text-slate-500 mt-2">
              Welcome to Longido School Management System
            </p>
          </div>

          <div className="bg-white rounded-xl p-3 shadow-sm">
            <span className="text-sm font-semibold">
              🛡️ School Administrator
            </span>
          </div>
        </header>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
          {statistics.map((stat) => (
            <div
              key={stat.title}
              className="bg-white rounded-2xl p-6 shadow-sm"
            >
              <div className="flex justify-between items-center">
                <div>
                  <p className="text-sm text-slate-500">{stat.title}</p>
                  <h3 className="text-3xl font-extrabold text-blue-950 mt-3">
                    {stat.value}
                  </h3>
                </div>

                <div className={`${stat.color} p-4 rounded-xl text-2xl`}>
                  {stat.icon}
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="grid lg:grid-cols-3 gap-6 mt-8">
          <div className="lg:col-span-2 bg-white rounded-2xl p-7 shadow-sm">
            <h3 className="text-xl font-bold text-blue-950">
              School Management
            </h3>

            <p className="text-slate-500 text-sm mt-2">
              Manage your school operations from one place.
            </p>

            <div className="grid sm:grid-cols-2 gap-4 mt-7">
              {activities.map((activity, index) => {
                const cardContent = (
                  <>
                    <p className="text-2xl mb-3">
                      {activityIcons[index]}
                    </p>

                    <h4 className="font-bold text-slate-800">
                      {activity}
                    </h4>

                    <p className="text-xs text-slate-400 mt-2">
                      {activityLinks[activity]
                        ? "Open management module"
                        : "Coming soon"}
                    </p>
                  </>
                );

                const href = activityLinks[activity];

                return href ? (
                  <a
                    key={activity}
                    href={href}
                    className="border rounded-xl p-5 hover:border-blue-500 hover:bg-blue-50 transition block"
                  >
                    {cardContent}
                  </a>
                ) : (
                  <div
                    key={activity}
                    className="border rounded-xl p-5 opacity-70"
                  >
                    {cardContent}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-white rounded-2xl p-7 shadow-sm">
            <h3 className="text-xl font-bold text-blue-950">
              System Overview
            </h3>

            <div className="mt-7 space-y-6">
              <div>
                <p className="text-slate-500 text-sm">System Status</p>
                <p className="font-bold text-green-600 mt-1">
                  ● Development
                </p>
              </div>

              <div>
                <p className="text-slate-500 text-sm">Results Payment</p>
                <p className="font-bold mt-1">TSh 50 (Default)</p>
              </div>

              <div>
                <p className="text-slate-500 text-sm">SMS Notifications</p>
                <p className="font-bold mt-1">Admin Controlled</p>
              </div>

              <div>
                <p className="text-slate-500 text-sm">Database</p>
                <p className="font-bold text-orange-600 mt-1">
                  Not Connected Yet
                </p>
              </div>
            </div>
          </div>
        </div>

        <footer className="text-center text-xs text-slate-400 mt-12">
          © 2026 LONGIDO SCHOOL MANAGEMENT SYSTEM
        </footer>
      </section>
    </main>
  );
}
