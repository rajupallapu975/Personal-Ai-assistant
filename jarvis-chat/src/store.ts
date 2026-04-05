import AsyncStorage from '@react-native-async-storage/async-storage';
import { updateWidgetTodos, updateWidgetExpenses } from './widgets';

// ─── Types ───────────────────────────────────────────────────────────
export interface Todo {
  id: string;
  text: string;
  done: boolean;
  priority: 'high' | 'medium' | 'low';
  createdAt: number;
  dueDate?: string; // YYYY-MM-DD
}

export interface CalendarEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  time?: string; // HH:MM
  description?: string;
  color?: string;
}

export interface Expense {
  id: string;
  amount: number;
  category: string;
  description: string;
  date: string; // YYYY-MM-DD
  createdAt: number;
}

// ─── Keys ────────────────────────────────────────────────────────────
const KEYS = {
  todos: '@jarvis_todos',
  events: '@jarvis_events',
  expenses: '@jarvis_expenses',
};

// ─── Helpers ─────────────────────────────────────────────────────────
function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

// ─── Todos ───────────────────────────────────────────────────────────
export async function getTodos(): Promise<Todo[]> {
  const raw = await AsyncStorage.getItem(KEYS.todos);
  return raw ? JSON.parse(raw) : [];
}

export async function saveTodos(todos: Todo[]): Promise<void> {
  await AsyncStorage.setItem(KEYS.todos, JSON.stringify(todos));
  updateWidgetTodos(JSON.stringify(todos));
}

export async function addTodo(
  text: string,
  priority: Todo['priority'] = 'medium',
  dueDate?: string
): Promise<Todo> {
  const todos = await getTodos();
  const todo: Todo = {
    id: generateId(),
    text,
    done: false,
    priority,
    createdAt: Date.now(),
    dueDate,
  };
  todos.unshift(todo);
  await saveTodos(todos);
  return todo;
}

export async function toggleTodo(id: string): Promise<void> {
  const todos = await getTodos();
  const idx = todos.findIndex((t) => t.id === id);
  if (idx !== -1) {
    todos[idx].done = !todos[idx].done;
    await saveTodos(todos);
  }
}

export async function deleteTodo(id: string): Promise<void> {
  const todos = (await getTodos()).filter((t) => t.id !== id);
  await saveTodos(todos);
}

// ─── Calendar Events ─────────────────────────────────────────────────
export async function getEvents(): Promise<CalendarEvent[]> {
  const raw = await AsyncStorage.getItem(KEYS.events);
  return raw ? JSON.parse(raw) : [];
}

export async function saveEvents(events: CalendarEvent[]): Promise<void> {
  await AsyncStorage.setItem(KEYS.events, JSON.stringify(events));
}

export async function addEvent(
  title: string,
  date: string,
  time?: string,
  description?: string,
  color?: string
): Promise<CalendarEvent> {
  const events = await getEvents();
  const event: CalendarEvent = {
    id: generateId(),
    title,
    date,
    time,
    description,
    color,
  };
  events.push(event);
  await saveEvents(events);
  return event;
}

export async function deleteEvent(id: string): Promise<void> {
  const events = (await getEvents()).filter((e) => e.id !== id);
  await saveEvents(events);
}

// ─── Expenses ────────────────────────────────────────────────────────
export async function getExpenses(): Promise<Expense[]> {
  const raw = await AsyncStorage.getItem(KEYS.expenses);
  return raw ? JSON.parse(raw) : [];
}

export async function saveExpenses(expenses: Expense[]): Promise<void> {
  await AsyncStorage.setItem(KEYS.expenses, JSON.stringify(expenses));
  updateWidgetExpenses(JSON.stringify(expenses));
}

export async function addExpense(
  amount: number,
  category: string,
  description: string,
  date?: string
): Promise<Expense> {
  const expenses = await getExpenses();
  const expense: Expense = {
    id: generateId(),
    amount,
    category,
    description,
    date: date || new Date().toISOString().split('T')[0],
    createdAt: Date.now(),
  };
  expenses.unshift(expense);
  await saveExpenses(expenses);
  return expense;
}

export async function deleteExpense(id: string): Promise<void> {
  const expenses = (await getExpenses()).filter((e) => e.id !== id);
  await saveExpenses(expenses);
}

// ─── VPS Settings ───────────────────────────────────────────────────
export interface VpsSettings {
  host: string;   // e.g. http://123.45.67.89:3847
  apiKey: string;
  enabled: boolean;
}

const VPS_KEY = '@jarvis_vps';

export async function getVpsSettings(): Promise<VpsSettings> {
  const raw = await AsyncStorage.getItem(VPS_KEY);
  return raw ? JSON.parse(raw) : { host: '', apiKey: '', enabled: false };
}

export async function saveVpsSettings(settings: VpsSettings): Promise<void> {
  await AsyncStorage.setItem(VPS_KEY, JSON.stringify(settings));
}
