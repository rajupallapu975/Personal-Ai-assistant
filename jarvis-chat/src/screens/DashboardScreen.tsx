import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  Alert,
  ScrollView,
} from 'react-native';
import { Calendar, DateData } from 'react-native-calendars';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';

import { gruvbox } from '../theme';
import {
  Todo,
  CalendarEvent,
  getTodos,
  getEvents,
  addTodo,
  toggleTodo,
  deleteTodo,
  addEvent,
  deleteEvent,
} from '../store';

export default function DashboardScreen() {
  const [todos, setTodos] = useState<Todo[]>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [selectedDate, setSelectedDate] = useState(
    new Date().toISOString().split('T')[0]
  );
  const [newTodoText, setNewTodoText] = useState('');
  const [showAddEvent, setShowAddEvent] = useState(false);
  const [newEventTitle, setNewEventTitle] = useState('');
  const [newEventTime, setNewEventTime] = useState('');

  const loadData = useCallback(async () => {
    const [t, e] = await Promise.all([getTodos(), getEvents()]);
    setTodos(t);
    setEvents(e);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  // Calendar marked dates
  const markedDates: Record<string, any> = {};
  events.forEach((e) => {
    if (!markedDates[e.date]) {
      markedDates[e.date] = { dots: [], marked: true };
    }
    markedDates[e.date].dots.push({
      color: e.color || gruvbox.aqua,
    });
  });
  // Mark selected
  markedDates[selectedDate] = {
    ...markedDates[selectedDate],
    selected: true,
    selectedColor: gruvbox.darkBlue,
  };

  // Events for selected date
  const dayEvents = events.filter((e) => e.date === selectedDate);

  // Todos sorted: undone first, then by priority
  const priorityOrder = { high: 0, medium: 1, low: 2 };
  const sortedTodos = [...todos].sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    return priorityOrder[a.priority] - priorityOrder[b.priority];
  });

  const handleAddTodo = async () => {
    const trimmed = newTodoText.trim();
    if (!trimmed) return;
    await addTodo(trimmed, 'medium', selectedDate);
    setNewTodoText('');
    loadData();
  };

  const handleToggleTodo = async (id: string) => {
    await toggleTodo(id);
    loadData();
  };

  const handleDeleteTodo = (id: string) => {
    Alert.alert('Delete task?', '', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteTodo(id);
          loadData();
        },
      },
    ]);
  };

  const handleAddEvent = async () => {
    const trimmed = newEventTitle.trim();
    if (!trimmed) return;
    await addEvent(trimmed, selectedDate, newEventTime || undefined);
    setNewEventTitle('');
    setNewEventTime('');
    setShowAddEvent(false);
    loadData();
  };

  const handleDeleteEvent = (id: string) => {
    Alert.alert('Delete event?', '', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteEvent(id);
          loadData();
        },
      },
    ]);
  };

  const priorityColor = (p: Todo['priority']) => {
    switch (p) {
      case 'high':
        return gruvbox.red;
      case 'medium':
        return gruvbox.yellow;
      case 'low':
        return gruvbox.green;
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Greeting */}
      <Text style={styles.greeting}>Dashboard</Text>

      {/* Calendar */}
      <View style={styles.calendarCard}>
        <Calendar
          onDayPress={(day: DateData) => setSelectedDate(day.dateString)}
          markedDates={markedDates}
          markingType="multi-dot"
          theme={{
            backgroundColor: gruvbox.bg1,
            calendarBackground: gruvbox.bg1,
            textSectionTitleColor: gruvbox.fg4,
            selectedDayBackgroundColor: gruvbox.darkBlue,
            selectedDayTextColor: gruvbox.fg0,
            todayTextColor: gruvbox.aqua,
            dayTextColor: gruvbox.fg2,
            textDisabledColor: gruvbox.bg4,
            arrowColor: gruvbox.aqua,
            monthTextColor: gruvbox.fg0,
            textDayFontSize: 14,
            textMonthFontSize: 16,
            textDayHeaderFontSize: 12,
          }}
        />
      </View>

      {/* Events for selected date */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>
            Events — {selectedDate}
          </Text>
          <TouchableOpacity onPress={() => setShowAddEvent(!showAddEvent)}>
            <Ionicons
              name={showAddEvent ? 'close-circle' : 'add-circle'}
              size={24}
              color={gruvbox.aqua}
            />
          </TouchableOpacity>
        </View>

        {showAddEvent && (
          <View style={styles.addRow}>
            <TextInput
              style={[styles.addInput, { flex: 1 }]}
              placeholder="Event title"
              placeholderTextColor={gruvbox.bg4}
              value={newEventTitle}
              onChangeText={setNewEventTitle}
            />
            <TextInput
              style={[styles.addInput, { width: 70, marginLeft: 8 }]}
              placeholder="HH:MM"
              placeholderTextColor={gruvbox.bg4}
              value={newEventTime}
              onChangeText={setNewEventTime}
            />
            <TouchableOpacity style={styles.addBtn} onPress={handleAddEvent}>
              <Ionicons name="checkmark" size={20} color={gruvbox.bg0} />
            </TouchableOpacity>
          </View>
        )}

        {dayEvents.length === 0 ? (
          <Text style={styles.emptyText}>No events for this day</Text>
        ) : (
          dayEvents.map((event) => (
            <TouchableOpacity
              key={event.id}
              style={styles.eventItem}
              onLongPress={() => handleDeleteEvent(event.id)}
            >
              <View
                style={[
                  styles.eventDot,
                  { backgroundColor: event.color || gruvbox.aqua },
                ]}
              />
              <View style={styles.eventInfo}>
                <Text style={styles.eventTitle}>{event.title}</Text>
                {event.time && (
                  <Text style={styles.eventTime}>{event.time}</Text>
                )}
              </View>
            </TouchableOpacity>
          ))
        )}
      </View>

      {/* Todo List */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>
            Tasks ({todos.filter((t) => !t.done).length})
          </Text>
        </View>

        <View style={styles.addRow}>
          <TextInput
            style={[styles.addInput, { flex: 1 }]}
            placeholder="Add a task..."
            placeholderTextColor={gruvbox.bg4}
            value={newTodoText}
            onChangeText={setNewTodoText}
            onSubmitEditing={handleAddTodo}
          />
          <TouchableOpacity style={styles.addBtn} onPress={handleAddTodo}>
            <Ionicons name="add" size={20} color={gruvbox.bg0} />
          </TouchableOpacity>
        </View>

        {sortedTodos.length === 0 ? (
          <Text style={styles.emptyText}>
            No tasks yet. Add one or ask Jarvis!
          </Text>
        ) : (
          sortedTodos.map((todo) => (
            <TouchableOpacity
              key={todo.id}
              style={styles.todoItem}
              onPress={() => handleToggleTodo(todo.id)}
              onLongPress={() => handleDeleteTodo(todo.id)}
            >
              <Ionicons
                name={todo.done ? 'checkbox' : 'square-outline'}
                size={22}
                color={todo.done ? gruvbox.gray : priorityColor(todo.priority)}
              />
              <View style={styles.todoInfo}>
                <Text
                  style={[
                    styles.todoText,
                    todo.done && styles.todoDone,
                  ]}
                >
                  {todo.text}
                </Text>
                {todo.dueDate && (
                  <Text style={styles.todoDue}>{todo.dueDate}</Text>
                )}
              </View>
              <View
                style={[
                  styles.priorityBadge,
                  { backgroundColor: priorityColor(todo.priority) + '30' },
                ]}
              >
                <Text
                  style={[
                    styles.priorityText,
                    { color: priorityColor(todo.priority) },
                  ]}
                >
                  {todo.priority}
                </Text>
              </View>
            </TouchableOpacity>
          ))
        )}
      </View>

      <View style={{ height: 20 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: gruvbox.bg0_h,
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  greeting: {
    color: gruvbox.fg0,
    fontSize: 26,
    fontWeight: '800',
    marginBottom: 16,
  },
  calendarCard: {
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: gruvbox.bg1,
    marginBottom: 20,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(80, 73, 69, 0.3)',
  },
  section: {
    marginBottom: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: {
    color: gruvbox.fg1,
    fontSize: 17,
    fontWeight: '700',
  },
  addRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  addInput: {
    backgroundColor: gruvbox.bg1,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: '#fbf1c7',
    fontSize: 15,
    borderWidth: 1,
    borderColor: gruvbox.bg3,
  },
  addBtn: {
    marginLeft: 8,
    width: 38,
    height: 38,
    borderRadius: 14,
    backgroundColor: gruvbox.aqua,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 2,
  },
  emptyText: {
    color: gruvbox.bg4,
    fontSize: 13,
    textAlign: 'center',
    paddingVertical: 16,
  },
  // Events
  eventItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: gruvbox.bg1,
    borderRadius: 16,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: 'rgba(80, 73, 69, 0.2)',
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  eventDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 10,
  },
  eventInfo: {
    flex: 1,
  },
  eventTitle: {
    color: gruvbox.fg1,
    fontSize: 15,
    fontWeight: '600',
  },
  eventTime: {
    color: gruvbox.fg4,
    fontSize: 12,
    marginTop: 2,
  },
  // Todos
  todoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: gruvbox.bg1,
    borderRadius: 16,
    padding: 14,
    marginBottom: 8,
    gap: 10,
    borderWidth: 1,
    borderColor: 'rgba(80, 73, 69, 0.2)',
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  todoInfo: {
    flex: 1,
  },
  todoText: {
    color: gruvbox.fg1,
    fontSize: 15,
  },
  todoDone: {
    color: gruvbox.gray,
    textDecorationLine: 'line-through',
  },
  todoDue: {
    color: gruvbox.fg4,
    fontSize: 11,
    marginTop: 2,
  },
  priorityBadge: {
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  priorityText: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
});
