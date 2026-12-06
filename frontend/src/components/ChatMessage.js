import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Markdown from 'react-native-markdown-display';
import { gruvbox } from '../theme';
import TypingIndicator from './TypingIndicator';

export default function ChatMessage({ message }) {
  const isUser = message.role === 'user';
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(isUser ? 30 : -30)).current;
  const actions = Array.isArray(message.executedActions) ? message.executedActions : [];

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 280,
        useNativeDriver: true,
      }),
      Animated.spring(slideAnim, {
        toValue: 0,
        tension: 80,
        friction: 12,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  return (
    <Animated.View
      style={[
        styles.container,
        isUser ? styles.userContainer : styles.assistantContainer,
        { opacity: fadeAnim, transform: [{ translateX: slideAnim }] },
      ]}
    >
      <View style={[styles.bubble, isUser ? styles.userBubble : styles.assistantBubble]}>
        {isUser ? (
          <Text style={styles.userText}>{message.content}</Text>
        ) : message.content ? (
          <>
            <Markdown style={markdownStyles}>{message.content}</Markdown>
            {actions.length > 0 && (
              <View style={styles.actionsWrap}>
                {actions.map((act, idx) => (
                  <View key={`${act.action}-${idx}`} style={styles.actionBadge}>
                    <Ionicons
                      name={act.success ? 'checkmark-circle' : 'alert-circle'}
                      size={13}
                      color={act.success ? gruvbox.aqua : gruvbox.yellow}
                    />
                    <Text style={styles.actionText}>{act.summary}</Text>
                  </View>
                ))}
              </View>
            )}
          </>
        ) : (
          <TypingIndicator />
        )}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 14,
    paddingVertical: 3,
  },
  userContainer: {
    alignItems: 'flex-end',
  },
  assistantContainer: {
    alignItems: 'flex-start',
  },
  bubble: {
    maxWidth: '85%',
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
  },
  userBubble: {
    backgroundColor: 'rgba(69, 133, 136, 0.65)',
    borderBottomRightRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(69, 133, 136, 0.35)',
  },
  assistantBubble: {
    backgroundColor: 'rgba(60, 56, 54, 0.75)',
    borderBottomLeftRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(80, 73, 69, 0.4)',
  },
  userText: {
    color: gruvbox.fg0,
    fontSize: 15,
    lineHeight: 22,
  },
  actionsWrap: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(168, 153, 132, 0.2)',
    gap: 4,
  },
  actionBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actionText: {
    color: gruvbox.fg2,
    fontSize: 12,
    flexShrink: 1,
  },
});

const markdownStyles = StyleSheet.create({
  body: {
    color: gruvbox.fg1,
    fontSize: 15,
    lineHeight: 21,
  },
  heading1: {
    color: gruvbox.yellow,
    fontSize: 22,
    fontWeight: 'bold',
    marginVertical: 6,
  },
  heading2: {
    color: gruvbox.yellow,
    fontSize: 19,
    fontWeight: 'bold',
    marginVertical: 5,
  },
  heading3: {
    color: gruvbox.orange,
    fontSize: 17,
    fontWeight: 'bold',
    marginVertical: 4,
  },
  code_inline: {
    backgroundColor: gruvbox.bg2,
    color: gruvbox.aqua,
    borderRadius: 4,
    paddingHorizontal: 4,
    fontFamily: 'monospace',
    fontSize: 14,
  },
  fence: {
    backgroundColor: gruvbox.bg0_h,
    borderColor: gruvbox.bg3,
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
    marginVertical: 6,
  },
  code_block: {
    color: gruvbox.fg2,
    fontFamily: 'monospace',
    fontSize: 13,
  },
  link: {
    color: gruvbox.blue,
    textDecorationLine: 'underline',
  },
  strong: {
    color: gruvbox.orange,
    fontWeight: 'bold',
  },
  em: {
    color: gruvbox.purple,
    fontStyle: 'italic',
  },
  blockquote: {
    backgroundColor: gruvbox.bg0_s,
    borderLeftColor: gruvbox.gray,
    borderLeftWidth: 3,
    paddingLeft: 10,
    marginVertical: 6,
  },
  list_item: {
    color: gruvbox.fg1,
    marginVertical: 2,
  },
  bullet_list_icon: {
    color: gruvbox.aqua,
  },
  ordered_list_icon: {
    color: gruvbox.aqua,
  },
});
