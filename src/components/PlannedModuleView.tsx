import { ArrowRight, Layers } from 'lucide-react';
import { PLANNED_MODULE_SPECS, type DashboardRouteId, type PlannedModuleSpec } from '../lib/navigation';

interface PlannedModuleViewProps {
  moduleId: PlannedModuleSpec['id'];
  onNavigate: (route: DashboardRouteId) => void;
}

export function PlannedModuleView({ moduleId, onNavigate }: PlannedModuleViewProps) {
  const spec = PLANNED_MODULE_SPECS[moduleId];

  return (
    <div key={moduleId} className="max-w-3xl mx-auto space-y-6">
      <div className="space-y-2">
        <p className="text-xs font-medium text-purple-400">
          <span>{spec.stageLabel}</span>
          <span> · Architecture prepared</span>
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-white tracking-tight">
          <span>{spec.title}</span>
        </h1>
        <p className="text-sm sm:text-base text-zinc-400 leading-relaxed">
          <span>{spec.summary}</span>
        </p>
      </div>

      <section className="rounded-2xl bg-[#12121B] border border-white/[0.08] p-6 space-y-6">
        <div className="flex items-center gap-2.5 text-zinc-200">
          <Layers className="w-4 h-4 text-purple-400 shrink-0" />
          <h2 className="font-display text-base font-semibold">
            <span>Planned capabilities</span>
          </h2>
        </div>

        <ul className="space-y-2.5 text-sm text-zinc-300">
          {spec.plannedCapabilities.map((item) => (
            <li key={item} className="flex items-start gap-2.5">
              <span className="text-purple-400 mt-0.5" aria-hidden="true">
                —
              </span>
              <span>{item}</span>
            </li>
          ))}
        </ul>

        <div className="pt-5 border-t border-white/[0.07] space-y-3">
          <h3 className="text-xs font-medium text-zinc-400">
            <span>Architectural prerequisites</span>
          </h3>
          <ul className="space-y-1.5 text-sm text-zinc-400">
            {spec.prerequisites.map((req) => (
              <li key={req}>
                <span>{req}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="pt-2 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-sm font-medium transition-colors"
          >
            <span>Customize your profile</span>
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="px-4 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.09] text-zinc-200 text-sm font-medium transition-colors"
          >
            <span>Back to Home</span>
          </button>
        </div>
      </section>
    </div>
  );
}
