import { useState, FormEvent, useEffect } from "react";
import { Plus, Clock, Tag, AlertCircle, Sparkles, Calendar } from "lucide-react";
import { TaskItem, CategoryType, PriorityType } from "../types";

interface TaskFormProps {
  onAddTask: (task: Omit<TaskItem, "id" | "completed">) => void;
  defaultNextHour: string;
  defaultDate?: string;
}

export default function TaskForm({ onAddTask, defaultNextHour, defaultDate }: TaskFormProps) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<CategoryType>("Work");
  const [priority, setPriority] = useState<PriorityType>("high");
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("10:00");
  const [date, setDate] = useState(() => {
    if (defaultDate) return defaultDate;
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  });
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (defaultDate) {
      setDate(defaultDate);
    }
  }, [defaultDate]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError("Please write down what you plan to do.");
      return;
    }

    if (!date) {
      setError("Please select a date for this task.");
      return;
    }

    // Basic time validation
    const [startH, startM] = startTime.split(":").map(Number);
    const [endH, endM] = endTime.split(":").map(Number);
    const startMins = startH * 60 + startM;
    const endMins = endH * 60 + endM;

    if (endMins <= startMins) {
      setError("The end time must be after the start time.");
      return;
    }

    setError("");
    onAddTask({
      title: title.trim(),
      category,
      priority,
      startTime,
      endTime,
      date,
      notes: notes.trim(),
    });

    // Reset some fields
    setTitle("");
    setNotes("");
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white/80 backdrop-blur-md rounded-2xl p-5 border border-slate-100 shadow-sm" id="schedule-creation-form">
      <div className="flex items-center gap-2 mb-4">
        <div className="p-1.5 rounded-lg bg-indigo-500/10 text-indigo-600">
          <Sparkles className="w-5 h-5" />
        </div>
        <div>
          <h3 className="font-semibold text-slate-800 text-sm">Schedule a Task</h3>
          <p className="text-xs text-slate-400">Lock in tomorrow's priorities or today's hours</p>
        </div>
      </div>

      {error && (
        <div className="mb-4 p-3 bg-rose-50/75 border border-rose-100 rounded-xl text-xs text-rose-600 flex items-center gap-2" id="form-error">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="space-y-4">
        {/* Title */}
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">What is the task?</label>
          <input
            id="task-title-input"
            type="text"
            placeholder="e.g., Deep Work Session, Reading, Gym"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full text-sm px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:border-indigo-500 text-slate-800 placeholder:text-slate-400 transition-colors"
          />
        </div>

        {/* Date Selector */}
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">Target Date</label>
          <div className="relative">
            <Calendar className="w-3.5 h-3.5 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              id="task-date-input"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full text-xs pl-10 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:border-indigo-500 text-slate-800 cursor-pointer"
            />
          </div>
        </div>

        {/* Time Picks */}
        <div className="grid grid-cols-2 gap-3" id="time-picker-grid">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Start Time</label>
            <div className="relative">
              <Clock className="w-3.5 h-3.5 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                id="task-start-time"
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full text-xs pl-10 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:border-indigo-500 text-slate-800 cursor-pointer"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">End Time</label>
            <div className="relative">
              <Clock className="w-3.5 h-3.5 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                id="task-end-time"
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full text-xs pl-10 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:border-indigo-500 text-slate-800 cursor-pointer"
              />
            </div>
          </div>
        </div>

        {/* Category & Priority */}
        <div className="grid grid-cols-2 gap-3" id="meta-selection-grid">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Category</label>
            <div className="relative">
              <Tag className="w-3.5 h-3.5 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <select
                id="task-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as CategoryType)}
                className="w-full text-xs pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:border-indigo-500 text-slate-800 cursor-pointer appearance-none"
              >
                <option value="Work">💼 Work </option>
                <option value="Study">📚 Study</option>
                <option value="Exercise">🏃‍♂️ Exercise</option>
                <option value="Health & Sleep">💤 Health/Sleep</option>
                <option value="Leisure & Rest">🍦 Leisure/Rest</option>
                <option value="Chores & Errands">🧹 Chores</option>
                <option value="Social & Family">👪 Social</option>
                <option value="Other">✨ Other</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Priority</label>
            <div className="flex gap-1.5 p-1 bg-slate-50 border border-slate-200 rounded-xl">
              {(["high", "medium", "low"] as PriorityType[]).map((p) => (
                <button
                  id={`priority-btn-${p}`}
                  type="button"
                  key={p}
                  onClick={() => setPriority(p)}
                  className={`flex-1 text-[10px] py-1 rounded-lg font-medium transition-colors ${
                    priority === p
                      ? p === "high"
                        ? "bg-rose-500 text-white shadow-sm"
                        : p === "medium"
                        ? "bg-amber-500 text-white shadow-sm"
                        : "bg-emerald-500 text-white shadow-sm"
                      : "text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {p.charAt(0).toUpperCase() + p.slice(1)}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Notes */}
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">Goal/Expectation (Optional)</label>
          <textarea
            id="task-notes"
            placeholder="e.g., Focus on writing initial draft. Do not check phone."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            className="w-full text-xs px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:border-indigo-500 text-slate-800 placeholder:text-slate-400 transition-colors resize-none"
          />
        </div>

        {/* Action button */}
        <button
          id="submit-task-btn"
          type="submit"
          className="w-full flex items-center justify-center gap-1.5 py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs rounded-xl shadow-sm transition-all focus:ring-2 focus:ring-indigo-500/20 active:scale-95 cursor-pointer mt-1"
        >
          <Plus className="w-4 h-4" />
          <span>Add Task to Schedule</span>
        </button>
      </div>
    </form>
  );
}
