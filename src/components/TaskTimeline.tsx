import { CheckCircle2, Clock, Trash2, ShieldAlert, BookOpen, AlertOctagon, HelpCircle, Calendar } from "lucide-react";
import { TaskItem, CategoryType } from "../types";

interface TaskTimelineProps {
  tasks: TaskItem[];
  currentTime: string; // "HH:MM"
  onToggleComplete: (id: string, completed: boolean) => void;
  onUpdateReason: (id: string, reason: string, wastedTimeCategory?: string) => void;
  onDeleteTask: (id: string) => void;
  onExportTask?: (task: TaskItem) => void;
}

const CATEGORY_ICONS: Record<CategoryType, string> = {
  "Work": "💼",
  "Study": "📚",
  "Exercise": "🏃‍♂️",
  "Health & Sleep": "💤",
  "Leisure & Rest": "🍦",
  "Chores & Errands": "🧹",
  "Social & Family": "👪",
  "Other": "✨",
};

const WASTED_CATEGORIES = [
  { id: "Social Media", label: "📱 Social Media / Feeds" },
  { id: "Procrastination", label: "⏳ Procrastination / Delaying" },
  { id: "Oversleeping", label: "🛌 Oversleeping / Tiredness" },
  { id: "Interruption", label: "🗣️ Interruptions / Errands" },
  { id: "Video Games", label: "🎮 Gaming / Screen Binging" },
  { id: "Took Longer", label: "⏱️ Task took longer than planned" },
  { id: "Lacking Energy", label: "🥱 Low Motivation / Brain Fog" },
  { id: "Emergency", label: "🚨 Urgent / Personal Emergency" },
];

