import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';

import { gruvbox } from '../theme';
import { getHealth, getHomeSummary } from '../services/api';
import { getBackendUrl, getCachedPreferences, setCachedPreferences } from '../store/localCache';

export default function HomeScreen({ navigation }) {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [backendUrl, setBackendUrlState] = useState('');
  const [health, setHealth] = useState(null);
  const [summary, setSummary] = useState({
    databaseConnected: false,
    preferences: { assistantName: 'Personal AI', userName: 'User', preferredModel: '' },
    recentConversations: [],
    pendingTasks: [],
    stats: { pendingCount: 0, completedCount: 0, conversationCount: 0 },
  });

  const loadHome = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [url, cachedPrefs] = await Promise.all([getBackendUrl(), getCachedPreferences()]);
      setBackendUrlState(url);

      if (!url) {
        setHealth(null);
        setSummary((prev) => ({ ...prev, preferences: cachedPrefs }));
        return;
      }

      const [healthData, homeData] = await Promise.all([getHealth(), getHomeSummary()]);
      setHealth(healthData);
      setSummary(homeData);
      if (homeData?.preferences) {
        await setCachedPreferences(homeData.preferences);
      }
    } catch (err) {
      setErrorMsg(err.message || 'Unable to reach backend');
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadHome();
    }, [loadHome])
  );

  const dbConnected = Boolean(health?.database?.connected);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={loading} onRefresh={loadHome} tintColor={gruvbox.aqua} />
      }
    >
      {/* Welcome Card */}
      <View style={styles.heroCard}>
        <View style={styles.heroBadge}>
          <Ionicons name="sparkles" size={16} color={gruvbox.aqua} />
          <Text style={styles.heroBadgeText}>{summary.preferences?.assistantName || 'Personal AI'}</Text>
        </View>
        <Text style={styles.welcomeTitle}>
          Hello, {summary.preferences?.userName || 'User'}
        </Text>
        <Text style={styles.welcomeSubtitle}>
          Your personal cross-platform AI assistant. Chat by text or voice, and manage your tasks.
        </Text>

        {/* Connection Status */}
        <TouchableOpacity
          style={styles.statusRow}
          onPress={() => navigation.navigate('Settings')}
        >
          <View
            style={[
              styles.statusDot,
              {
                backgroundColor: !backendUrl
                  ? gruvbox.yellow
                  : dbConnected
                    ? gruvbox.green
                    : gruvbox.orange,
              },
            ]}
          />
          <Text style={styles.statusText} numberOfLines={1}>
            {!backendUrl
              ? 'Backend URL not configured — tap to open Settings'
              : errorMsg
                ? `Backend error: ${errorMsg}`
                : dbConnected
                  ? 'Backend & MongoDB Atlas connected'
                  : 'Backend online — waiting for MongoDB Atlas URI'}
          </Text>
          <Ionicons name="chevron-forward" size={16} color={gruvbox.fg4} />
        </TouchableOpacity>
      </View>

      {/* Quick Actions */}
      <View style={styles.quickRow}>
        <TouchableOpacity
          style={styles.quickCard}
          onPress={() => navigation.navigate('Chat', { conversationId: null })}
        >
          <View style={[styles.quickIcon, { backgroundColor: 'rgba(142, 192, 124, 0.16)' }]}>
            <Ionicons name="chatbubble-ellipses" size={22} color={gruvbox.aqua} />
          </View>
          <Text style={styles.quickLabel}>New Chat</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.quickCard}
          onPress={() => navigation.navigate('Voice')}
        >
          <View style={[styles.quickIcon, { backgroundColor: 'rgba(131, 165, 152, 0.16)' }]}>
            <Ionicons name="mic" size={22} color={gruvbox.blue} />
          </View>
          <Text style={styles.quickLabel}>Voice</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.quickCard}
          onPress={() => navigation.navigate('Tasks')}
        >
          <View style={[styles.quickIcon, { backgroundColor: 'rgba(250, 189, 47, 0.16)' }]}>
            <Ionicons name="checkbox" size={22} color={gruvbox.yellow} />
          </View>
          <Text style={styles.quickLabel}>Tasks ({summary.stats?.pendingCount || 0})</Text>
        </TouchableOpacity>
      </View>

      {/* Pending Tasks Preview */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Active Tasks</Text>
          <TouchableOpacity onPress={() => navigation.navigate('Tasks')}>
            <Text style={styles.seeAll}>See all</Text>
          </TouchableOpacity>
        </View>

        {summary.pendingTasks.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>
              {dbConnected
                ? 'No pending tasks. Create one in Tasks or ask Personal AI in Chat.'
                : 'Connect MongoDB Atlas in backend/.env to sync tasks.'}
            </Text>
          </View>
        ) : (
          summary.pendingTasks.map((task) => (
            <TouchableOpacity
              key={task._id}
              style={styles.listItem}
              onPress={() => navigation.navigate('Tasks')}
            >
              <Ionicons
                name={task.status === 'in_progress' ? 'time-outline' : 'ellipse-outline'}
                size={18}
                color={task.priority === 'high' ? gruvbox.red : gruvbox.aqua}
              />
              <View style={styles.itemBody}>
                <Text style={styles.itemTitle} numberOfLines={1}>
                  {task.description}
                </Text>
                <Text style={styles.itemMeta}>
                  {task.priority.toUpperCase()}
                  {task.dueDate ? ` • Due ${task.dueDate}` : ''}
                </Text>
              </View>
            </TouchableOpacity>
          ))
        )}
      </View>

      {/* Recent Conversations */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Recent Conversations</Text>
          <TouchableOpacity onPress={() => navigation.navigate('Chat')}>
            <Text style={styles.seeAll}>Open Chat</Text>
          </TouchableOpacity>
        </View>

        {summary.recentConversations.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>
              {dbConnected
                ? 'No conversations yet. Start chatting with Personal AI!'
                : 'Recent conversations will appear once MongoDB is connected.'}
            </Text>
          </View>
        ) : (
          summary.recentConversations.map((convo) => (
            <TouchableOpacity
              key={convo._id}
              style={styles.listItem}
              onPress={() => navigation.navigate('Chat', { conversationId: convo._id })}
            >
              <Ionicons name="chatbubble-outline" size={18} color={gruvbox.blue} />
              <View style={styles.itemBody}>
                <Text style={styles.itemTitle} numberOfLines={1}>
                  {convo.title}
                </Text>
                <Text style={styles.itemMeta}>
                  {convo.model || 'Default model'}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={gruvbox.fg4} />
            </TouchableOpacity>
          ))
        )}
      </View>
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
  heroCard: {
    backgroundColor: gruvbox.bg0_s,
    borderRadius: 20,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(80, 73, 69, 0.35)',
  },
  heroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: 'rgba(142, 192, 124, 0.12)',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: 10,
  },
  heroBadgeText: {
    color: gruvbox.aqua,
    fontSize: 12,
    fontWeight: '700',
  },
  welcomeTitle: {
    color: gruvbox.fg0,
    fontSize: 26,
    fontWeight: '800',
    marginBottom: 6,
  },
  welcomeSubtitle: {
    color: gruvbox.fg4,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 14,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: gruvbox.bg1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusText: {
    flex: 1,
    color: gruvbox.fg2,
    fontSize: 12,
    fontWeight: '600',
  },
  quickRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 22,
  },
  quickCard: {
    flex: 1,
    backgroundColor: gruvbox.bg0_s,
    borderRadius: 16,
    padding: 14,
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: 'rgba(80, 73, 69, 0.3)',
  },
  quickIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  quickLabel: {
    color: gruvbox.fg1,
    fontSize: 13,
    fontWeight: '600',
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
  seeAll: {
    color: gruvbox.aqua,
    fontSize: 13,
    fontWeight: '600',
  },
  emptyCard: {
    backgroundColor: gruvbox.bg0_s,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(80, 73, 69, 0.25)',
  },
  emptyText: {
    color: gruvbox.fg4,
    fontSize: 13,
    textAlign: 'center',
  },
  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: gruvbox.bg1,
    borderRadius: 14,
    padding: 14,
    marginBottom: 8,
    gap: 12,
    borderWidth: 1,
    borderColor: 'rgba(80, 73, 69, 0.25)',
  },
  itemBody: {
    flex: 1,
  },
  itemTitle: {
    color: gruvbox.fg1,
    fontSize: 14,
    fontWeight: '600',
  },
  itemMeta: {
    color: gruvbox.fg4,
    fontSize: 11,
    marginTop: 2,
  },
});
