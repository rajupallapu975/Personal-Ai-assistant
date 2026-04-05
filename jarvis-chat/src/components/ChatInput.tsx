import React, { useState } from 'react';
import {
  View,
  TextInput,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { gruvbox } from '../theme';

interface Props {
  onSend: (text: string) => void;
  isLoading: boolean;
  onStop?: () => void;
}

export default function ChatInput({ onSend, isLoading, onStop }: Props) {
  const [text, setText] = useState('');

  const handleSend = () => {
    const trimmed = text.trim();
    if (!trimmed || isLoading) return;
    onSend(trimmed);
    setText('');
  };

  return (
    <View style={styles.blurWrap}>
      <View style={styles.container}>
        <TextInput
          style={styles.input}
          value={text}
          onChangeText={setText}
          placeholder="Message Jarvis..."
          placeholderTextColor={gruvbox.bg4}
          multiline
          maxLength={8000}
          onSubmitEditing={handleSend}
          blurOnSubmit={false}
        />
        {isLoading ? (
          <TouchableOpacity style={styles.sendButton} onPress={onStop}>
            <Ionicons name="stop-circle" size={26} color={gruvbox.red} />
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[styles.sendButton, text.trim() ? styles.sendButtonActive : styles.sendButtonDisabled]}
            onPress={handleSend}
            disabled={!text.trim()}
          >
            <Ionicons
              name="arrow-up-circle"
              size={28}
              color={text.trim() ? gruvbox.aqua : gruvbox.bg3}
            />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  blurWrap: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(80, 73, 69, 0.3)',
    backgroundColor: 'rgba(29, 32, 33, 0.98)',
    overflow: 'hidden',
  },
  container: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  input: {
    flex: 1,
    backgroundColor: gruvbox.bg1,
    borderRadius: 24,
    paddingHorizontal: 18,
    paddingVertical: 12,
    color: '#fbf1c7',
    fontSize: 16,
    maxHeight: 120,
    borderWidth: 1,
    borderColor: gruvbox.bg3,
  },
  sendButton: {
    marginLeft: 10,
    width: 46,
    height: 46,
    borderRadius: 23,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendButtonActive: {
    backgroundColor: 'rgba(142, 192, 124, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(142, 192, 124, 0.3)',
  },
  sendButtonDisabled: {
    opacity: 0.3,
  },
});
