
export default function Home() {
  return (
    <main className="min-h-screen bg-slate-50 text-slate-800 overflow-x-hidden">
      {/* Navigation */}
      <nav className="bg-white border-b shadow-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <a href="#home" className="shrink-0">
            <h1 className="text-xl sm:text-2xl font-extrabold text-blue-900">
              LONGIDO
            </h1>
            <p className="text-[10px] sm:text-xs text-slate-500">
              SCHOOL MANAGEMENT SYSTEM
            </p>
          </a>

          {/* Desktop Menu */}
          <div className="hidden md:flex items-center gap-6 text-sm font-semibold">
            <a href="#home" className="hover:text-blue-700">Home</a>
            <a href="#portals" className="hover:text-blue-700">Portals</a>
            <a href="#results" className="hover:text-blue-700">Results</a>
            <a href="#about" className="hover:text-blue-700">About Us</a>
            <a href="/login" className="bg-blue-900 text-white px-4 py-2 rounded-lg hover:bg-blue-800">
              Login
            </a>
          </div>

          {/* Mobile Menu */}
          <details className="relative md:hidden">
            <summary className="list-none cursor-pointer bg-blue-900 text-white rounded-lg px-4 py-2 flex items-center gap-2 font-semibold text-sm">
              <span className="text-xl">☰</span>
              <span>Menu</span>
            </summary>

            <div className="absolute right-0 top-12 w-56 bg-white rounded-xl shadow-xl border p-3 flex flex-col gap-1">
              <a href="#home" className="p-3 rounded-lg hover:bg-blue-50">Home</a>
              <a href="#portals" className="p-3 rounded-lg hover:bg-blue-50">Portals</a>
              <a href="#results" className="p-3 rounded-lg hover:bg-blue-50">Results</a>
              <a href="#about" className="p-3 rounded-lg hover:bg-blue-50">About Us</a>
              <a href="/login" className="p-3 rounded-lg bg-blue-900 text-white text-center font-bold">
                Login
              </a>
            </div>
          </details>
        </div>
      </nav>

      {/* Hero */}
      <section id="home" className="bg-gradient-to-r from-blue-950 to-blue-700 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 sm:py-20 md:py-24 grid md:grid-cols-2 gap-10 md:gap-12 items-center">
          <div>
            <p className="text-blue-200 font-semibold mb-3 text-sm sm:text-base">
              WELCOME TO LONGIDO SCHOOL
            </p>

            <h2 className="text-3xl sm:text-4xl md:text-6xl font-extrabold leading-tight">
              Education Today,
              <span className="text-yellow-400"> Success Tomorrow.</span>
            </h2>

            <p className="mt-5 text-blue-100 text-base sm:text-lg leading-7 sm:leading-8">
              Karibu katika mfumo rasmi wa usimamizi wa shule,
              taarifa za wanafunzi na matokeo ya mitihani.
            </p>

            <div className="flex flex-col sm:flex-row flex-wrap gap-3 mt-7">
              <a href="#results" className="text-center bg-yellow-400 text-blue-950 font-bold px-6 py-3 rounded-lg hover:bg-yellow-300">
                Check Results
              </a>
              <a href="#portals" className="text-center border border-white px-6 py-3 rounded-lg font-semibold hover:bg-white hover:text-blue-900">
                Access Portal
              </a>
            </div>
          </div>

          <div className="bg-white/10 border border-white/20 rounded-3xl p-6 sm:p-10 text-center">
            <div className="text-6xl sm:text-8xl mb-4">🎓</div>
            <h3 className="text-2xl sm:text-3xl font-bold">LONGIDO</h3>
            <p className="text-blue-100 mt-3 text-sm sm:text-base">
              Excellence • Discipline • Success
            </p>

            <div className="mt-7 grid grid-cols-3 gap-2 sm:gap-3">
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
      <section id="portals" className="max-w-7xl mx-auto px-4 sm:px-6 py-14 sm:py-20">
        <div className="text-center mb-9 sm:mb-12">
          <p className="text-blue-700 font-bold text-sm">OUR ONLINE SERVICES</p>
          <h2 className="text-2xl sm:text-3xl font-extrabold mt-3">
            Access Your Portal
          </h2>
          <p className="text-slate-500 mt-3 text-sm sm:text-base">
            Select your portal to access school services.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5 sm:gap-7">
          <div className="bg-white p-6 sm:p-8 rounded-2xl shadow-sm border hover:shadow-lg transition">
            <div className="text-4xl sm:text-5xl">👨‍🎓</div>
            <h3 className="text-lg sm:text-xl font-bold mt-4">Student Portal</h3>
            <p className="text-slate-500 mt-3 leading-7 text-sm sm:text-base">
              Access academic information and examination results.
            </p>
            <a href="#results" className="inline-block mt-5 bg-blue-900 text-white font-bold px-5 py-3 rounded-lg hover:bg-blue-800 text-sm">
              Check Results →
            </a>
          </div>

          <div className="bg-white p-6 sm:p-8 rounded-2xl shadow-sm border hover:shadow-lg transition">
            <div className="text-4xl sm:text-5xl">👩‍🏫</div>
            <h3 className="text-lg sm:text-xl font-bold mt-4">Teacher Portal</h3>
            <p className="text-slate-500 mt-3 leading-7 text-sm sm:text-base">
              Manage assigned classes, students and examination results.
            </p>
            <a href="/login" className="inline-block mt-5 bg-blue-900 text-white font-bold px-5 py-3 rounded-lg hover:bg-blue-800 text-sm">
              Teacher Login →
            </a>
          </div>

          <div className="bg-white p-6 sm:p-8 rounded-2xl shadow-sm border hover:shadow-lg transition sm:col-span-2 md:col-span-1">
            <div className="text-4xl sm:text-5xl">🛡️</div>
            <h3 className="text-lg sm:text-xl font-bold mt-4">Admin Dashboard</h3>
            <p className="text-slate-500 mt-3 leading-7 text-sm sm:text-base">
              Manage students, classes, teachers and school activities.
            </p>
            <a href="/login" className="inline-block mt-5 bg-blue-900 text-white font-bold px-5 py-3 rounded-lg hover:bg-blue-800 text-sm">
              Admin Login →
            </a>
          </div>
        </div>
      </section>

      {/* Results */}
      <section id="results" className="bg-blue-50 py-14 sm:py-16">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 text-center">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-blue-950">
            Examination Results
          </h2>
          <p className="text-slate-600 mt-4 text-sm sm:text-base">
            Matokeo ya wanafunzi yatapatikana kupitia mfumo huu.
          </p>

          <div className="bg-white p-4 sm:p-5 rounded-2xl shadow-sm mt-7 flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              placeholder="Enter student name or exam number"
              className="w-full min-w-0 flex-1 border rounded-lg px-4 py-3 outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              type="button"
              disabled
              className="w-full sm:w-auto bg-slate-400 text-white font-bold px-7 py-3 rounded-lg cursor-not-allowed"
            >
              Search Results
            </button>
          </div>

          <p className="text-xs text-slate-500 mt-4">
            Results search is not yet connected to the school database.
          </p>
        </div>
      </section>

      {/* About */}
      <section id="about" className="max-w-7xl mx-auto px-4 sm:px-6 py-14 sm:py-16 text-center">
        <h2 className="text-2xl font-bold text-blue-950">
          About LONGIDO
        </h2>
        <p className="max-w-2xl mx-auto text-slate-600 mt-4 leading-7 text-sm sm:text-base">
          A modern digital platform designed to improve school
          management, communication between parents and teachers,
          and access to academic results.
        </p>
      </section>

      {/* Footer */}
      <footer className="bg-blue-950 text-white py-8 px-4 text-center">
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
