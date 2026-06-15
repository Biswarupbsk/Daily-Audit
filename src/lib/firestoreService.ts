import { 
  collection, 
  doc, 
  getDoc, 
  getDocs, 
  getDocFromServer, 
  setDoc, 
  deleteDoc, 
  onSnapshot, 
  writeBatch,
  query,
  orderBy
} from "firebase/firestore";
import { User } from "firebase/auth";
import { db, auth } from "./firebaseAuth";
import { TaskItem, NotificationAlert } from "../types";

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  }
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// 1. Verify Firestore Connectivity
export async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn("Please check your Firebase configuration or network status.");
    }
  }
}

// Call connection test immediately on load
testConnection();

// --- Firestore Tasks CRUD API ---

// 2. Fetch Tasks (one-time fetch)
export async function fetchUserTasks(userId: string): Promise<TaskItem[]> {
  const path = `users/${userId}/tasks`;
  try {
    const q = query(collection(db, path));
    const snapshot = await getDocs(q);
    const tasks: TaskItem[] = [];
    snapshot.forEach((docSnap) => {
      tasks.push(docSnap.data() as TaskItem);
    });
    return tasks;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
    return [];
  }
}

// 3. Save/Update a Single Task
export async function saveUserTask(userId: string, task: TaskItem): Promise<void> {
  const path = `users/${userId}/tasks`;
  try {
    const docRef = doc(db, path, task.id);
    await setDoc(docRef, task);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${path}/${task.id}`);
  }
}

// 4. Batch Save Tasks (e.g. initial upload or import)
export async function batchSaveUserTasks(userId: string, tasksToSave: TaskItem[]): Promise<void> {
  if (tasksToSave.length === 0) return;
  const path = `users/${userId}/tasks`;
  try {
    const batch = writeBatch(db);
    tasksToSave.forEach((task) => {
      const docRef = doc(db, path, task.id);
      batch.set(docRef, task);
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// 5. Delete a Task
export async function deleteUserTask(userId: string, taskId: string): Promise<void> {
  const path = `users/${userId}/tasks`;
  try {
    const docRef = doc(db, path, taskId);
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${path}/${taskId}`);
  }
}

// 6. Real-time Listener for user tasks
export function subscribeToUserTasks(userId: string, onUpdate: (tasks: TaskItem[]) => void) {
  const path = `users/${userId}/tasks`;
  const q = query(collection(db, path));
  
  return onSnapshot(
    q,
    (snapshot) => {
      const tasks: TaskItem[] = [];
      snapshot.forEach((docSnap) => {
        tasks.push(docSnap.data() as TaskItem);
      });
      onUpdate(tasks);
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

// --- Firestore Alerts CRUD API ---

// 7. Save an Alert
export async function saveUserAlert(userId: string, alertItem: NotificationAlert): Promise<void> {
  const path = `users/${userId}/alerts`;
  try {
    const docRef = doc(db, path, alertItem.id);
    await setDoc(docRef, alertItem);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${path}/${alertItem.id}`);
  }
}

// 8. Delete/Dismiss an Alert
export async function deleteUserAlert(userId: string, alertId: string): Promise<void> {
  const path = `users/${userId}/alerts`;
  try {
    const docRef = doc(db, path, alertId);
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${path}/${alertId}`);
  }
}

// 9. Batch Clear Alerts
export async function clearUserAlerts(userId: string, alertIds: string[]): Promise<void> {
  if (alertIds.length === 0) return;
  const path = `users/${userId}/alerts`;
  try {
    const batch = writeBatch(db);
    alertIds.forEach((id) => {
      const docRef = doc(db, path, id);
      batch.delete(docRef);
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// 10. Real-time Listener for user alerts
export function subscribeToUserAlerts(userId: string, onUpdate: (alerts: NotificationAlert[]) => void) {
  const path = `users/${userId}/alerts`;
  const q = query(collection(db, path));
  
  return onSnapshot(
    q,
    (snapshot) => {
      const alerts: NotificationAlert[] = [];
      snapshot.forEach((docSnap) => {
        alerts.push(docSnap.data() as NotificationAlert);
      });
      onUpdate(alerts);
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}
