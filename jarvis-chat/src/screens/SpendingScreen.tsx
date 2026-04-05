import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Alert,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';

import { gruvbox } from '../theme';
import { Expense, getExpenses, addExpense, deleteExpense } from '../store';

const CATEGORIES = [
  { label: 'Food', icon: 'fast-food', color: gruvbox.orange },
  { label: 'Transport', icon: 'car', color: gruvbox.blue },
  { label: 'Shopping', icon: 'bag-handle', color: gruvbox.purple },
  { label: 'Bills', icon: 'receipt', color: gruvbox.red },
  { label: 'Entertainment', icon: 'game-controller', color: gruvbox.aqua },
  { label: 'Health', icon: 'medkit', color: gruvbox.green },
  { label: 'Other', icon: 'ellipsis-horizontal', color: gruvbox.yellow },
];

export default function SpendingScreen() {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Food');
  const [filterMonth, setFilterMonth] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });

  const loadData = useCallback(async () => {
    const data = await getExpenses();
    setExpenses(data);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  // Filter by month
  const filtered = expenses.filter((e) => e.date.startsWith(filterMonth));
  const total = filtered.reduce((sum, e) => sum + e.amount, 0);

  // Group by category
  const byCategory: Record<string, number> = {};
  filtered.forEach((e) => {
    byCategory[e.category] = (byCategory[e.category] || 0) + e.amount;
  });

  // Group by date
  const byDate: Record<string, Expense[]> = {};
  filtered.forEach((e) => {
    if (!byDate[e.date]) byDate[e.date] = [];
    byDate[e.date].push(e);
  });
  const sortedDates = Object.keys(byDate).sort((a, b) => b.localeCompare(a));

  const handleAdd = async () => {
    const amt = parseFloat(amount);
    if (isNaN(amt) || amt <= 0) {
      Alert.alert('Invalid amount');
      return;
    }
    if (!description.trim()) {
      Alert.alert('Add a description');
      return;
    }
    await addExpense(amt, selectedCategory, description.trim());
    setAmount('');
    setDescription('');
    setShowAdd(false);
    loadData();
  };

  const handleDelete = (id: string) => {
    Alert.alert('Delete expense?', '', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteExpense(id);
          loadData();
        },
      },
    ]);
  };

  const changeMonth = (delta: number) => {
    const [y, m] = filterMonth.split('-').map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    setFilterMonth(
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    );
  };

  const getCatInfo = (label: string) =>
    CATEGORIES.find((c) => c.label === label) || CATEGORIES[6];

  const monthLabel = (() => {
    const [y, m] = filterMonth.split('-').map(Number);
    const names = [
      'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
    ];
    return `${names[m - 1]} ${y}`;
  })();

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Spending</Text>

      {/* Month selector */}
      <View style={styles.monthRow}>
        <TouchableOpacity onPress={() => changeMonth(-1)}>
          <Ionicons name="chevron-back" size={22} color={gruvbox.fg3} />
        </TouchableOpacity>
        <Text style={styles.monthText}>{monthLabel}</Text>
        <TouchableOpacity onPress={() => changeMonth(1)}>
          <Ionicons name="chevron-forward" size={22} color={gruvbox.fg3} />
        </TouchableOpacity>
      </View>

      {/* Total card */}
      <View style={styles.totalCard}>
        <Text style={styles.totalLabel}>Total Spent</Text>
        <Text style={styles.totalAmount}>₱{total.toLocaleString('en', { minimumFractionDigits: 2 })}</Text>
      </View>

      {/* Category breakdown */}
      {Object.keys(byCategory).length > 0 && (
        <View style={styles.catRow}>
          {Object.entries(byCategory)
            .sort((a, b) => b[1] - a[1])
            .map(([cat, amt]) => {
              const info = getCatInfo(cat);
              return (
                <View key={cat} style={styles.catItem}>
                  <View style={[styles.catIcon, { backgroundColor: info.color + '30' }]}>
                    <Ionicons name={info.icon as any} size={18} color={info.color} />
                  </View>
                  <Text style={styles.catLabel}>{cat}</Text>
                  <Text style={styles.catAmount}>₱{amt.toLocaleString()}</Text>
                </View>
              );
            })}
        </View>
      )}

      {/* Add button */}
      <TouchableOpacity
        style={styles.addButton}
        onPress={() => setShowAdd(!showAdd)}
      >
        <Ionicons
          name={showAdd ? 'close' : 'add'}
          size={20}
          color={gruvbox.bg0}
        />
        <Text style={styles.addButtonText}>
          {showAdd ? 'Cancel' : 'Add Expense'}
        </Text>
      </TouchableOpacity>

      {/* Add form */}
      {showAdd && (
        <View style={styles.form}>
          <TextInput
            style={styles.input}
            placeholder="Amount"
            placeholderTextColor={gruvbox.bg4}
            value={amount}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
          />
          <TextInput
            style={styles.input}
            placeholder="Description"
            placeholderTextColor={gruvbox.bg4}
            value={description}
            onChangeText={setDescription}
          />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.catPicker}>
            {CATEGORIES.map((cat) => (
              <TouchableOpacity
                key={cat.label}
                style={[
                  styles.catPickerItem,
                  selectedCategory === cat.label && {
                    backgroundColor: cat.color + '30',
                    borderColor: cat.color,
                  },
                ]}
                onPress={() => setSelectedCategory(cat.label)}
              >
                <Ionicons name={cat.icon as any} size={16} color={cat.color} />
                <Text
                  style={[
                    styles.catPickerText,
                    selectedCategory === cat.label && { color: cat.color },
                  ]}
                >
                  {cat.label}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
          <TouchableOpacity style={styles.submitBtn} onPress={handleAdd}>
            <Text style={styles.submitText}>Add</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Expense list by date */}
      {sortedDates.map((date) => (
        <View key={date} style={styles.dateGroup}>
          <Text style={styles.dateLabel}>{date}</Text>
          {byDate[date].map((expense) => {
            const info = getCatInfo(expense.category);
            return (
              <TouchableOpacity
                key={expense.id}
                style={styles.expenseItem}
                onLongPress={() => handleDelete(expense.id)}
              >
                <View style={[styles.expIcon, { backgroundColor: info.color + '30' }]}>
                  <Ionicons name={info.icon as any} size={18} color={info.color} />
                </View>
                <View style={styles.expInfo}>
                  <Text style={styles.expDesc}>{expense.description}</Text>
                  <Text style={styles.expCat}>{expense.category}</Text>
                </View>
                <Text style={styles.expAmount}>
                  ₱{expense.amount.toLocaleString('en', { minimumFractionDigits: 2 })}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      ))}

      {filtered.length === 0 && (
        <Text style={styles.emptyText}>
          No expenses this month. Add one or ask Jarvis!
        </Text>
      )}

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
  title: {
    color: gruvbox.fg0,
    fontSize: 26,
    fontWeight: '800',
    marginBottom: 12,
  },
  monthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    marginBottom: 16,
  },
  monthText: {
    color: gruvbox.fg1,
    fontSize: 17,
    fontWeight: '600',
    minWidth: 100,
    textAlign: 'center',
  },
  totalCard: {
    backgroundColor: gruvbox.bg1,
    borderRadius: 20,
    padding: 22,
    alignItems: 'center',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(80, 73, 69, 0.3)',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
  },
  totalLabel: {
    color: gruvbox.fg4,
    fontSize: 13,
    marginBottom: 4,
  },
  totalAmount: {
    color: gruvbox.orange,
    fontSize: 32,
    fontWeight: '800',
  },
  catRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  catItem: {
    backgroundColor: gruvbox.bg1,
    borderRadius: 16,
    padding: 12,
    alignItems: 'center',
    minWidth: 80,
    gap: 4,
    borderWidth: 1,
    borderColor: 'rgba(80, 73, 69, 0.2)',
  },
  catIcon: {
    width: 34,
    height: 34,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  catLabel: {
    color: gruvbox.fg3,
    fontSize: 11,
  },
  catAmount: {
    color: gruvbox.fg1,
    fontSize: 13,
    fontWeight: '700',
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: gruvbox.aqua,
    borderRadius: 16,
    paddingVertical: 12,
    gap: 6,
    marginBottom: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 2,
  },
  addButtonText: {
    color: gruvbox.bg0,
    fontSize: 15,
    fontWeight: '700',
  },
  form: {
    backgroundColor: gruvbox.bg1,
    borderRadius: 18,
    padding: 16,
    marginBottom: 16,
    gap: 10,
    borderWidth: 1,
    borderColor: 'rgba(80, 73, 69, 0.3)',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
  },
  input: {
    backgroundColor: gruvbox.bg0_s,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    color: '#fbf1c7',
    fontSize: 15,
    borderWidth: 1,
    borderColor: gruvbox.bg3,
  },
  catPicker: {
    flexDirection: 'row',
  },
  catPickerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: gruvbox.bg3,
    marginRight: 6,
    gap: 4,
  },
  catPickerText: {
    color: gruvbox.fg3,
    fontSize: 12,
  },
  submitBtn: {
    backgroundColor: gruvbox.aqua,
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
  },
  submitText: {
    color: gruvbox.bg0,
    fontSize: 15,
    fontWeight: '700',
  },
  dateGroup: {
    marginBottom: 12,
  },
  dateLabel: {
    color: gruvbox.fg4,
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 6,
  },
  expenseItem: {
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
  expIcon: {
    width: 38,
    height: 38,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  expInfo: {
    flex: 1,
  },
  expDesc: {
    color: gruvbox.fg1,
    fontSize: 14,
    fontWeight: '500',
  },
  expCat: {
    color: gruvbox.fg4,
    fontSize: 11,
    marginTop: 1,
  },
  expAmount: {
    color: gruvbox.orange,
    fontSize: 15,
    fontWeight: '700',
  },
  emptyText: {
    color: gruvbox.bg4,
    fontSize: 13,
    textAlign: 'center',
    paddingVertical: 30,
  },
});