export default function TaskTimeline({
  tasks,
  currentTime,
  onToggleComplete,
  onUpdateReason,
  onDeleteTask,
  onExportTask,
}: TaskTimelineProps) {
  // Convert "HH:MM" to minutes for relative comparison
  const timeToMinutes = (t: string) => {
    const [h, m] = t.split(":").map(Number);
    return h * 60 + m;
  };

  const currentMins = timeToMinutes(currentTime);

  const isCurrentTask = (task: TaskItem) => {
    const startMins = timeToMinutes(task.startTime);
    const endMins = timeToMinutes(task.endTime);
    return currentMins >= startMins && currentMins <= endMins;
  };

  const isPastTaskOfToday = (task: TaskItem) => {
    const endMins = timeToMinutes(task.endTime);
    return currentMins > endMins;
  };

  if (tasks.length === 0) {
    return (
      <div className="bg-slate-50/50 rounded-2xl p-8 border-2 border-dashed border-slate-200 text-center" id="empty-timeline-state">
        <HelpCircle className="w-8 h-8 text-slate-300 mx-auto mb-2" />
        <p className="text-sm font-medium text-slate-500">Your agenda is blank.</p>
        <p className="text-xs text-slate-400 mt-1 max-w-xs mx-auto">
          Add scheduled tasks using tomorrow's form to start combating distractions today!
        </p>
      </div>
    );
  }

  return (
    <div className="relative pl-1 pr-1 space-y-4" id="tracker-agenda-list">
      {tasks.map((task) => {
        const active = isCurrentTask(task);
        const past = isPastTaskOfToday(task);
        const requiresReason = past && !task.completed;

        return (
          <div
            id={`task-card-${task.id}`}
            key={task.id}
            className={`relative rounded-2xl p-4 transition-all duration-300 border ${
              active
                ? "bg-indigo-50/90 border-indigo-200 shadow-sm ring-1 ring-indigo-100"
                : task.completed
                ? "bg-slate-50/70 border-slate-100 opacity-80"
                : requiresReason
                ? "bg-amber-50/80 border-amber-200 shadow-xs"
                : "bg-white border-slate-100"
            }`}
          >
            {/* Upper Badge & Action Header */}
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <span className="text-lg leading-none shrink-0" title={task.category}>
                  {CATEGORY_ICONS[task.category]}
                </span>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  {task.category}
                </span>

                <span
                  className={`text-[8px] font-bold uppercase px-1.5 py-0.5 rounded-full ${
                    task.priority === "high"
                      ? "bg-rose-50 text-rose-600 border border-rose-100"
                      : task.priority === "medium"
                      ? "bg-amber-50 text-amber-600 border border-amber-100"
                      : "bg-emerald-50 text-emerald-600 border border-emerald-100"
                  }`}
                >
                  {task.priority} Priority
                </span>

                {active && (
                  <span className="flex items-center gap-1 bg-indigo-500/10 text-indigo-600 text-[9px] font-bold px-1.5 py-0.5 rounded-full animate-pulse border border-indigo-100">
                    <span className="w-1 h-1 rounded-full bg-indigo-600" />
                    IN PROGRESS
                  </span>
                )}
                {past && !task.completed && (
                  <span className="flex items-center gap-1 bg-amber-500/10 text-amber-700 text-[9px] font-bold px-1.5 py-0.5 rounded-full border border-amber-100">
                    <ShieldAlert className="w-2.5 h-2.5" />
                    MISSED LIMIT
                  </span>
                )}
              </div>

              {/* Actions */}
              <div className="flex items-center gap-1">
                {onExportTask && (
                  <button
                    id={`export-gcal-btn-${task.id}`}
                    onClick={() => onExportTask(task)}
                    className="text-slate-400 hover:text-indigo-600 p-1 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                    title="Export to Google Calendar"
                  >
                    <Calendar className="w-3.5 h-3.5 text-indigo-500" />
                  </button>
                )}
                <button
                  id={`delete-btn-${task.id}`}
                  onClick={() => onDeleteTask(task.id)}
                  className="text-slate-400 hover:text-rose-500 p-1 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                  title="Remove task"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Title & Timing Content Row */}
            <div className="flex items-start gap-3">
              {/* Checkmark Circle Button */}
              <button
                id={`toggle-complete-btn-${task.id}`}
                onClick={() => onToggleComplete(task.id, !task.completed)}
                className={`mt-0.5 shrink-0 transition-all rounded-full p-0.5 cursor-pointer ${
                  task.completed
                    ? "text-emerald-500 hover:scale-105"
                    : "text-slate-300 hover:text-slate-500 hover:scale-105 h-6 w-6 rounded-full border border-slate-300 flex items-center justify-center bg-white"
                }`}
              >
                {task.completed ? (
                  <CheckCircle2 className="w-6 h-6 fill-emerald-50" />
                ) : (
                  <div className="w-2.5 h-2.5 rounded-full bg-slate-300" />
                )}
              </button>

              <div className="flex-1 min-w-0">
                <h4
                  className={`text-sm font-semibold text-slate-800 break-words leading-snug ${
                    task.completed ? "line-through text-slate-400" : ""
                  }`}
                >
                  {task.title}
                </h4>

                <div className="flex items-center gap-2 mt-1 text-xs text-slate-400">
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {task.startTime} - {task.endTime}
                  </span>
                </div>

                {task.notes && (
                  <div className="mt-1 text-xs text-slate-500 italic bg-slate-50/50 p-1.5 rounded-lg border border-slate-100/50 flex gap-1 items-start">
                    <BookOpen className="w-3 h-3 shrink-0 mt-0.5 text-slate-400" />
                    <span>{task.notes}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Time Distraction Reason Section (Conditional warning for incomplete past tasks) */}
            {requiresReason && (
              <div className="mt-3 pt-3 border-t border-amber-200/50 bg-amber-500/5 rounded-xl p-2.5" id={`missing-reason-prompt-${task.id}`}>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-700 mb-2">
                  <AlertOctagon className="w-4 h-4 shrink-0 text-amber-600" />
                  <span>Time boundary passed. Why was this task skipped or incomplete?</span>
                </div>

                <div className="space-y-2">
                  <div>
                    <label className="block text-[10px] font-medium text-amber-800 mb-0.5">Primary Distraction/Reason:</label>
                    <select
                      id={`reason-category-select-${task.id}`}
                      value={task.wastedTimeCategory || ""}
                      onChange={(e) => onUpdateReason(task.id, task.reason || "", e.target.value)}
                      className="w-full text-xs px-2.5 py-1.5 rounded-lg bg-white border border-amber-200 focus:outline-none focus:border-amber-500 text-slate-800 cursor-pointer shadow-xs"
                    >
                      <option value="">-- Choose Distraction Type --</option>
                      {WASTED_CATEGORIES.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <input
                      id={`reason-text-input-${task.id}`}
                      type="text"
                      placeholder="e.g., Spent 30 mins scrolling YouTube, overran other work..."
                      value={task.reason || ""}
                      onChange={(e) => onUpdateReason(task.id, e.target.value, task.wastedTimeCategory)}
                      className="w-full text-xs px-2.5 py-1.5 rounded-lg bg-white border border-amber-200 focus:outline-none focus:border-amber-500 text-slate-700 placeholder:text-slate-400 shadow-xs"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Display Locked Incompleteness Log Details */}
            {task.completed === false && task.reason && !requiresReason && (
              <div className="mt-2.5 p-2 bg-rose-50/50 border border-rose-100 rounded-xl text-xs text-rose-700">
                <span className="font-semibold text-[10px] uppercase block tracking-wider text-rose-500 mb-0.5">Logged Distraction</span>
                <span className="font-medium text-[11px] block text-rose-800">
                  [{WASTED_CATEGORIES.find(wc => wc.id === task.wastedTimeCategory)?.label || "Other"}]
                </span>
                "{task.reason}"
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
