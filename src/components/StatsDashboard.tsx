import { PieChart, AlertOctagon, CheckCircle, TrendingUp, ThumbsUp, HelpCircle } from "lucide-react";
import { TaskItem, CategoryType } from "../types";

interface StatsDashboardProps {
  tasks: TaskItem[];
}

export default function StatsDashboard({ tasks }: StatsDashboardProps) {
  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.completed).length;
  const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  // Calculate stats by category
  const categoryUsage: Record<CategoryType, number> = {} as any;
  // Calculate wasted triggers
  const distractionCounts: Record<string, number> = {};

  tasks.forEach((t) => {
    categoryUsage[t.category] = (categoryUsage[t.category] || 0) + 1;
    if (!t.completed && t.wastedTimeCategory) {
      distractionCounts[t.wastedTimeCategory] = (distractionCounts[t.wastedTimeCategory] || 0) + 1;
    }
  });

  // Find most preferred category
  let topCategory: CategoryType | "None" = "None";
  let maxCatCount = 0;
  (Object.keys(categoryUsage) as CategoryType[]).forEach((cat) => {
    if (categoryUsage[cat] > maxCatCount) {
      maxCatCount = categoryUsage[cat];
      topCategory = cat;
    }
  });

  const distractionList = Object.entries(distractionCounts).map(([key, count]) => {
    let label = key;
    if (key === "Social Media") label = "📱 Social Media";
    if (key === "Procrastination") label = "⏳ Procrastination";
    if (key === "Oversleeping") label = "🛌 Oversleeping";
    if (key === "Interruption") label = "🗣️ Interruptions";
    if (key === "Video Games") label = "🎮 Screen Binging";
    if (key === "Took Longer") label = "⏱️ Time Overrun";
    if (key === "Lacking Energy") label = "🥱 Brain Fog / Low Focus";
    if (key === "Emergency") label = "🚨 Emergency";
    return { label, count };
  }).sort((a, b) => b.count - a.count);

  return (
    <div className="space-y-4" id="stats-insights-panel">
      {/* Overview Cards */}
      <div className="grid grid-cols-2 gap-3" id="stats-grid">
        <div className="bg-slate-50 border border-slate-100 rounded-2xl p-4 flex flex-col justify-between" id="stat-card-completion">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500">Day Progress</span>
            <CheckCircle className="w-4 h-4 text-emerald-500" />
          </div>
          <div>
            <span className="text-2xl font-bold text-slate-800">{completionRate}%</span>
            <p className="text-[10px] text-slate-400 mt-1">
              {completedTasks} of {totalTasks} tasks logged complete
            </p>
          </div>
          <div className="w-full bg-slate-200 h-1.5 rounded-full mt-2.5 overflow-hidden">
            <div
              className="bg-emerald-500 h-full rounded-full transition-all duration-500"
              style={{ width: `${completionRate}%` }}
            />
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-100 rounded-2xl p-4 flex flex-col justify-between" id="stat-card-focus">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500">Top Focus Area</span>
            <TrendingUp className="w-4 h-4 text-indigo-500" />
          </div>
          <div>
            <span className="text-sm font-bold text-slate-800 line-clamp-1">
              {topCategory === "None" ? "No Tasks Yet" : topCategory}
            </span>
            <p className="text-[10px] text-slate-400 mt-1">
              {topCategory === "None" ? "Create a task to build focus stats!" : `Allocated ${maxCatCount} session blocks`}
            </p>
          </div>
          <div className="flex mt-2.5 items-center gap-1 text-[10px] text-indigo-600 font-semibold bg-indigo-50 px-2 py-0.5 rounded-md w-fit">
            <ThumbsUp className="w-3 h-3" />
            <span>Structured Goal</span>
          </div>
        </div>
      </div>

      {/* Distraction logs */}
      <div className="bg-white/80 border border-slate-100 rounded-2xl p-4 shadow-xs" id="distractions-analysis">
        <h4 className="text-xs font-bold text-slate-700 flex items-center gap-1.5 mb-3">
          <AlertOctagon className="w-4 h-4 text-rose-500" />
          <span>Wasted Time Category Triggers</span>
        </h4>

        {distractionList.length === 0 ? (
          <div className="text-center py-4 bg-slate-50/50 rounded-xl border border-dashed border-slate-200" id="empty-distractions">
            <HelpCircle className="w-6 h-6 text-slate-300 mx-auto mb-1" />
            <p className="text-[11px] text-slate-400 font-medium">No recorded distractions today!</p>
            <p className="text-[9px] text-slate-400 mt-0.5 px-3">
              If any target finishes past its time without completion, specify the reason in the prompt.
            </p>
          </div>
        ) : (
          <div className="space-y-2" id="distractions-list">
            {distractionList.map((item, idx) => (
              <div key={idx} className="flex items-center justify-between text-xs bg-slate-50 p-2 rounded-xl border border-slate-100">
                <span className="font-semibold text-slate-700">{item.label}</span>
                <span className="text-[10px] bg-rose-50 text-rose-600 font-bold px-2 py-0.5 rounded-full border border-rose-100">
                  {item.count} {item.count === 1 ? "time" : "times"}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
