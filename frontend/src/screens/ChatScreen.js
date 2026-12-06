import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  Animated,
  Dimensions,
  Keyboard,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';

import { gruvbox } from '../theme';
import {
  getModels,
  getConversations,
  getConversation,
  deleteConversation as deleteConversationApi,
  sendChatMessage,
} from '../services/api';
import { getSelectedModel, setSelectedModel as saveSelectedModel } from '../store/localCache';
import { confirmAction } from '../utils/platform';
import ChatMessage from '../components/ChatMessage';
import ChatInput from '../components/ChatInput';
import ModelSelector from '../components/ModelSelector';

const SIDEBAR_WIDTH = Math.min(Dimensions.get('window').width * 0.78, 320);

function tempId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export default function ChatScreen({ route, navigation }) {
  const insets = useSafeAreaInsets();
  const [messages, setMessages] = useState([]);
  const [models, setModels] = useState([]);
  const [selectedModel, setSelectedModel] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [conversations, setConversations] = useState([]);
  const [currentConvoId, setCurrentConvoId] = useState(null);
  const [sidebarVisible, setSidebarVisible] = useState(false);
  const [bannerError, setBannerError] = useState('');

  const flatListRef = useRef(null);
  const abortRef = useRef(null);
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

  const loadModelsList = useCallback(async () => {
    try {
      const saved = await getSelectedModel();
      const data = await getModels();
      const list = data?.models || [];
      setModels(list);
      if (saved) {
        setSelectedModel(saved);
      } else if (data?.defaultModel) {
        setSelectedModel(data.defaultModel);
      } else if (list.length > 0) {
        setSelectedModel(list[0].id);
      }
    } catch {
      // Models list may be unavailable if LLM_API_KEY is still a placeholder
      const saved = await getSelectedModel();
      if (saved) setSelectedModel(saved);
    }
  }, []);

  const loadConversationsList = useCallback(async () => {
    try {
      const data = await getConversations();
      setConversations(data?.conversations || []);
      setBannerError('');
    } catch (err) {
      setBannerError(err.message);
    }
  }, []);

  const loadConversationById = useCallback(async (id) => {
    try {
      const data = await getConversation(id);
      setMessages(data?.messages || []);
      setCurrentConvoId(data?.conversation?._id || id);
      if (data?.conversation?.model) {
        setSelectedModel(data.conversation.model);
      }
      setBannerError('');
    } catch (err) {
      setBannerError(err.message);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadModelsList();
      loadConversationsList();
    }, [loadModelsList, loadConversationsList])
  );

  useEffect(() => {
    const incomingId = route?.params?.conversationId;
    if (incomingId === null) {
      setMessages([]);
      setCurrentConvoId(null);
      navigation.setParams({ conversationId: undefined });
    } else if (incomingId) {
      loadConversationById(incomingId);
      navigation.setParams({ conversationId: undefined });
    }
  }, [route?.params?.conversationId, loadConversationById, navigation]);

  const handleModelChange = async (modelId) => {
    setSelectedModel(modelId);
    await saveSelectedModel(modelId);
  };

  const startNewChat = () => {
    setMessages([]);
    setCurrentConvoId(null);
    closeSidebar();
  };

  const handleSelectConversation = async (convo) => {
    closeSidebar();
    await loadConversationById(convo._id);
  };

  const handleDeleteConversation = (id) => {
    confirmAction('Delete Conversation', 'Remove this conversation from MongoDB?', async () => {
      try {
        await deleteConversationApi(id);
        setConversations((prev) => prev.filter((c) => c._id !== id));
        if (currentConvoId === id) {
          setMessages([]);
          setCurrentConvoId(null);
        }
      } catch (err) {
        setBannerError(err.message);
      }
    });
  };

  const handleSend = async (text) => {
    setBannerError('');
    const userTemp = { _id: tempId(), role: 'user', content: text, timestamp: Date.now() };
    const placeholderAssistant = {
      _id: tempId(),
      role: 'assistant',
      content: '',
      timestamp: Date.now(),
    };

    setMessages((prev) => [...prev, userTemp, placeholderAssistant]);
    setIsLoading(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const result = await sendChatMessage(
        {
          conversationId: currentConvoId || undefined,
          message: text,
          model: selectedModel || undefined,
        },
        controller.signal
      );

      if (result?.conversation?._id) {
        setCurrentConvoId(result.conversation._id);
      }

      setMessages((prev) => {
        const next = prev.slice(0, -2);
        return [...next, result.userMessage, result.assistantMessage];
      });

      await loadConversationsList();
    } catch (err) {
      if (err.name === 'CanceledError' || err.name === 'AbortError' || err.code === 'ERR_CANCELED') {
        setMessages((prev) => prev.slice(0, -1));
      } else {
        setMessages((prev) => {
          const updated = [...prev];
          const lastIdx = updated.length - 1;
          if (updated[lastIdx]?.role === 'assistant') {
            updated[lastIdx] = {
              ...updated[lastIdx],
              content: `Error: ${err.message}`,
            };
          }
          return updated;
        });
      }
    } finally {
      setIsLoading(false);
      abortRef.current = null;
    }
  };

  const handleStop = () => {
    abortRef.current?.abort();
    setIsLoading(false);
  };

  const scrollToEnd = () => {
    setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
  };

  useEffect(() => {
    scrollToEnd();
  }, [messages]);

  useEffect(() => {
    const sub = Keyboard.addListener('keyboardDidShow', scrollToEnd);
    return () => sub.remove();
  }, []);

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.headerBlur}>
        <View style={styles.header}>
          <TouchableOpacity onPress={openSidebar} style={styles.headerBtn}>
            <Ionicons name="menu" size={22} color={gruvbox.fg2} />
          </TouchableOpacity>

          <ModelSelector
            models={models}
            selectedModel={selectedModel}
            onSelect={handleModelChange}
          />

          <TouchableOpacity onPress={startNewChat} style={styles.headerBtn}>
            <Ionicons name="create-outline" size={22} color={gruvbox.aqua} />
          </TouchableOpacity>
        </View>
      </View>

      {bannerError ? (
        <TouchableOpacity
          style={styles.errorBanner}
          onPress={() => navigation.navigate('Settings')}
        >
          <Ionicons name="warning-outline" size={16} color={gruvbox.yellow} />
          <Text style={styles.errorBannerText} numberOfLines={2}>
            {bannerError}
          </Text>
        </TouchableOpacity>
      ) : null}

      {sidebarVisible && (
        <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
          <Animated.View style={[styles.overlayBg, { opacity: overlayAnim }]}>
            <TouchableOpacity
              style={StyleSheet.absoluteFill}
              activeOpacity={1}
              onPress={closeSidebar}
            />
          </Animated.View>

          <Animated.View
            style={[
              styles.sidebar,
              { transform: [{ translateX: sidebarAnim }], paddingTop: insets.top },
            ]}
          >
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
                keyExtractor={(item) => item._id}
                renderItem={({ item }) => (
                  <View
                    style={[
                      styles.convoRow,
                      item._id === currentConvoId && styles.convoItemActive,
                    ]}
                  >
                    <TouchableOpacity
                      style={styles.convoItem}
                      onPress={() => handleSelectConversation(item)}
                      onLongPress={() => handleDeleteConversation(item._id)}
                    >
                      <Ionicons name="chatbubble-outline" size={14} color={gruvbox.fg4} />
                      <Text style={styles.convoText} numberOfLines={1}>
                        {item.title}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => handleDeleteConversation(item._id)}
                      style={styles.convoDeleteBtn}
                    >
                      <Ionicons name="trash-outline" size={15} color={gruvbox.fg4} />
                    </TouchableOpacity>
                  </View>
                )}
                ListEmptyComponent={<Text style={styles.emptyText}>No conversations yet</Text>}
                showsVerticalScrollIndicator={false}
              />
            </View>
          </Animated.View>
        </View>
      )}

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.chatContainer}>
          {messages.length === 0 ? (
            <View style={styles.emptyState}>
              <View style={styles.emptyIconWrap}>
                <Ionicons name="sparkles" size={48} color={gruvbox.aqua} />
              </View>
              <Text style={styles.emptyTitle}>Personal AI</Text>
              <Text style={styles.emptySubtitle}>
                Ask questions or tell me to create, complete, or update your tasks.
              </Text>
            </View>
          ) : (
            <FlatList
              ref={flatListRef}
              data={messages}
              keyExtractor={(item, idx) => item._id || String(idx)}
              renderItem={({ item }) => <ChatMessage message={item} />}
              contentContainerStyle={styles.messageList}
              onContentSizeChange={scrollToEnd}
              showsVerticalScrollIndicator={false}
              keyboardDismissMode="interactive"
              keyboardShouldPersistTaps="handled"
            />
          )}

          <ChatInput onSend={handleSend} isLoading={isLoading} onStop={handleStop} />
        </View>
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
  chatContainer: {
    flex: 1,
    width: '100%',
    maxWidth: 860,
    alignSelf: 'center',
  },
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
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(250, 189, 47, 0.12)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(250, 189, 47, 0.25)',
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  errorBannerText: {
    color: gruvbox.yellow,
    fontSize: 12,
    flex: 1,
  },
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
    lineHeight: 21,
  },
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
  sidebarInner: {
    flex: 1,
    backgroundColor: 'rgba(29, 32, 33, 0.97)',
    paddingTop: 12,
    borderRightWidth: 1,
    borderRightColor: 'rgba(80, 73, 69, 0.4)',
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
  convoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 10,
    borderRadius: 14,
  },
  convoItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingLeft: 14,
    gap: 10,
  },
  convoDeleteBtn: {
    padding: 10,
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
