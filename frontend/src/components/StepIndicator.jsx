export default function StepIndicator({ steps, current, onStepChange }) {
  return (
    <div className="px-4 sm:px-6 py-4 sm:py-5 bg-white/[0.045] border border-white/10 rounded-2xl backdrop-blur-sm shadow-[0_10px_35px_rgba(0,0,0,0.25)]">
      <div className="flex items-center gap-0 overflow-x-auto pb-1">
        {steps.map((label, i) => (
          <div key={label} className="flex items-center min-w-fit">
            <div className="flex flex-col items-center">
              <button
                type="button"
                onClick={() => onStepChange?.(i)}
                className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-semibold border transition-all
                ${i < current ? "bg-indigo-600 border-indigo-600 text-white" : ""}
                ${i === current ? "bg-indigo-600/20 border-indigo-500 text-indigo-300 shadow-[0_0_0_4px_rgba(99,102,241,0.12)]" : ""}
                ${i > current ? "bg-white/5 border-white/10 text-white/30" : ""}
                ${onStepChange ? "cursor-pointer hover:border-indigo-400/70" : ""}
              `}
              >
                {i < current ? "✓" : i + 1}
              </button>
              <span
                className={`text-xs mt-2 font-medium hidden sm:block transition-colors whitespace-nowrap
                ${i === current ? "text-indigo-300" : i < current ? "text-white/60" : "text-white/20"}
              `}
              >
                {label}
              </span>
            </div>
            {i < steps.length - 1 && (
              <div
                className={`h-px w-10 sm:w-20 mx-2 sm:mx-3 mb-5 transition-colors
                ${i < current ? "bg-indigo-600" : "bg-white/10"}
              `}
              />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
