
export default function Home() {
  return (
    <main className="min-h-screen bg-slate-50 text-slate-800">
      {/* Navigation */}
      <nav className="bg-white border-b shadow-sm">
        <div className="max-w-7xl mx-auto px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-blue-900">
              LONGIDO
            </h1>
            <p className="text-xs text-slate-500">
              SCHOOL MANAGEMENT SYSTEM
            </p>
          </div>

          <div className="flex flex-wrap gap-5 text-sm font-semibold">
            <a href="#home" className="hover:text-blue-700">Home</a>
            <a href="#portals" className="hover:text-blue-700">Portals</a>
            <a href="#results" className="hover:text-blue-700">Results</a>
            <a href="#about" className="hover:text-blue-700">About Us</a>
          </div>

          <button className="bg-blue-900 text-white px-5 py-2 rounded-lg">
            EN | SW
          </button>
        </div>
      </nav>

      {/* Hero */}
      <section id="home" className="bg-gradient-to-r from-blue-950 to-blue-700 text-white">
        <div className="max-w-7xl mx-auto px-6 py-24 grid md:grid-cols-2 gap-12 items-center">
          <div>
            <p className="text-blue-200 font-semibold mb-4">
              WELCOME TO LONGIDO SCHOOL
            </p>

            <h2 className="text-4xl md:text-6xl font-extrabold leading-tight">
              Education Today,
              <span className="text-yellow-400"> Success Tomorrow.</span>
            </h2>

            <p className="mt-6 text-blue-100 text-lg leading-8">
              Karibu katika mfumo rasmi wa usimamizi wa shule,
              taarifa za wanafunzi na matokeo ya mitihani.
            </p>

            <div className="flex flex-wrap gap-4 mt-8">
              <a href="#results" className="bg-yellow-400 text-blue-950 font-bold px-6 py-3 rounded-lg">
                Check Results
              </a>
              <a href="#portals" className="border border-white px-6 py-3 rounded-lg font-semibold">
                Access Portal
              </a>
            </div>
          </div>

          <div className="bg-white/10 border border-white/20 rounded-3xl p-10 text-center">
            <div className="text-8xl mb-5">🎓</div>
            <h3 className="text-3xl font-bold">LONGIDO</h3>
            <p className="text-blue-100 mt-3">
              Excellence • Discipline • Success
            </p>
            <div className="mt-8 grid grid-cols-3 gap-3">
              <div className="bg-white/10 rounded-xl p-3">
                <p className="text-2xl">📚</p>
                <p className="text-xs mt-2">Learning</p>
              </div>
              <div className="bg-white/10 rounded-xl p-3">
                <p className="text-2xl">🏆</p>
                <p className="text-xs mt-2">Success</p>
              </div>
              <div className="bg-white/10 rounded-xl p-3">
                <p className="text-2xl">🌍</p>
                <p className="text-xs mt-2">Global</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Portals */}
      <section id="portals" className="max-w-7xl mx-auto px-6 py-20">
        <div className="text-center mb-12">
          <p className="text-blue-700 font-bold">OUR ONLINE SERVICES</p>
          <h2 className="text-3xl font-extrabold mt-3">
            Access Your Portal
          </h2>
          <p className="text-slate-500 mt-3">
            Select your portal to access school services.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-7">
          {[
            { icon: "👨‍🎓", title: "Student Portal", desc: "Access academic information and examination results." },
            { icon: "👩‍🏫", title: "Teacher Portal", desc: "Manage classes, students and examination results." },
            { icon: "🛡️", title: "Admin Dashboard", desc: "Manage the school and monitor system activities." },
          ].map((item) => (
            <div key={item.title} className="bg-white p-8 rounded-2xl shadow-sm border hover:shadow-lg transition">
              <div className="text-5xl">{item.icon}</div>
              <h3 className="text-xl font-bold mt-5">{item.title}</h3>
              <p className="text-slate-500 mt-3 leading-7">{item.desc}</p>
              <button className="mt-6 text-blue-800 font-bold">
                Coming Soon →
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Results */}
      <section id="results" className="bg-blue-50 py-16">
        <div className="max-w-3xl mx-auto px-6 text-center">
          <h2 className="text-3xl font-extrabold text-blue-950">
            Examination Results
          </h2>
          <p className="text-slate-600 mt-4">
            Matokeo ya wanafunzi yatapatikana kupitia mfumo huu.
          </p>

          <div className="bg-white p-5 rounded-2xl shadow-sm mt-8 flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              placeholder="Enter student name or exam number"
              className="flex-1 border rounded-lg px-4 py-3 outline-none"
            />
            <button className="bg-blue-900 text-white font-bold px-7 py-3 rounded-lg">
              Search Results
            </button>
          </div>
          <p className="text-xs text-slate-500 mt-4">
            Results search will be connected to the school database.
          </p>
        </div>
      </section>

      {/* About */}
      <section id="about" className="max-w-7xl mx-auto px-6 py-16 text-center">
        <h2 className="text-2xl font-bold text-blue-950">
          About LONGIDO
        </h2>
        <p className="max-w-2xl mx-auto text-slate-600 mt-4 leading-7">
          A modern digital platform designed to improve school
          management, communication between parents and teachers,
          and access to academic results.
        </p>
      </section>

      {/* Footer */}
      <footer className="bg-blue-950 text-white py-8 text-center">
        <h2 className="text-xl font-bold">LONGIDO SCHOOL</h2>
        <p className="text-blue-200 text-sm mt-2">
          School Management & Results Portal
        </p>
        <p className="text-blue-300 text-xs mt-5">
          © 2026 LONGIDO. All Rights Reserved.
        </p>
      </footer>
    </main>
  );
}
