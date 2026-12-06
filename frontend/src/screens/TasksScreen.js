import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';

import { gruvbox } from '../theme';
import { getTasks, createTask, updateTask, deleteTask } from '../services/api';
import { confirmAction, showNotice } from '../utils/platform';

const FILTERS = ['all', 'pending', 'in_progress', 'completed'];
const PRIORITIES = ['low', 'medium', 'high'];

export default function TasksScreen() {
  const [tasks, setTasks] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState('medium');
  const [dueDate, setDueDate] = useState('');

  const loadTasks = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const data = await getTasks(filter);
      setTasks(data?.tasks || []);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useFocusEffect(
    useCallback(() => {
      loadTasks();
    }, [loadTasks])
  );

  const handleCreate = async () => {
    const trimmed = description.trim();
    if (!trimmed) {
      showNotice('Task required', 'Enter a task description first.');
      return;
    }

    try {
      await createTask({
        description: trimmed,
        priority,
        dueDate: dueDate.trim() || null,
      });
      setDescription('');
      setDueDate('');
      setPriority('medium');
      setShowForm(false);
      await loadTasks();
    } catch (err) {
      showNotice('Error', err.message);
    }
  };

  const handleToggleComplete = async (task) => {
    const nextStatus = task.status === 'completed' ? 'pending' : 'completed';
    try {
      await updateTask(task._id, { status: nextStatus });
      await loadTasks();
    } catch (err) {
      showNotice('Error', err.message);
    }
  };

  const handleCycleStatus = async (task) => {
    const order = ['pending', 'in_progress', 'completed'];
    const idx = order.indexOf(task.status);
    const nextStatus = order[(idx + 1) % order.length];
    try {
      await updateTask(task._id, { status: nextStatus });
      await loadTasks();
    } catch (err) {
      showNotice('Error', err.message);
    }
  };

  const handleDelete = (task) => {
    confirmAction('Delete Task?', `Remove "${task.description}"?`, async () => {
      try {
        await deleteTask(task._id);
        await loadTasks();
      } catch (err) {
        showNotice('Error', err.message);
      }
    });
  };

  const priorityColor = (p) => {
    if (p === 'high') return gruvbox.red;
    if (p === 'low') return gruvbox.green;
    return gruvbox.yellow;
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={loading} onRefresh={loadTasks} tintColor={gruvbox.aqua} />
      }
    >
      <View style={styles.headerRow}>
        <Text style={styles.title}>Tasks</Text>
        <TouchableOpacity
          style={styles.addToggleBtn}
          onPress={() => setShowForm((v) => !v)}
        >
          <Ionicons name={showForm ? 'close' : 'add'} size={18} color={gruvbox.bg0_h} />
          <Text style={styles.addToggleText}>{showForm ? 'Cancel' : 'New Task'}</Text>
        </TouchableOpacity>
      </View>

      {errorMsg ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{errorMsg}</Text>
        </View>
      ) : null}

      {showForm && (
        <View style={styles.formCard}>
          <TextInput
            style={styles.input}
            placeholder="What needs to be done?"
            placeholderTextColor={gruvbox.bg4}
            value={description}
            onChangeText={setDescription}
          />
          <TextInput
            style={styles.input}
            placeholder="Due date (optional, YYYY-MM-DD)"
            placeholderTextColor={gruvbox.bg4}
            value={dueDate}
            onChangeText={setDueDate}
          />
          <View style={styles.priorityRow}>
            {PRIORITIES.map((p) => (
              <TouchableOpacity
                key={p}
                style={[
                  styles.priorityChoice,
                  priority === p && {
                    borderColor: priorityColor(p),
                    backgroundColor: priorityColor(p) + '22',
                  },
                ]}
                onPress={() => setPriority(p)}
              >
                <Text
                  style={[
                    styles.priorityChoiceText,
                    priority === p && { color: priorityColor(p) },
                  ]}
                >
                  {p.toUpperCase()}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity style={styles.saveBtn} onPress={handleCreate}>
            <Text style={styles.saveBtnText}>Save Task</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Status Filters */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterBar}>
        {FILTERS.map((f) => (
          <TouchableOpacity
            key={f}
            style={[styles.filterPill, filter === f && styles.filterPillActive]}
            onPress={() => setFilter(f)}
          >
            <Text style={[styles.filterText, filter === f && styles.filterTextActive]}>
              {f.replace('_', ' ')}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {tasks.length === 0 ? (
        <Text style={styles.emptyText}>
          No tasks found. Add one above or ask Personal AI in Chat/Voice!
        </Text>
      ) : (
        tasks.map((task) => {
          const isDone = task.status === 'completed';
          return (
            <View key={task._id} style={styles.taskCard}>
              <TouchableOpacity
                onPress={() => handleToggleComplete(task)}
                style={styles.checkBtn}
              >
                <Ionicons
                  name={isDone ? 'checkbox' : 'square-outline'}
                  size={22}
                  color={isDone ? gruvbox.gray : priorityColor(task.priority)}
                />
              </TouchableOpacity>

              <View style={styles.taskBody}>
                <Text style={[styles.taskText, isDone && styles.taskDone]}>
                  {task.description}
                </Text>
                <View style={styles.metaRow}>
                  <TouchableOpacity
                    style={styles.statusChip}
                    onPress={() => handleCycleStatus(task)}
                  >
                    <Text style={styles.statusChipText}>
                      {task.status.replace('_', ' ')}
                    </Text>
                  </TouchableOpacity>
                  {task.dueDate ? (
                    <Text style={styles.dueText}>Due {task.dueDate}</Text>
                  ) : null}
                </View>
              </View>

              <View
                style={[
                  styles.priorityBadge,
                  { backgroundColor: priorityColor(task.priority) + '26' },
                ]}
              >
                <Text style={[styles.priorityText, { color: priorityColor(task.priority) }]}>
                  {task.priority}
                </Text>
              </View>

              <TouchableOpacity onPress={() => handleDelete(task)} style={styles.deleteBtn}>
                <Ionicons name="trash-outline" size={18} color={gruvbox.fg4} />
              </TouchableOpacity>
            </View>
          );
        })
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: gruvbox.bg0_h,
  },
  content: {
    padding: 16,
    paddingBottom: 32,
    width: '100%',
    maxWidth: 860,
    alignSelf: 'center',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  title: {
    color: gruvbox.fg0,
    fontSize: 26,
    fontWeight: '800',
  },
  addToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: gruvbox.aqua,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  addToggleText: {
    color: gruvbox.bg0_h,
    fontSize: 13,
    fontWeight: '700',
  },
  errorBox: {
    backgroundColor: 'rgba(251, 73, 52, 0.14)',
    borderColor: 'rgba(251, 73, 52, 0.35)',
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    marginBottom: 12,
  },
  errorText: {
    color: gruvbox.red,
    fontSize: 13,
  },
  formCard: {
    backgroundColor: gruvbox.bg0_s,
    borderRadius: 18,
    padding: 16,
    gap: 10,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(80, 73, 69, 0.35)',
  },
  input: {
    backgroundColor: gruvbox.bg1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    color: gruvbox.fg0,
    fontSize: 15,
    borderWidth: 1,
    borderColor: gruvbox.bg3,
  },
  priorityRow: {
    flexDirection: 'row',
    gap: 8,
  },
  priorityChoice: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: gruvbox.bg3,
    alignItems: 'center',
  },
  priorityChoiceText: {
    color: gruvbox.fg3,
    fontSize: 11,
    fontWeight: '700',
  },
  saveBtn: {
    backgroundColor: gruvbox.aqua,
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
  },
  saveBtnText: {
    color: gruvbox.bg0_h,
    fontSize: 15,
    fontWeight: '700',
  },
  filterBar: {
    flexDirection: 'row',
    marginBottom: 14,
  },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 14,
    backgroundColor: gruvbox.bg0_s,
    borderWidth: 1,
    borderColor: gruvbox.bg2,
    marginRight: 8,
  },
  filterPillActive: {
    backgroundColor: 'rgba(142, 192, 124, 0.16)',
    borderColor: gruvbox.aqua,
  },
  filterText: {
    color: gruvbox.fg4,
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  filterTextActive: {
    color: gruvbox.aqua,
  },
  emptyText: {
    color: gruvbox.bg4,
    fontSize: 13,
    textAlign: 'center',
    paddingVertical: 32,
  },
  taskCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: gruvbox.bg1,
    borderRadius: 16,
    padding: 14,
    marginBottom: 8,
    gap: 10,
    borderWidth: 1,
    borderColor: 'rgba(80, 73, 69, 0.25)',
  },
  checkBtn: {
    padding: 2,
  },
  taskBody: {
    flex: 1,
  },
  taskText: {
    color: gruvbox.fg1,
    fontSize: 15,
    fontWeight: '500',
  },
  taskDone: {
    color: gruvbox.gray,
    textDecorationLine: 'line-through',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 5,
  },
  statusChip: {
    backgroundColor: gruvbox.bg0_s,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  statusChipText: {
    color: gruvbox.fg3,
    fontSize: 10,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  dueText: {
    color: gruvbox.fg4,
    fontSize: 11,
  },
  priorityBadge: {
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  priorityText: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  deleteBtn: {
    padding: 4,
  },
});
