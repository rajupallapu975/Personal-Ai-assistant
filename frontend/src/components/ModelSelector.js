import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  FlatList,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { gruvbox } from '../theme';

export default function ModelSelector({ models, selectedModel, onSelect }) {
  const [visible, setVisible] = useState(false);

  const displayName = (id) => {
    if (!id) return '';
    const parts = id.split('/');
    return parts[parts.length - 1];
  };

  return (
    <>
      <TouchableOpacity style={styles.trigger} onPress={() => setVisible(true)}>
        <Ionicons name="hardware-chip-outline" size={16} color={gruvbox.aqua} />
        <Text style={styles.triggerText} numberOfLines={1}>
          {displayName(selectedModel) || 'Default model'}
        </Text>
        <Ionicons name="chevron-down" size={14} color={gruvbox.fg4} />
      </TouchableOpacity>

      <Modal visible={visible} transparent animationType="slide">
        <TouchableOpacity
          style={styles.overlay}
          activeOpacity={1}
          onPress={() => setVisible(false)}
        >
          <View style={styles.sheet}>
            <View style={styles.handle} />
            <Text style={styles.sheetTitle}>Select Model</Text>
            <FlatList
              data={models}
              keyExtractor={(item) => item.id}
              ListEmptyComponent={
                <Text style={styles.emptyText}>
                  No models loaded. Check LLM_API_KEY in backend/.env.
                </Text>
              }
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[
                    styles.modelItem,
                    item.id === selectedModel && styles.modelItemSelected,
                  ]}
                  onPress={() => {
                    onSelect(item.id);
                    setVisible(false);
                  }}
                >
                  <Ionicons
                    name={item.id === selectedModel ? 'radio-button-on' : 'radio-button-off'}
                    size={18}
                    color={item.id === selectedModel ? gruvbox.aqua : gruvbox.fg4}
                  />
                  <Text
                    style={[
                      styles.modelText,
                      item.id === selectedModel && styles.modelTextSelected,
                    ]}
                    numberOfLines={1}
                  >
                    {displayName(item.id)}
                  </Text>
                </TouchableOpacity>
              )}
              style={styles.list}
            />
          </View>
        </TouchableOpacity>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: gruvbox.bg1,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
    gap: 6,
    maxWidth: 220,
    borderWidth: 1,
    borderColor: 'rgba(80, 73, 69, 0.3)',
  },
  triggerText: {
    color: gruvbox.fg2,
    fontSize: 13,
    flexShrink: 1,
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: gruvbox.bg0_s,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingBottom: 40,
    maxHeight: '60%',
    borderWidth: 1,
    borderColor: 'rgba(80, 73, 69, 0.3)',
    borderBottomWidth: 0,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: gruvbox.bg4,
    alignSelf: 'center',
    marginTop: 10,
    marginBottom: 12,
  },
  sheetTitle: {
    color: gruvbox.fg0,
    fontSize: 18,
    fontWeight: '700',
    paddingHorizontal: 20,
    marginBottom: 10,
  },
  list: {
    paddingHorizontal: 12,
  },
  emptyText: {
    color: gruvbox.fg4,
    textAlign: 'center',
    paddingVertical: 24,
    paddingHorizontal: 16,
    fontSize: 13,
  },
  modelItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderRadius: 14,
    gap: 10,
    marginBottom: 2,
  },
  modelItemSelected: {
    backgroundColor: gruvbox.bg1,
    borderWidth: 1,
    borderColor: 'rgba(142, 192, 124, 0.2)',
  },
  modelText: {
    color: gruvbox.fg2,
    fontSize: 15,
    flexShrink: 1,
  },
  modelTextSelected: {
    color: gruvbox.aqua,
    fontWeight: '600',
  },
});
