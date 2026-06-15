import { useState, useEffect, useRef, useMemo } from "react";
import {
  Clock,
  Sparkles,
  Calendar,
  Moon,
  Volume2,
  VolumeX,
  Bell,
  BellOff,
  Award,
  BookOpen,
  Info,
  BrainCircuit,
  RefreshCw,
  AlertTriangle,
  History,
  TrendingUp,
  X,
  CheckCircle,
  Clock8,
  LogOut,
  CalendarDays
} from "lucide-react";
import { TaskItem, NotificationAlert, DayReview, CategoryType, PriorityType } from "./types";
import { playNotificationChime } from "./components/SoundUtility";
import TaskForm from "./components/TaskForm";
import TaskTimeline from "./components/TaskTimeline";
import StatsDashboard from "./components/StatsDashboard";
import { initAuth, googleSignIn, logout, getAccessToken } from "./lib/firebaseAuth";
import { User } from "firebase/auth";
import { 
  subscribeToUserTasks, 
  subscribeToUserAlerts, 
  saveUserTask, 
  deleteUserTask, 
  batchSaveUserTasks, 
  saveUserAlert, 
  deleteUserAlert, 
  clearUserAlerts 
} from "./lib/firestoreService";

const getLocalDateString = (d: Date = new Date()) => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export default function App() {
  // --- Google Calendar & Auth States ---
  const [user, setUser] = useState<User | null>(null);
  const [userToken, setUserToken] = useState<string | null>(null);
  const [needsAuth, setNeedsAuth] = useState<boolean>(true);
  const [calendarLoading, setCalendarLoading] = useState<boolean>(false);
  const [isLoggingIn, setIsLoggingIn] = useState<boolean>(false);
  const [selectedDate, setSelectedDate] = useState<string>(getLocalDateString());
  
  // Custom non-alert popups and confirmation modals
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" | "info" } | null>(null);
  const [gcalConfirmation, setGcalConfirmation] = useState<{
    type: "import" | "export-single" | "export-bulk";
    title: string;
    message: string;
    payload?: any;
  } | null>(null);

  useEffect(() => {
    const unsubscribe = initAuth(
      async (authenticatedUser, token) => {
        setUser(authenticatedUser);
        setUserToken(token);
        setNeedsAuth(false);
      },
      () => {
        setUser(null);
        setUserToken(null);
        setNeedsAuth(true);
      }
    );
    return () => unsubscribe();
  }, []);

  const showToast = (message: string, type: "success" | "error" | "info" = "info") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  // --- Persistent Local States ---
  const [tasks, setTasks] = useState<TaskItem[]>(() => {
    try {
      const saved = localStorage.getItem("schedule_tracker_tasks");
      if (saved) {
        const parsed: any[] = JSON.parse(saved);
        return parsed.map((t) => ({
          ...t,
          date: t.date || getLocalDateString()
        }));
      }
    } catch (e) {
      console.error("Failed to parse tasks", e);
    }
    const todayStr = getLocalDateString();
    return [
      {
        id: "1",
        title: "Daily Morning Workout & Hydrate",
        startTime: "07:30",
        endTime: "08:15",
        completed: false,
        priority: "medium",
        category: "Exercise",
        date: todayStr,
        notes: "Uplift stamina, do not skip. Drink 1L water."
      },
      {
        id: "2",
        title: "Block: Core High Priority Assignment Work",
        startTime: "09:00",
        endTime: "11:30",
        completed: false,
        priority: "high",
        category: "Work",
        date: todayStr,
        notes: "Keep browser tabs minimized. Absolutely zero social media."
      },
      {
        id: "3",
        title: "Read 10 Pages of Self Improvement",
        startTime: "13:00",
        endTime: "13:30",
        completed: false,
        priority: "low",
        category: "Study",
        date: todayStr,
        notes: "Offline paper reading."
      },
      {
        id: "4",
        title: "Review Day Plan",
        startTime: "21:30",
        endTime: "22:00",
        completed: false,
        priority: "medium",
        category: "Health & Sleep",
        date: todayStr,
        notes: "Review completion status of scheduled items."
      }
    ];
  });

  const [alerts, setAlerts] = useState<NotificationAlert[]>(() => {
    try {
      const saved = localStorage.getItem("schedule_tracker_alerts");
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return [
      {
        id: "system-init",
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        title: "Tracker Online",
        message: "Your schedule engine is running offline. Keep app open for timely beeps!",
        type: "system",
        read: false
      }
    ];
  });

  const [soundOn, setSoundOn] = useState<boolean>(() => {
    const saved = localStorage.getItem("schedule_tracker_sound");
    return saved !== "false";
  });

  const [browserNotificationsOn, setBrowserNotificationsOn] = useState<boolean>(() => {
    const saved = localStorage.getItem("schedule_tracker_browser_notifications");
    if (typeof window !== "undefined" && "Notification" in window) {
      return saved === "true" && Notification.permission === "granted";
    }
    return false;
  });

  const [activeTab, setActiveTab] = useState<"agenda" | "stats" | "ledger">("agenda");
  
  // Real-time tracking + optional simulated custom timezone/warp
  const [simulatedTime, setSimulatedTime] = useState<string>("");
  const [isWarpMode, setIsWarpMode] = useState<boolean>(false);
  const [actualTimeStr, setActualTimeStr] = useState<string>("");

  // Bedtime Coach states
  const [bedtimeNotes, setBedtimeNotes] = useState<string>(() => {
    return localStorage.getItem("schedule_tracker_reviewer") || "";
  });

  const [aiReport, setAiReport] = useState<DayReview | null>(() => {
    try {
      const saved = localStorage.getItem("schedule_tracker_ai_report");
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return null;
  });

  const [loadingAi, setLoadingAi] = useState<boolean>(false);
  const [aiError, setAiError] = useState<string>("");

  // --- Synchronizers ---
  useEffect(() => {
    localStorage.setItem("schedule_tracker_tasks", JSON.stringify(tasks));
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => t.date === selectedDate);
  }, [tasks, selectedDate]);

  useEffect(() => {
    localStorage.setItem("schedule_tracker_alerts", JSON.stringify(alerts));
  }, [alerts]);

  useEffect(() => {
    localStorage.setItem("schedule_tracker_sound", JSON.stringify(soundOn));
  }, [soundOn]);

  useEffect(() => {
    localStorage.setItem("schedule_tracker_browser_notifications", JSON.stringify(browserNotificationsOn));
  }, [browserNotificationsOn]);

  useEffect(() => {
    localStorage.setItem("schedule_tracker_reviewer", bedtimeNotes);
  }, [bedtimeNotes]);

  useEffect(() => {
    if (aiReport) {
      localStorage.setItem("schedule_tracker_ai_report", JSON.stringify(aiReport));
    } else {
      localStorage.removeItem("schedule_tracker_ai_report");
    }
  }, [aiReport]);

  // Deep comparison utilities to prevent infinite subscription sync loops
  const tasksAreEqual = (a: TaskItem[], b: TaskItem[]) => {
    if (a.length !== b.length) return false;
    return a.every((taskA) => {
      const taskB = b.find(t => t.id === taskA.id);
      if (!taskB) return false;
      return taskA.completed === taskB.completed &&
             taskA.title === taskB.title &&
             taskA.startTime === taskB.startTime &&
             taskA.endTime === taskB.endTime &&
             taskA.category === taskB.category &&
             taskA.priority === taskB.priority &&
             taskA.date === taskB.date &&
             taskA.reason === taskB.reason &&
             taskA.notes === taskB.notes &&
             taskA.wastedTimeCategory === taskB.wastedTimeCategory &&
             taskA.isNotifiedStart === taskB.isNotifiedStart &&
             taskA.isNotifiedEnd === taskB.isNotifiedEnd;
    });
  };

  const alertsAreEqual = (a: NotificationAlert[], b: NotificationAlert[]) => {
    if (a.length !== b.length) return false;
    return a.every((alertA) => {
      const alertB = b.find(al => al.id === alertA.id);
      if (!alertB) return false;
      return alertA.timestamp === alertB.timestamp &&
             alertA.title === alertB.title &&
             alertA.message === alertB.message &&
             alertA.type === alertB.type &&
             alertA.read === alertB.read;
    });
  };

  // Auth-driven Firestore Synchronizer Subscriptions
  useEffect(() => {
    if (!user) return;

    // 1. Listen to real-time changes in Firestore tasks
    const unsubscribeTasks = subscribeToUserTasks(user.uid, async (remoteTasks) => {
      if (remoteTasks.length === 0) {
        // Safe bootstrapping: push any dry local tasks to Firestore
        const saved = localStorage.getItem("schedule_tracker_tasks");
        if (saved) {
          try {
            const parsed = JSON.parse(saved);
            if (parsed.length > 0) {
              await batchSaveUserTasks(user.uid, parsed);
              return;
            }
          } catch (e) {
            console.error(e);
          }
        }
      }

      setTasks((currentTasks) => {
        if (!tasksAreEqual(currentTasks, remoteTasks)) {
          return remoteTasks.slice().sort((a, b) => a.startTime.localeCompare(b.startTime));
        }
        return currentTasks;
      });
    });

    // 2. Listen to real-time changes in Firestore alerts
    const unsubscribeAlerts = subscribeToUserAlerts(user.uid, async (remoteAlerts) => {
      if (remoteAlerts.length === 0) {
        // Safe bootstrapping: push local alerts to Firestore
        const saved = localStorage.getItem("schedule_tracker_alerts");
        if (saved) {
          try {
            const parsed = JSON.parse(saved);
            if (parsed.length > 0) {
              for (const alertItem of parsed) {
                await saveUserAlert(user.uid, alertItem);
              }
              return;
            }
          } catch (e) {
            console.error(e);
          }
        }
      }

      setAlerts((currentAlerts) => {
        if (!alertsAreEqual(currentAlerts, remoteAlerts)) {
          return remoteAlerts;
        }
        return currentAlerts;
      });
    });

    return () => {
      unsubscribeTasks();
      unsubscribeAlerts();
    };
  }, [user]);

  // Keep actual computer time in synchronization
  useEffect(() => {
    const clockInterval = setInterval(() => {
      const now = new Date();
      const hStr = String(now.getHours()).padStart(2, "0");
      const mStr = String(now.getMinutes()).padStart(2, "0");
      setActualTimeStr(`${hStr}:${mStr}`);
    }, 1000);

    const now = new Date();
    const hStr = String(now.getHours()).padStart(2, "0");
    const mStr = String(now.getMinutes()).padStart(2, "0");
    setActualTimeStr(`${hStr}:${mStr}`);

    return () => clearInterval(clockInterval);
  }, []);

  // Compute effective working clock time string depending on warps
  const effectiveTime = useMemo(() => {
    if (isWarpMode && simulatedTime) {
      return simulatedTime;
    }
    return actualTimeStr || "12:00";
  }, [isWarpMode, simulatedTime, actualTimeStr]);

  // Timely Alarm & Notification triggering loop (compares effectiveTime every single minute)
  const lastCheckedMinute = useRef<string>("");

  useEffect(() => {
    if (!effectiveTime) return;
    if (effectiveTime === lastCheckedMinute.current) return;
    lastCheckedMinute.current = effectiveTime;

    const todayStr = getLocalDateString();
    let changed = false;
    const newAlerts: NotificationAlert[] = [];
    const tasksToSaveInFirestore: TaskItem[] = [];

    const updatedTasks = tasks.map((task) => {
      const mutableTask = { ...task };

      // Match Start Bound (only if task date is today!)
      if (task.date === todayStr && task.startTime === effectiveTime && !task.isNotifiedStart) {
        mutableTask.isNotifiedStart = true;
        changed = true;
        
        const alertId = `start-${task.id}-${Date.now()}`;
        const alertObj: NotificationAlert = {
          id: alertId,
          timestamp: effectiveTime,
          title: "🕒 Time to Begin task!",
          message: `Your scheduled task "${task.title}" is starting now. Avoid distractions!`,
          type: "start",
          read: false
        };
        newAlerts.push(alertObj);
        tasksToSaveInFirestore.push(mutableTask);

        if (soundOn) {
          playNotificationChime("start");
        }

        if (browserNotificationsOn && typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
          try {
            new Notification("🕒 Time to Begin Task!", {
              body: `Your scheduled task "${task.title}" is starting now. Avoid distractions!`,
            });
          } catch (err) {
            console.error("HTML5 notification error", err);
          }
        }
      }

      // Match End Bound (only if task date is today!)
      if (task.date === todayStr && task.endTime === effectiveTime && !task.isNotifiedEnd) {
        mutableTask.isNotifiedEnd = true;
        changed = true;

        const alertId = `end-${task.id}-${Date.now()}`;
        const alertObj: NotificationAlert = {
          id: alertId,
          timestamp: effectiveTime,
          title: "⌛ Schedule Boundary Reached",
          message: `Planned limit for "${task.title}" ended. Mark it complete or log why it was not finished!`,
          type: "end",
          read: false
        };
        newAlerts.push(alertObj);
        tasksToSaveInFirestore.push(mutableTask);

        if (soundOn) {
          playNotificationChime("end");
        }

        if (browserNotificationsOn && typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
          try {
            new Notification("⌛ Schedule Boundary Reached", {
              body: `Planned limit for "${task.title}" ended. Mark it complete or log why it was not finished!`,
            });
          } catch (err) {
            console.error("HTML5 notification error", err);
          }
        }
      }

      return mutableTask;
    });

    if (changed) {
      setTasks(updatedTasks);
      if (newAlerts.length > 0) {
        setAlerts((prev) => [...newAlerts, ...prev]);
      }

      // Write-through to Firebase for atomic, timely alarm flags & notification states
      if (user) {
        tasksToSaveInFirestore.forEach((t) => {
          saveUserTask(user.uid, t).catch(() => {});
        });
        newAlerts.forEach((a) => {
          saveUserAlert(user.uid, a).catch(() => {});
        });
      }
    }
  }, [effectiveTime, soundOn, tasks, user, browserNotificationsOn]);

  // --- Handlers ---
  const handleToggleBrowserNotifications = async () => {
    if (!browserNotificationsOn) {
      if (typeof window !== "undefined" && "Notification" in window) {
        try {
          const permission = await Notification.requestPermission();
          if (permission === "granted") {
            setBrowserNotificationsOn(true);
            showToast("System notifications are now enabled!", "success");
            try {
              new Notification("Notifications Enabled!", {
                body: "You'll now receive desktop alerts when scheduled block limits are reached.",
              });
            } catch (e) {
              console.error(e);
            }
            if (soundOn) {
              playNotificationChime("alert");
            }
          } else {
            setBrowserNotificationsOn(false);
            showToast("Notification permission was denied. Please enable them in browser settings.", "error");
          }
        } catch (err) {
          console.error("Error requesting notifications permission:", err);
          showToast("Could not request notification permissions.", "error");
        }
      } else {
        showToast("Browser notifications are not supported on this device/browser.", "error");
      }
    } else {
      setBrowserNotificationsOn(false);
      showToast("System notifications have been disabled.", "info");
      if (soundOn) {
        playNotificationChime("alert");
      }
    }
  };

  // --- Google Calendar Actions ---
  const handleGoogleLogin = async () => {
    setIsLoggingIn(true);
    try {
      const result = await googleSignIn();
      if (result) {
        setUser(result.user);
        setUserToken(result.accessToken);
        setNeedsAuth(false);
        showToast("Successfully signed in with Google!", "success");
      }
    } catch (err: any) {
      console.error("Login failed:", err);
      showToast(`Login failed: ${err.message || "Unknown error"}`, "error");
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleGoogleLogout = async () => {
    try {
      await logout();
      setUser(null);
      setUserToken(null);
      setNeedsAuth(true);
      showToast("Signed out successfully.", "info");
    } catch (err: any) {
      console.error("Logout failed:", err);
      showToast("Logout failed.", "error");
    }
  };

  // Helper to categorize tasks parsed from Google Calendar summaries
  const autoCategorize = (title: string): CategoryType => {
    const t = title.toLowerCase();
    if (t.includes("workout") || t.includes("gym") || t.includes("run") || t.includes("exercise") || t.includes("sport") || t.includes("soccer") || t.includes("swim")) {
      return "Exercise";
    }
    if (t.includes("sleep") || t.includes("rest") || t.includes("bed") || t.includes("nap") || t.includes("relax")) {
      return "Health & Sleep";
    }
    if (t.includes("lunch") || t.includes("dinner") || t.includes("breakfast") || t.includes("eat") || t.includes("coffee") || t.includes("hangout") || t.includes("party") || t.includes("family") || t.includes("friend") || t.includes("meet up") || t.includes("date")) {
      return "Social & Family";
    }
    if (t.includes("study") || t.includes("read") || t.includes("lecture") || t.includes("class") || t.includes("book") || t.includes("course") || t.includes("learn") || t.includes("exam")) {
      return "Study";
    }
    if (t.includes("clean") || t.includes("chore") || t.includes("wash") || t.includes("shop") || t.includes("supermarket") || t.includes("grocer") || t.includes("errand") || t.includes("laundry") || t.includes("buy")) {
      return "Chores & Errands";
    }
    if (t.includes("play") || t.includes("game") || t.includes("movie") || t.includes("show") || t.includes("tv") || t.includes("fun") || t.includes("gaming") || t.includes("concert")) {
      return "Leisure & Rest";
    }
    return "Work";
  };

  const initiateImportCalendarEvents = async () => {
    setCalendarLoading(true);
    try {
      const token = userToken || (await getAccessToken());
      if (!token) {
        showToast("Please sign in to Google to query calendar.", "error");
        setNeedsAuth(true);
        setCalendarLoading(false);
        return;
      }

      // Fetch dynamic selected date's primary events
      const targetDateStr = selectedDate || getLocalDateString();
      const timeMin = new Date(`${targetDateStr}T00:00:00`).toISOString();
      const timeMax = new Date(`${targetDateStr}T23:59:59`).toISOString();

      const url = `https://www.googleapis.com/calendar/v3/calendars/primary/events?timeMin=${encodeURIComponent(timeMin)}&timeMax=${encodeURIComponent(timeMax)}&singleEvents=true&orderBy=startTime`;
      
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (!res.ok) {
        const errDetails = await res.json();
        throw new Error(errDetails?.error?.message || "Failed to fetch calendar events.");
      }

      const data = await res.json();
      const events = data.items || [];

      // Map calendar events into TaskItem format
      const importedTasks: TaskItem[] = [];
      events.forEach((event: any) => {
        const startDT = event.start?.dateTime;
        const endDT = event.end?.dateTime;
        
        // Skip all-day events (which only have start.date) to ensure clean scheduling alignment in timeline
        if (!startDT) return;

        const start = new Date(startDT);
        const end = new Date(endDT || start.getTime() + 60 * 60 * 1000);

        const startTimeStr = `${String(start.getHours()).padStart(2, "0")}:${String(start.getMinutes()).padStart(2, "0")}`;
        const endTimeStr = `${String(end.getHours()).padStart(2, "0")}:${String(end.getMinutes()).padStart(2, "0")}`;

        // Check if conflict or duplicate currently exists in tasks
        const isDuplicate = tasks.some(
          (t) => t.title.toLowerCase() === event.summary?.toLowerCase() && t.startTime === startTimeStr && t.date === targetDateStr
        );

        if (!isDuplicate) {
          importedTasks.push({
            id: `gcal-${event.id}`,
            title: event.summary || "Untitled Calendar Event",
            startTime: startTimeStr,
            endTime: endTimeStr,
            completed: false,
            priority: event.summary?.toLowerCase().includes("urgent") || event.summary?.toLowerCase().includes("important") ? "high" : "medium",
            category: autoCategorize(event.summary || ""),
            date: targetDateStr,
            notes: event.description || "Imported event from your Google Calendar."
          });
        }
      });

      if (importedTasks.length === 0) {
        showToast(`No new time-bounded calendar events found for ${targetDateStr}.`, "info");
      } else {
        setGcalConfirmation({
          type: "import",
          title: "Import Google Calendar Events",
          message: `We found ${importedTasks.length} event(s) scheduled for ${targetDateStr} on Google Calendar. Would you like to merge them directly into your focus schedule?`,
          payload: importedTasks
        });
      }
    } catch (err: any) {
      console.error(err);
      showToast(err.message || "Could not query external Google Calendar.", "error");
    } finally {
      setCalendarLoading(false);
    }
  };

  const handleConfirmImport = () => {
    if (!gcalConfirmation || gcalConfirmation.type !== "import" || !gcalConfirmation.payload) return;
    const itemsToImport = gcalConfirmation.payload as TaskItem[];
    setTasks((prev) => {
      const merged = [...prev, ...itemsToImport];
      // Sort chronologically by start time
      return merged.sort((a, b) => a.startTime.localeCompare(b.startTime));
    });

    if (user) {
      batchSaveUserTasks(user.uid, itemsToImport).catch((err) => {
        console.error("Failed to sync imported tasks to Firebase", err);
      });
    }

    showToast(`Successfully imported ${itemsToImport.length} events as scheduled blocks!`, "success");
    setGcalConfirmation(null);
    if (soundOn) {
      playNotificationChime("alert");
    }
  };

  // Single task export triggers confirmation modal
  const handleExportTask = (task: TaskItem) => {
    setGcalConfirmation({
      type: "export-single",
      title: "Export Focus Block to Calendar",
      message: `Would you like to write "${task.title}" (${task.startTime} - ${task.endTime}) to your primary Google Calendar as a calendar event?`,
      payload: task
    });
  };

  const handleConfirmExportSingle = async () => {
    if (!gcalConfirmation || gcalConfirmation.type !== "export-single" || !gcalConfirmation.payload) return;
    const task = gcalConfirmation.payload as TaskItem;
    setGcalConfirmation(null);
    setCalendarLoading(true);

    try {
      const token = userToken || (await getAccessToken());
      if (!token) {
        showToast("Authentication expired. Please sign in again.", "error");
        setNeedsAuth(true);
        return;
      }

      // Convert task's planned date combined with task's HH:MM into complete ISO DateTime
      const startISO = new Date(`${task.date || getLocalDateString()}T${task.startTime}:00`).toISOString();
      const endISO = new Date(`${task.date || getLocalDateString()}T${task.endTime}:00`).toISOString();

      const response = await fetch("https://www.googleapis.com/calendar/v3/calendars/primary/events", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          summary: task.title,
          description: `Priority: ${task.priority}\nCategory: ${task.category}\nNotes: ${task.notes || ""}\nSource: Daily Schedule Coach`,
          start: { dateTime: startISO },
          end: { dateTime: endISO }
        })
      });

      if (!response.ok) {
        throw new Error("API rejection on adding event.");
      }

      showToast(`Exported "${task.title}" to Google Calendar!`, "success");
      if (soundOn) {
        playNotificationChime("alert");
      }
    } catch (err: any) {
      console.error(err);
      showToast(err.message || "Failed to create Google Calendar event.", "error");
    } finally {
      setCalendarLoading(false);
    }
  };

  // Bulk schedule export
  const handleExportBulkSchedule = () => {
    if (tasks.length === 0) {
      showToast("There are no tasks to sync to your calendar.", "info");
      return;
    }
    setGcalConfirmation({
      type: "export-bulk",
      title: "Bulk Sync Focus Blocks to Calendar",
      message: `Would you like to export all ${tasks.length} tasks scheduled in your timeline directly to your Google Calendar?`,
      payload: tasks
    });
  };

  const handleConfirmExportBulk = async () => {
    if (!gcalConfirmation || gcalConfirmation.type !== "export-bulk" || !gcalConfirmation.payload) return;
    const tasksToExport = gcalConfirmation.payload as TaskItem[];
    setGcalConfirmation(null);
    setCalendarLoading(true);

    try {
      const token = userToken || (await getAccessToken());
      if (!token) {
        showToast("Authentication expired. Please sign in again.", "error");
        setNeedsAuth(true);
        return;
      }

      let count = 0;
      for (const task of tasksToExport) {
        const startISO = new Date(`${task.date || getLocalDateString()}T${task.startTime}:00`).toISOString();
        const endISO = new Date(`${task.date || getLocalDateString()}T${task.endTime}:00`).toISOString();

        const response = await fetch("https://www.googleapis.com/calendar/v3/calendars/primary/events", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            summary: task.title,
            description: `Priority: ${task.priority}\nCategory: ${task.category}\nNotes: ${task.notes || ""}\nSource: Daily Schedule Coach`,
            start: { dateTime: startISO },
            end: { dateTime: endISO }
          })
        });

        if (response.ok) {
          count++;
        }
      }

      showToast(`Successfully synced ${count} focus blocks to your calendar!`, "success");
      if (soundOn) {
        playNotificationChime("alert");
      }
    } catch (err: any) {
      console.error(err);
      showToast(err.message || "Failed bulk export sync.", "error");
    } finally {
      setCalendarLoading(false);
    }
  };

  const handleAddTask = (newTask: Omit<TaskItem, "id" | "completed">) => {
    const id = `task-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`;
    const task: TaskItem = {
      ...newTask,
      id,
      completed: false,
      isNotifiedStart: false,
      isNotifiedEnd: false
    };
    setTasks((prev) => [...prev, task].sort((a, b) => a.startTime.localeCompare(b.startTime)));

    if (user) {
      saveUserTask(user.uid, task).catch((err) => {
        console.error("Firebase sync failed", err);
      });
    }

    // Confirmation sound trigger
    if (soundOn) {
      playNotificationChime("alert");
    }
  };

  const handleToggleComplete = (id: string, completed: boolean) => {
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id === id) {
          const updated = { ...t, completed };
          if (user) {
            saveUserTask(user.uid, updated).catch((err) => {
              console.error("Firebase sync failed", err);
            });
          }
          return updated;
        }
        return t;
      })
    );
    if (soundOn && completed) {
      playNotificationChime("alert");
    }
  };

  const handleUpdateReason = (id: string, reason: string, wastedCategory?: string) => {
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id === id) {
          const updated = { ...t, reason, wastedTimeCategory: wastedCategory };
          if (user) {
            saveUserTask(user.uid, updated).catch((err) => {
              console.error("Firebase sync failed", err);
            });
          }
          return updated;
        }
        return t;
      })
    );
  };

  const handleDeleteTask = (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
    if (user) {
      deleteUserTask(user.uid, id).catch((err) => {
        console.error("Firebase sync failed", err);
      });
    }
  };

  const handleClearAlerts = () => {
    const alertIds = alerts.map((a) => a.id);
    setAlerts([]);
    if (user) {
      clearUserAlerts(user.uid, alertIds).catch((err) => {
        console.error("Firebase sync failed", err);
      });
    }
  };

  const handleDismissAlert = (id: string) => {
    setAlerts((prev) => prev.filter((item) => item.id !== id));
    if (user) {
      deleteUserAlert(user.uid, id).catch((err) => {
        console.error("Firebase sync failed", err);
      });
    }
  };

  // --- Gemini API Bedtime Review Analyser Call ---
  const handleSubmitReview = async () => {
    setLoadingAi(true);
    setAiError("");
    try {
      if (soundOn) {
        playNotificationChime("coach");
      }

      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          schedule: tasks,
          generalNotes: bedtimeNotes
        })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to parse analysis");
      }

      setAiReport({
        date: new Date().toISOString().substring(0, 10),
        overallNotes: bedtimeNotes,
        mainFocusSuccess: tasks.filter(t => t.priority === 'high').every(t => t.completed),
        aiScore: data.score,
        aiKeyBottleneck: data.keyBottleneck,
        aiAnalysisText: data.analysis,
        aiRecommendations: data.recommendations,
        isSubmitted: true
      });
    } catch (err: any) {
      console.error(err);
      setAiError(err.message || "Something went wrong query analyzing schedule. Try again.");
    } finally {
      setLoadingAi(false);
    }
  };

  const handleResetReview = () => {
    setAiReport(null);
    setBedtimeNotes("");
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col font-sans selection:bg-indigo-100 selection:text-indigo-900" id="applet-container">
      
      {/* Dynamic Upper Top Status Banner with Ambient Watch */}
      <header className="bg-white border-b border-slate-100 sticky top-0 z-20 shadow-xs px-4 py-3" id="main-header">
        <div className="max-w-md mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-indigo-500 to-indigo-600 flex items-center justify-center text-white shadow-sm shadow-indigo-200">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <span className="text-xs uppercase font-extrabold tracking-wider text-slate-400">Daily Track</span>
              <h1 className="text-sm font-black text-slate-800 leading-none">Schedule Coach</h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Realtime clock status */}
            <div className="flex items-center gap-1.5 bg-slate-100 px-2.5 py-1.5 rounded-xl border border-slate-200/50" id="ambient-clock-badge">
              <Clock className="w-3.5 h-3.5 text-indigo-500 animate-pulse" />
              <span className="text-xs font-mono font-bold text-slate-700 tracking-wide">
                {effectiveTime}
              </span>
            </div>

            {/* Permanent Desktop Notification Toggle */}
            <button
              id="desktop-notification-toggle-btn"
              onClick={handleToggleBrowserNotifications}
              className={`p-2 rounded-xl transition-all border outline-hidden ${
                browserNotificationsOn
                  ? "bg-emerald-50 border-emerald-100 text-emerald-600 shadow-xs shadow-emerald-50/50"
                  : "bg-slate-50 border-slate-200 text-slate-400"
              }`}
              title={browserNotificationsOn ? "Permanent Desktop Notifications Active" : "Enable Permanent Desktop Notifications"}
            >
              {browserNotificationsOn ? <Bell className="w-4 h-4 text-emerald-600 animate-bounce" /> : <BellOff className="w-4 h-4" />}
            </button>

            {/* Sound feedback Toggle */}
            <button
              id="sound-toggle-btn"
              onClick={() => {
                setSoundOn(!soundOn);
                playNotificationChime("alert");
              }}
              className={`p-2 rounded-xl transition-all border outline-hidden ${
                soundOn
                  ? "bg-indigo-50 border-indigo-100 text-indigo-600"
                  : "bg-slate-50 border-slate-200 text-slate-400"
              }`}
              title={soundOn ? "Mute Alarms" : "Unmute Alarms"}
            >
              {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Body */}
      <main className="flex-1 w-full max-w-md mx-auto px-4 py-4 space-y-4 pb-24">
        
        {/* Warp Controls to Allow Proactive Alarm testing */}
        <div className="bg-slate-100 rounded-2xl p-3 border border-slate-200/60 flex flex-col gap-2" id="time-testing-warp-panel">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
              <RefreshCw className={`w-3.5 h-3.5 text-indigo-500 ${isWarpMode ? "animate-spin" : ""}`} />
              Clock Settings & Simulator
            </span>
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] text-slate-400 font-medium">Simulation Mode:</span>
              <button
                id="toggle-warp-btn"
                onClick={() => {
                  setIsWarpMode(!isWarpMode);
                  if (!simulatedTime) {
                    setSimulatedTime(actualTimeStr || "12:00");
                  }
                }}
                className={`text-[9px] font-bold px-2 py-0.5 rounded-full transition-all ${
                  isWarpMode 
                    ? "bg-indigo-600 text-white" 
                    : "bg-slate-300 text-slate-600"
                }`}
              >
                {isWarpMode ? "ON" : "OFF"}
              </button>
            </div>
          </div>

          {isWarpMode && (
            <div className="flex items-center gap-2 mt-1" id="warp-inputs">
              <div className="flex-1 flex items-center gap-1 bg-white border border-slate-200 rounded-xl px-2.5 py-1">
                <Clock8 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <input
                  id="warp-time-picker"
                  type="time"
                  value={simulatedTime}
                  onChange={(e) => setSimulatedTime(e.target.value)}
                  className="w-full text-xs bg-transparent focus:outline-none text-slate-800 font-bold"
                />
              </div>
              <p className="text-[10px] text-slate-500 max-w-[200px]">
                Adjust time manually to instantly hear synthesized notification chimes at planned task start & end limits!
              </p>
            </div>
          )}

          {!isWarpMode && (
            <p className="text-[10px] text-slate-400">
              Synchronized to your local system clock in real-time. Keep browser active.
            </p>
          )}
        </div>

        {/* Live System Alerts Feed (Upward notification alert log) */}
        {alerts.length > 0 && (
          <div className="bg-slate-900 text-indigo-50 rounded-2xl p-4 shadow-md space-y-2.5 border border-slate-800" id="live-alerts-panel">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Bell className="w-4 h-4 text-amber-400 animate-bounce" />
                <span className="text-xs font-bold tracking-wider uppercase text-slate-300">Timely Notifications Feed ({alerts.length})</span>
              </div>
              <button
                id="clear-alerts-btn"
                onClick={handleClearAlerts}
                className="text-[10px] text-indigo-300 hover:text-white font-medium cursor-pointer"
              >
                Clear All
              </button>
            </div>

            <div className="max-h-36 overflow-y-auto space-y-2 divide-y divide-slate-800/80 pr-1 text-xs" id="alerts-scroller">
              {alerts.map((alert) => (
                <div
                  id={`alert-row-${alert.id}`}
                  key={alert.id}
                  className="pt-2 flex items-start justify-between gap-2"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] px-1 bg-slate-800 rounded font-semibold text-amber-300">
                        {alert.timestamp}
                      </span>
                      <span className="font-bold text-slate-200">{alert.title}</span>
                    </div>
                    <p className="text-slate-400 text-[11px] leading-snug">{alert.message}</p>
                  </div>
                  <button
                    id={`dismiss-alert-${alert.id}`}
                    onClick={() => handleDismissAlert(alert.id)}
                    className="text-slate-500 hover:text-slate-300 p-0.5"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Navigation Tabs for Easy Single View Division */}
        <div className="flex bg-slate-200/60 p-1 rounded-xl" id="tab-controls">
          <button
            id="tab-agenda-btn"
            onClick={() => setActiveTab("agenda")}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
              activeTab === "agenda"
                ? "bg-white text-indigo-600 shadow-xs"
                : "text-slate-500 hover:text-slate-700 hover:bg-slate-100"
            }`}
          >
            <Calendar className="w-3.5 h-3.5 text-indigo-500" />
            <span>Plan Focus Schedule</span>
          </button>
          
          <button
            id="tab-stats-btn"
            onClick={() => setActiveTab("stats")}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
              activeTab === "stats"
                ? "bg-white text-indigo-600 shadow-xs"
                : "text-slate-500 hover:text-slate-700 hover:bg-slate-100"
            }`}
          >
            <Award className="w-3.5 h-3.5 text-indigo-500" />
            <span>Wasted Time Stats</span>
          </button>

          <button
            id="tab-ledger-btn"
            onClick={() => setActiveTab("ledger")}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
              activeTab === "ledger"
                ? "bg-white text-indigo-600 shadow-xs"
                : "text-slate-500 hover:text-slate-700 hover:bg-slate-100"
            }`}
          >
            <History className="w-3.5 h-3.5 text-indigo-500" />
            <span>Schedule Ledger</span>
          </button>
        </div>

        {/* Dynamic Display Switch */}
        {activeTab === "agenda" && (
          <div className="space-y-4" id="agenda-section">
            {/* Active Planner Date Selector Card */}
            <div className="bg-white/95 border border-slate-100 rounded-2xl p-4 shadow-xs space-y-3" id="active-date-picker-card">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-indigo-500" />
                  <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">Active Planner Date</span>
                </div>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => {
                    if (e.target.value) {
                      setSelectedDate(e.target.value);
                    }
                  }}
                  className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 font-semibold text-slate-750 focus:outline-none focus:border-indigo-500 cursor-pointer text-slate-800 font-bold"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedDate(getLocalDateString())}
                  className={`flex-1 text-[11px] py-2 bg-slate-50 border border-slate-200 text-slate-650 rounded-xl font-bold hover:bg-slate-100 transition-colors cursor-pointer ${
                    selectedDate === getLocalDateString() ? "bg-indigo-500/10 text-indigo-600 border-indigo-200" : "text-slate-600"
                  }`}
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const tomorrow = new Date();
                    tomorrow.setDate(tomorrow.getDate() + 1);
                    setSelectedDate(getLocalDateString(tomorrow));
                  }}
                  className={`flex-1 text-[11px] py-2 bg-slate-50 border border-slate-200 text-slate-650 rounded-xl font-bold hover:bg-slate-100 transition-colors cursor-pointer ${
                    selectedDate === getLocalDateString(new Date(Date.now() + 24 * 60 * 60 * 1000)) ? "bg-indigo-500/10 text-indigo-600 border-indigo-200" : "text-slate-600"
                  }`}
                >
                  Tomorrow
                </button>
              </div>
            </div>

            <TaskForm onAddTask={handleAddTask} defaultNextHour={effectiveTime} defaultDate={selectedDate} />
            
            {/* Google Calendar Sync Card */}
            <div className="bg-white/95 border border-slate-100 rounded-2xl p-4 shadow-xs relative overflow-hidden" id="google-calendar-panel">
              {/* Decorative top strip */}
              <div className="absolute top-0 left-0 right-0 h-1 bg-indigo-500" />
              
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-1.5 flex-1 min-w-0">
                  <CalendarDays className="w-4 h-4 text-indigo-500 flex-shrink-0" />
                  <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider truncate">Google Calendar</h3>
                </div>
                {user && (
                  <button
                    id="gcal-logout-btn"
                    onClick={handleGoogleLogout}
                    className="flex items-center gap-1 text-[9px] text-slate-400 hover:text-rose-500 bg-slate-50 hover:bg-rose-50 border border-slate-200/50 p-1 px-2 rounded-lg transition-all cursor-pointer"
                    title="Sign Out"
                  >
                    <LogOut className="w-2.5 h-2.5" />
                    <span>Disconnect</span>
                  </button>
                )}
              </div>

              {!user ? (
                <div className="space-y-2.5" id="gcal-unauthenticated-state">
                  <p className="text-[10px] text-slate-500 leading-normal">
                    Import schedule blocks directly into your Agenda timeline or export individual blocks so your calendar matches your focus slots.
                  </p>
                  
                  <button
                    id="gcal-login-btn"
                    onClick={handleGoogleLogin}
                    disabled={isLoggingIn}
                    className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-indigo-500 to-indigo-600 hover:from-indigo-600 hover:to-indigo-700 disabled:from-slate-300 disabled:to-slate-300 text-white text-xs font-bold py-2 px-3 rounded-xl transition-all shadow-xs cursor-pointer active:scale-[0.98]"
                  >
                    {isLoggingIn ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin text-white" />
                    ) : (
                      <svg className="w-3.5 h-3.5 fill-current text-white shrink-0" viewBox="0 0 24 24">
                        <path d="M12.24 10.285V13.4h6.86c-.277 1.56-1.602 4.585-6.86 4.585-4.54 0-8.24-3.76-8.24-8.4s3.7-8.4 8.24-8.4c2.58 0 4.307 1.095 5.298 2.045l2.465-2.37C18.555 1.21 15.625 0 12.24 0 5.58 0 0 5.37 0 12s5.58 12 12.24 12c6.96 0 11.57-4.89 11.57-11.79 0-.795-.085-1.4-.195-1.925H12.24z"/>
                      </svg>
                    )}
                    <span>Connect Google Calendar</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-3" id="gcal-authenticated-state">
                  <div className="flex items-center gap-2 bg-slate-50 p-2 rounded-xl border border-slate-200/50">
                    {user.photoURL ? (
                      <img
                        src={user.photoURL}
                        alt="Profile"
                        className="w-6.5 h-6.5 rounded-full border border-indigo-200"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="w-6.5 h-6.5 rounded-full bg-indigo-500 flex items-center justify-center text-white text-[10px] font-bold shadow-sm">
                        {user.displayName ? user.displayName[0] : "G"}
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="text-[10px] font-bold text-slate-700 truncate">{user.displayName || "Google Account"}</p>
                      <p className="text-[9px] text-slate-400 font-mono truncate">{user.email}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      id="gcal-import-btn"
                      onClick={initiateImportCalendarEvents}
                      disabled={calendarLoading}
                      className="flex items-center justify-center gap-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 disabled:bg-slate-50 disabled:text-slate-400 border border-indigo-100/60 py-1.5 px-3 rounded-xl text-[10px] font-bold transition-all text-center cursor-pointer"
                    >
                      {calendarLoading ? (
                        <RefreshCw className="w-3.5 h-3.5 animate-spin text-indigo-500" />
                      ) : (
                        <RefreshCw className="w-3.5 h-3.5 text-indigo-500" />
                      )}
                      <span>Import GCal {selectedDate}</span>
                    </button>

                    <button
                      id="gcal-export-bulk-btn"
                      onClick={handleExportBulkSchedule}
                      disabled={calendarLoading || filteredTasks.length === 0}
                      className="flex items-center justify-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-100 disabled:text-slate-400 disabled:border-slate-100 text-white py-1.5 px-3 rounded-xl text-[10px] font-bold transition-all text-center cursor-pointer"
                    >
                      {calendarLoading ? (
                        <RefreshCw className="w-3.5 h-3.5 animate-spin text-white" />
                      ) : (
                        <CalendarDays className="w-3.5 h-3.5 text-white" />
                      )}
                      <span>Sync Selected Day</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="bg-white/80 border border-slate-100 rounded-2xl p-4 shadow-xs space-y-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-700 font-sans">Schedule Agenda ({selectedDate})</span>
                <span className="text-slate-400 font-bold bg-slate-100 text-[10px] px-2 py-0.5 rounded-full">
                  {filteredTasks.length} {filteredTasks.length === 1 ? "block" : "blocks"}
                </span>
              </div>

              {/* Progress Bar Component */}
              <div className="bg-slate-50/70 border border-slate-100/80 rounded-xl p-3.5 space-y-2" id="timeline-progress-bar">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-widest flex items-center gap-1">
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-500 animate-pulse" />
                    Completed Focus Ratio
                  </span>
                  <span className="text-[11px] font-bold text-slate-700 bg-white border border-slate-100 px-2 py-0.5 rounded-md text-[10px]">
                    {filteredTasks.length > 0
                      ? `${filteredTasks.filter((t) => t.completed).length} of ${filteredTasks.length} Completed`
                      : "0 completed"}
                  </span>
                </div>
                
                {filteredTasks.length > 0 ? (
                  <div className="space-y-1">
                    <div className="w-full h-2.5 bg-slate-200/50 rounded-full overflow-hidden border border-slate-200/10 relative">
                      <div
                        className="h-full bg-gradient-to-r from-emerald-400 to-emerald-500 transition-all duration-500 ease-out rounded-full"
                        style={{
                          width: `${Math.round(
                            (filteredTasks.filter((t) => t.completed).length / filteredTasks.length) * 100
                          )}%`
                        }}
                      />
                    </div>
                    <div className="flex justify-between items-center text-[9px] font-mono font-bold text-slate-400">
                      <span>0%</span>
                      <span className="text-emerald-600 font-sans font-bold flex items-center gap-0.5 animate-pulse">
                        {Math.round(
                          (filteredTasks.filter((t) => t.completed).length / filteredTasks.length) * 100
                        )}% Accomplished
                      </span>
                      <span>100%</span>
                    </div>
                  </div>
                ) : (
                  <p className="text-[9px] text-slate-400 font-medium italic mt-0.5">
                    Plan tasks above to visualize today's accomplishment statistics and ratios.
                  </p>
                )}
              </div>

              <TaskTimeline
                tasks={filteredTasks}
                currentTime={effectiveTime}
                onToggleComplete={handleToggleComplete}
                onUpdateReason={handleUpdateReason}
                onDeleteTask={handleDeleteTask}
                onExportTask={user ? handleExportTask : undefined}
              />
            </div>
          </div>
        )}

        {activeTab === "stats" && (
          <div className="space-y-4 animate-fade-in" id="stats-section">
            <StatsDashboard tasks={tasks} />
          </div>
        )}

        {activeTab === "ledger" && (
          <div className="space-y-4 animate-fade-in" id="ledger-section">
            <div className="bg-white border border-slate-100 rounded-2xl p-4 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-slate-800 text-sm">Unified Schedule Ledger</h3>
                  <p className="text-[10px] text-slate-400">All planned, historic, and upcoming focus schedule blocks</p>
                </div>
                <div className="bg-indigo-50 text-indigo-650 px-2.5 py-1 rounded-lg text-[10px] font-bold">
                  {tasks.length} Total Blocks
                </div>
              </div>

              {/* Advanced searching and filtering widgets */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-100">
                <div>
                  <label className="block text-[9px] text-slate-550 font-bold uppercase tracking-wider mb-1">Search Blocks</label>
                  <input
                    type="text"
                    placeholder="Search by task title or notes..."
                    id="ledger-search-input"
                    className="w-full text-xs bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-indigo-500 placeholder:text-slate-400 font-medium"
                    onChange={(e) => {
                      (window as any)._ledger_search = e.target.value;
                      // Force local refresh by updating a dummy state
                      setTasks((p) => [...p]);
                    }}
                    defaultValue={(window as any)._ledger_search || ""}
                  />
                </div>
                <div>
                  <label className="block text-[9px] text-slate-550 font-bold uppercase tracking-wider mb-1">Filter by Category</label>
                  <select
                    id="ledger-category-select"
                    className="w-full text-xs bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-indigo-500 text-slate-705 font-medium text-slate-700"
                    onChange={(e) => {
                      (window as any)._ledger_category = e.target.value;
                      setTasks((p) => [...p]);
                    }}
                    defaultValue={(window as any)._ledger_category || "all"}
                  >
                    <option value="all">All Categories</option>
                    <option value="Work">💼 Work</option>
                    <option value="Study">📚 Study</option>
                    <option value="Exercise">🏃 Exercise</option>
                    <option value="Health & Sleep">🌙 Health & Sleep</option>
                    <option value="Social & Family">❤️ Social & Family</option>
                    <option value="Chores & Errands">🧹 Chores & Errands</option>
                    <option value="Leisure & Rest">🎮 Leisure & Rest</option>
                  </select>
                </div>
              </div>

              {/* Row ledger table */}
              <div className="space-y-2">
                {(() => {
                  const query = ((window as any)._ledger_search || "").toLowerCase();
                  const cat = (window as any)._ledger_category || "all";
                  const filtered = tasks.filter((t) => {
                    const matchQ = !query || t.title.toLowerCase().includes(query) || (t.notes || "").toLowerCase().includes(query);
                    const matchC = cat === "all" || t.category === cat;
                    return matchQ && matchC;
                  });

                  const sorted = [...filtered].sort((a, b) => {
                    const dateComp = b.date.localeCompare(a.date); // Newest days first
                    if (dateComp !== 0) return dateComp;
                    return a.startTime.localeCompare(b.startTime); // Start time chronologically
                  });

                  if (sorted.length === 0) {
                    return (
                      <div className="text-center py-8 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                        <Calendar className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                        <p className="text-xs font-semibold text-slate-400">No matching schedule blocks found</p>
                        <p className="text-[10px] text-slate-400 mt-0.5">Try adjusting filters or plan a task above</p>
                      </div>
                    );
                  }

                  return sorted.map((task) => (
                    <div
                      key={task.id}
                      className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 text-left rounded-xl border transition-all ${
                        task.completed 
                          ? "bg-slate-50 border-slate-200/60 opacity-80" 
                          : "bg-white border-slate-100 hover:border-slate-200 shadow-[0_2px_8px_-3px_rgba(0,0,0,0.03)]"
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        {/* Status Checkbox */}
                        <button
                          type="button"
                          onClick={() => handleToggleComplete(task.id, !task.completed)}
                          className={`w-5 h-5 rounded-md border flex items-shrink-0 items-center justify-center mt-0.5 transition-all cursor-pointer ${
                            task.completed
                              ? "bg-indigo-600 border-indigo-600 text-white"
                              : "border-slate-300 hover:border-indigo-400 hover:bg-slate-50"
                          }`}
                        >
                          {task.completed && <CheckCircle className="w-3.5 h-3.5 stroke-[3px]" />}
                        </button>

                        <div className="min-w-0 flex-1 text-left">
                          <div className="flex items-center flex-wrap gap-1.5">
                            <span className="text-[9px] bg-slate-100 text-slate-600 font-bold px-1.5 py-0.5 rounded-md">
                              📆 {task.date}
                            </span>
                            <span className="text-[10px] font-mono font-bold text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded-md">
                              ⌚ {task.startTime} - {task.endTime}
                            </span>
                            <span className={`text-[9px] px-1.5 py-0.5 rounded-md font-bold uppercase tracking-wider ${
                              task.priority === "high" 
                                ? "bg-rose-55 text-rose-600 border border-rose-100/50 bg-rose-50" 
                                : task.priority === "medium"
                                ? "bg-amber-55 text-amber-600 border border-amber-100/50 bg-amber-50"
                                : "bg-emerald-55 text-emerald-600 border border-emerald-100/50 bg-emerald-50"
                            }`}>
                              {task.priority}
                            </span>
                          </div>

                          <h4 className={`text-xs font-bold text-slate-800 mt-1 ${task.completed ? "line-through text-slate-400" : ""}`}>
                            {task.title}
                          </h4>
                          {task.notes && (
                            <p className="text-[10px] text-slate-400 mt-1 bg-slate-50/50 p-1 px-2 rounded border border-slate-100/30 line-clamp-1">
                              💡 {task.notes}
                            </p>
                          )}
                          {!task.completed && task.reasonNotDone && (
                            <p className="text-[10px] text-rose-500 font-semibold mt-1 bg-rose-50/40 p-1 px-2 rounded border border-rose-100/20">
                              ⚠️ Reflection details: {task.reasonNotDone}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 self-end sm:self-center">
                        {user && (
                          <button
                            type="button"
                            onClick={() => handleExportTask(task)}
                            className="bg-indigo-50 hover:bg-indigo-100 text-indigo-600 border border-indigo-100/50 p-1.5 rounded-lg text-[10px] font-bold transition-all flex items-center gap-1 cursor-pointer"
                            title="Export only this task to Google Calendar"
                          >
                            <CalendarDays className="w-3.5 h-3.5 text-indigo-500" />
                            <span>Sync</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            if (confirm("Are you sure you want to delete this scheduled focus block?")) {
                              handleDeleteTask(task.id);
                            }
                          }}
                          className="bg-rose-50 hover:bg-rose-100 text-rose-650 border border-rose-100/40 p-1.5 rounded-lg text-[10px] font-bold transition-all flex items-center gap-1 cursor-pointer hover:text-rose-600"
                          title="Delete task item"
                        >
                          <X className="w-3.5 h-3.5 text-rose-500" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  ));
                })()}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Footer Info & Human Labels */}
      <footer className="mt-8 border-t border-slate-100 bg-white/50 backdrop-blur-xs py-4 text-center">
        <p className="text-[10px] text-slate-400">
          Daily Schedule Tracker — Created as an offline-first helper for time optimization.
        </p>
      </footer>

      {/* Custom feedback toast */}
      {toast && (
        <div
          id="custom-toast-notification"
          className={`fixed bottom-20 left-1/2 -translate-x-1/2 z-50 p-3 px-4 rounded-xl shadow-xl border flex items-center gap-2 animate-bounce-short text-[11px] font-bold ${
            toast.type === "success"
              ? "bg-slate-900 border-indigo-500 text-indigo-100"
              : toast.type === "error"
              ? "bg-rose-950 border-rose-800 text-rose-100"
              : "bg-slate-900 border-slate-800 text-slate-100"
          }`}
        >
          {toast.type === "success" && <Sparkles className="w-3.5 h-3.5 text-indigo-400" />}
          {toast.type === "error" && <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Modern interactive verification modal overlay */}
      {gcalConfirmation && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4" id="gcal-confirm-overlay">
          <div className="bg-white rounded-2xl border border-slate-100 shadow-2xl p-5 max-w-xs w-full" id="gcal-confirm-card">
            <h4 className="text-xs font-black text-slate-800 flex items-center gap-2 mb-2 uppercase tracking-wider">
              {gcalConfirmation.title}
            </h4>
            
            <p className="text-[11px] text-slate-500 leading-normal mb-3">
              {gcalConfirmation.message}
            </p>

            {gcalConfirmation.type === "import" && gcalConfirmation.payload && (
              <div className="max-h-24 overflow-y-auto mb-3 border border-slate-100 bg-slate-50 rounded-xl p-2 space-y-1">
                {(gcalConfirmation.payload as TaskItem[]).map((t, idx) => (
                  <div key={idx} className="text-[9px] bg-white border border-slate-200/50 rounded-lg p-1.5 flex justify-between items-center">
                    <span className="font-bold text-slate-700 truncate max-w-[130px]">{t.title}</span>
                    <span className="font-mono text-slate-400 shrink-0 text-[8px]">{t.startTime} - {t.endTime}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="flex gap-2">
              <button
                id="gcal-cancel-confirm-btn"
                onClick={() => setGcalConfirmation(null)}
                className="flex-1 bg-slate-150 hover:bg-slate-200 text-slate-600 font-bold py-1.5 px-3 rounded-lg text-[10px] transition-colors cursor-pointer text-center"
              >
                Cancel
              </button>
              <button
                id="gcal-confirm-action-btn"
                onClick={
                  gcalConfirmation.type === "import"
                    ? handleConfirmImport
                    : gcalConfirmation.type === "export-single"
                    ? handleConfirmExportSingle
                    : handleConfirmExportBulk
                }
                className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-1.5 px-3 rounded-lg text-[10px] transition-colors cursor-pointer text-center"
              >
                Confirm Sync
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
