import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Animated,
  Dimensions,
  Keyboard,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { gruvbox } from '../theme';
import { Message, Model, Conversation } from '../types';
import { fetchModels, sendChatMessage } from '../api';
import { buildSystemPrompt, executeAICommands, stripCommandBlocks } from '../ai-commands';
import { loadRemoteConversations, saveRemoteConversations } from '../vps-api';
import ChatMessage from '../components/ChatMessage';
import ChatInput from '../components/ChatInput';
import ModelSelector from '../components/ModelSelector';

const STORAGE_KEY = '@jarvis_conversations';
const SIDEBAR_WIDTH = Dimensions.get('window').width * 0.78;

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export default function ChatScreen() {
  const insets = useSafeAreaInsets();
  const [messages, setMessages] = useState<Message[]>([]);
  const [models, setModels] = useState<Model[]>([]);
  const [selectedModel, setSelectedModel] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [currentConvoId, setCurrentConvoId] = useState<string | null>(null);
  const [sidebarVisible, setSidebarVisible] = useState(false);

  const flatListRef = useRef<FlatList>(null);
  const abortRef = useRef<AbortController | null>(null);
  const sidebarAnim = useRef(new Animated.Value(-SIDEBAR_WIDTH)).current;
  const overlayAnim = useRef(new Animated.Value(0)).current;

  const openSidebar = () => {
    setSidebarVisible(true);
    Animated.parallel([
      Animated.spring(sidebarAnim, {
        toValue: 0,
        tension: 65,
        friction: 11,
        useNativeDriver: true,
      }),
      Animated.timing(overlayAnim, {
        toValue: 1,
        duration: 250,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const closeSidebar = () => {
    Animated.parallel([
      Animated.spring(sidebarAnim, {
        toValue: -SIDEBAR_WIDTH,
        tension: 65,
        friction: 11,
        useNativeDriver: true,
      }),
      Animated.timing(overlayAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start(() => setSidebarVisible(false));
  };

  useEffect(() => {
    loadModels();
    loadConversations();
  }, []);

  const loadModels = async () => {
    try {
      const result = await fetchModels();
      setModels(result);
      if (result.length > 0) {
        const saved = await AsyncStorage.getItem('@jarvis_selected_model');
        if (saved && result.find((m) => m.id === saved)) {
          setSelectedModel(saved);
        } else {
          setSelectedModel(result[0].id);
        }
      }
    } catch (err: any) {
      Alert.alert('Error', `Failed to load models: ${err.message}`);
    }
  };

  const loadConversations = async () => {
    try {
      // Try VPS first (persists across reinstalls)
      const remote = await loadRemoteConversations();
      if (remote.length > 0) {
        setConversations(remote);
        await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(remote));
        return;
      }
      // Fall back to local
      const data = await AsyncStorage.getItem(STORAGE_KEY);
      if (data) {
        const local = JSON.parse(data);
        setConversations(local);
        // Push local to VPS so they're backed up going forward
        if (local.length > 0) saveRemoteConversations(local);
      }
    } catch { }
  };

  const saveConversations = async (convos: Conversation[]) => {
    setConversations(convos);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(convos));
    saveRemoteConversations(convos);
  };

  const saveModelPref = async (model: string) => {
    setSelectedModel(model);
    await AsyncStorage.setItem('@jarvis_selected_model', model);
  };

  const startNewChat = () => {
    setMessages([]);
    setCurrentConvoId(null);
    closeSidebar();
  };

  const loadConversation = (convo: Conversation) => {
    setMessages(convo.messages);
    setCurrentConvoId(convo.id);
    setSelectedModel(convo.model);
    closeSidebar();
  };

  const deleteConversation = async (id: string) => {
    const updated = conversations.filter((c) => c.id !== id);
    await saveConversations(updated);
    if (currentConvoId === id) startNewChat();
  };

  const persistConversation = useCallback(
    async (msgs: Message[]) => {
      if (msgs.length === 0) return;
      const title =
        msgs[0].role === 'user'
          ? msgs[0].content.slice(0, 50) + (msgs[0].content.length > 50 ? '...' : '')
          : 'Chat';
      let convos = [...conversations];
      const now = Date.now();
      if (currentConvoId) {
        convos = convos.map((c) =>
          c.id === currentConvoId ? { ...c, messages: msgs, updatedAt: now, title } : c
        );
      } else {
        const newId = generateId();
        setCurrentConvoId(newId);
        convos.unshift({ id: newId, title, messages: msgs, model: selectedModel, createdAt: now, updatedAt: now });
      }
      await saveConversations(convos);
    },
    [conversations, currentConvoId, selectedModel]
  );

  const handleSend = async (text: string) => {
    if (!selectedModel) {
      Alert.alert('No model', 'Please select a model first.');
      return;
    }

    const userMsg: Message = { id: generateId(), role: 'user', content: text, timestamp: Date.now() };
    const assistantMsg: Message = { id: generateId(), role: 'assistant', content: '', timestamp: Date.now() };
    const newMessages = [...messages, userMsg, assistantMsg];
    setMessages(newMessages);
    setIsLoading(true);

    const systemPrompt = await buildSystemPrompt();
    const apiMessages = [
      { role: 'system', content: systemPrompt },
      ...newMessages
        .filter((m) => m.role !== 'assistant' || m.content)
        .map((m) => ({ role: m.role, content: m.content })),
    ];
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const fullResponse = await sendChatMessage(
        selectedModel,
        apiMessages,
        (streamedText) => {
          setMessages((prev) => {
            const updated = [...prev];
            const lastIdx = updated.length - 1;
            if (updated[lastIdx]?.role === 'assistant') {
              updated[lastIdx] = { ...updated[lastIdx], content: stripCommandBlocks(streamedText) };
            }
            return updated;
          });
        },
        controller.signal
      );
      await executeAICommands(fullResponse);
      setMessages((prev) => {
        const updated = [...prev];
        const lastIdx = updated.length - 1;
        if (updated[lastIdx]?.role === 'assistant') {
          updated[lastIdx] = { ...updated[lastIdx], content: stripCommandBlocks(fullResponse) };
        }
        return updated;
      });
    } catch (err: any) {
      if (err.name !== 'AbortError') {
        setMessages((prev) => {
          const updated = [...prev];
          const lastIdx = updated.length - 1;
          if (updated[lastIdx]?.role === 'assistant') {
            updated[lastIdx] = { ...updated[lastIdx], content: `Error: ${err.message}` };
          }
          return updated;
        });
      }
    } finally {
      setIsLoading(false);
      abortRef.current = null;
    }
  };

  useEffect(() => {
    if (!isLoading && messages.length > 0) persistConversation(messages);
  }, [isLoading]);

  const handleStop = () => {
    abortRef.current?.abort();
    setIsLoading(false);
  };

  const scrollToEnd = () => {
    setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
  };

  useEffect(() => { scrollToEnd(); }, [messages]);

  useEffect(() => {
    const sub = Keyboard.addListener('keyboardDidShow', () => {
      setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 150);
    });
    return () => sub.remove();
  }, []);

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      {/* Glassmorphism Header */}
      <View style={styles.headerBlur}>
        <View style={styles.header}>
          <TouchableOpacity onPress={openSidebar} style={styles.headerBtn}>
            <Ionicons name="menu" size={22} color={gruvbox.fg2} />
          </TouchableOpacity>

          <ModelSelector models={models} selectedModel={selectedModel} onSelect={saveModelPref} />

          <TouchableOpacity onPress={startNewChat} style={styles.headerBtn}>
            <Ionicons name="create-outline" size={22} color={gruvbox.aqua} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Animated Sidebar */}
      {sidebarVisible && (
        <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
          <Animated.View style={[styles.overlayBg, { opacity: overlayAnim }]}>
            <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={closeSidebar} />
          </Animated.View>

          <Animated.View style={[styles.sidebar, { transform: [{ translateX: sidebarAnim }], paddingTop: insets.top }]}>
            <View style={styles.sidebarBlur}>
              <View style={styles.sidebarInner}>
                <View style={styles.sidebarHeader}>
                  <Text style={styles.sidebarTitle}>Conversations</Text>
                  <TouchableOpacity onPress={closeSidebar} style={styles.closeBtn}>
                    <Ionicons name="close-circle" size={24} color={gruvbox.fg4} />
                  </TouchableOpacity>
                </View>

                <TouchableOpacity style={styles.newChatBtn} onPress={startNewChat}>
                  <Ionicons name="add-circle-outline" size={18} color={gruvbox.aqua} />
                  <Text style={styles.newChatText}>New Chat</Text>
                </TouchableOpacity>

                <FlatList
                  data={conversations}
                  keyExtractor={(item) => item.id}
                  renderItem={({ item }) => (
                    <TouchableOpacity
                      style={[styles.convoItem, item.id === currentConvoId && styles.convoItemActive]}
                      onPress={() => loadConversation(item)}
                      onLongPress={() =>
                        Alert.alert('Delete?', 'Delete this conversation?', [
                          { text: 'Cancel', style: 'cancel' },
                          { text: 'Delete', style: 'destructive', onPress: () => deleteConversation(item.id) },
                        ])
                      }
                    >
                      <Ionicons name="chatbubble-outline" size={14} color={gruvbox.fg4} />
                      <Text style={styles.convoText} numberOfLines={1}>{item.title}</Text>
                    </TouchableOpacity>
                  )}
                  ListEmptyComponent={<Text style={styles.emptyText}>No conversations yet</Text>}
                  showsVerticalScrollIndicator={false}
                />
              </View>
            </View>
          </Animated.View>
        </View>
      )}

      {/* Chat area */}
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
      >
        {messages.length === 0 ? (
          <View style={styles.emptyState}>
            <View style={styles.emptyIconWrap}>
              <Ionicons name="sparkles" size={48} color={gruvbox.aqua} />
            </View>
            <Text style={styles.emptyTitle}>Jarvis</Text>
            <Text style={styles.emptySubtitle}>Your personal AI assistant</Text>
          </View>
        ) : (
          <FlatList
            ref={flatListRef}
            data={messages}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => <ChatMessage message={item} />}
            contentContainerStyle={styles.messageList}
            onContentSizeChange={scrollToEnd}
            showsVerticalScrollIndicator={false}
            keyboardDismissMode="interactive"
            keyboardShouldPersistTaps="handled"
          />
        )}

        <ChatInput onSend={handleSend} isLoading={isLoading} onStop={handleStop} />
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: gruvbox.bg0_h,
  },
  flex: {
    flex: 1,
  },
  // Header
  headerBlur: {
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(80, 73, 69, 0.3)',
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: 'rgba(29, 32, 33, 0.6)',
  },
  headerBtn: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: 'rgba(60, 56, 54, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(80, 73, 69, 0.3)',
  },
  // Messages
  messageList: {
    paddingVertical: 12,
    paddingBottom: 8,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  emptyIconWrap: {
    width: 96,
    height: 96,
    borderRadius: 32,
    backgroundColor: 'rgba(142, 192, 124, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(142, 192, 124, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyTitle: {
    color: gruvbox.fg2,
    fontSize: 30,
    fontWeight: '800',
    marginTop: 18,
    letterSpacing: 0.5,
  },
  emptySubtitle: {
    color: gruvbox.bg4,
    fontSize: 15,
    textAlign: 'center',
    marginTop: 8,
  },
  // Sidebar
  overlayBg: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    zIndex: 100,
  },
  sidebar: {
    position: 'absolute',
    top: 0,
    left: 0,
    bottom: 0,
    width: SIDEBAR_WIDTH,
    zIndex: 101,
  },
  sidebarBlur: {
    flex: 1,
    overflow: 'hidden',
  },
  sidebarInner: {
    flex: 1,
    backgroundColor: 'rgba(29, 32, 33, 0.95)',
    paddingTop: 12,
  },
  sidebarHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(80, 73, 69, 0.4)',
  },
  sidebarTitle: {
    color: gruvbox.fg0,
    fontSize: 20,
    fontWeight: '800',
  },
  closeBtn: {
    padding: 4,
  },
  newChatBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 14,
    marginVertical: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: 'rgba(142, 192, 124, 0.1)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(142, 192, 124, 0.2)',
  },
  newChatText: {
    color: gruvbox.aqua,
    fontSize: 14,
    fontWeight: '600',
  },
  convoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginHorizontal: 10,
    borderRadius: 14,
    gap: 10,
  },
  convoItemActive: {
    backgroundColor: 'rgba(60, 56, 54, 0.6)',
    borderWidth: 1,
    borderColor: 'rgba(80, 73, 69, 0.3)',
  },
  convoText: {
    color: gruvbox.fg2,
    fontSize: 14,
    flexShrink: 1,
  },
  emptyText: {
    color: gruvbox.bg4,
    fontSize: 13,
    textAlign: 'center',
    marginTop: 40,
  },
});
