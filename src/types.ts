export type PriorityType = "high" | "medium" | "low";

export type CategoryType = 
  | "Work" 
  | "Study" 
  | "Exercise" 
  | "Health & Sleep" 
  | "Leisure & Rest" 
  | "Chores & Errands" 
  | "Social & Family"
  | "Other";

export interface TaskItem {
  id: string;
  title: string;
  startTime: string; // "HH:MM"
  endTime: string;   // "HH:MM"
  completed: boolean;
  priority: PriorityType;
  category: CategoryType;
  date: string;      // "YYYY-MM-DD" style date
  reason?: string; // Reason for incompleteness/delay
  wastedTimeCategory?: string; // E.g., "Social Media", "Video Games", "Oversleeping", "Fatigue", "Distracted by friends"
  notes?: string;
  isNotifiedStart?: boolean; // Tracking if timely start notification ran
  isNotifiedEnd?: boolean;   // Tracking if timely end notification ran
}

export interface DayReview {
  date: string; // "YYYY-MM-DD"
  overallNotes: string;
  mainFocusSuccess: boolean;
  aiScore?: number;
  aiKeyBottleneck?: string;
  aiAnalysisText?: string;
  aiRecommendations?: string[];
  isSubmitted: boolean;
}

export interface NotificationAlert {
  id: string;
  timestamp: string;
  title: string;
  message: string;
  type: "start" | "end" | "system" | "warning";
  read: boolean;
}
