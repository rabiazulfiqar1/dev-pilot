export default function AuthLayout({ children }) {
  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-10 relative overflow-hidden">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 w-[480px] h-[480px] bg-indigo-600/12 rounded-full blur-3xl" />
        <div className="absolute bottom-10 left-10 w-56 h-56 bg-indigo-500/10 rounded-full blur-3xl" />
      </div>
      <div className="relative z-10 w-full max-w-md">
        <div className="text-center mb-8">
          <p className="text-xs uppercase tracking-[0.18em] text-white/35 mb-2">
            AI Project Advisor
          </p>
          <span className="font-[family-name:var(--font-syne)] text-2xl font-bold text-white">
            DevPilot
          </span>
        </div>
        {children}
      </div>
    </div>
  );
}
