import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';

import { gruvbox } from '../theme';
import { getHealth, getSettings, updateSettings } from '../services/api';
import {
  getBackendUrl,
  setBackendUrl,
  getCachedPreferences,
  setCachedPreferences,
  setSelectedModel,
} from '../store/localCache';
import { showNotice } from '../utils/platform';

export default function SettingsScreen() {
  const [backendUrlInput, setBackendUrlInput] = useState('');
  const [userName, setUserName] = useState('User');
  const [assistantName, setAssistantName] = useState('Personal AI');
  const [preferredModel, setPreferredModel] = useState('');

  const [testing, setTesting] = useState(false);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [savedUrlFlag, setSavedUrlFlag] = useState(false);
  const [healthInfo, setHealthInfo] = useState(null);

  const loadAll = useCallback(async () => {
    const [url, cachedPrefs] = await Promise.all([
      getBackendUrl(),
      getCachedPreferences(),
    ]);
    setBackendUrlInput(url);
    setUserName(cachedPrefs.userName || 'User');
    setAssistantName(cachedPrefs.assistantName || 'Personal AI');
    setPreferredModel(cachedPrefs.preferredModel || '');

    if (url) {
      try {
        const data = await getSettings();
        if (data?.preferences) {
          setUserName(data.preferences.userName || 'User');
          setAssistantName(data.preferences.assistantName || 'Personal AI');
          setPreferredModel(data.preferences.preferredModel || '');
          await setCachedPreferences(data.preferences);
        }
      } catch {
        // Use local cached preferences if backend is unreachable
      }
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadAll();
    }, [loadAll])
  );

  const handleSaveBackendUrl = async () => {
    const saved = await setBackendUrl(backendUrlInput);
    setBackendUrlInput(saved);
    setSavedUrlFlag(true);
    setTimeout(() => setSavedUrlFlag(false), 2000);
  };

  const handleTestConnection = async () => {
    const targetUrl = backendUrlInput.trim().replace(/\/$/, '');
    if (!targetUrl || targetUrl.startsWith('YOUR_')) {
      showNotice('Missing Backend URL', 'Enter your Express backend URL first (e.g. http://localhost:5000).');
      return;
    }

    setTesting(true);
    setHealthInfo(null);
    try {
      const data = await getHealth(targetUrl);
      setHealthInfo(data);
    } catch (err) {
      showNotice('Connection Failed', err.message);
    } finally {
      setTesting(false);
    }
  };

  const handleSavePreferences = async () => {
    const payload = {
      userName: userName.trim() || 'User',
      assistantName: assistantName.trim() || 'Personal AI',
      preferredModel: preferredModel.trim(),
    };
    setSavingPrefs(true);
    try {
      await setCachedPreferences(payload);
      if (payload.preferredModel) {
        await setSelectedModel(payload.preferredModel);
      }
      const url = await getBackendUrl();
      if (url) {
        await updateSettings(payload);
      }
      showNotice('Saved', 'Assistant preferences updated.');
    } catch (err) {
      showNotice('Saved locally', `Local cache updated, but backend sync failed: ${err.message}`);
    } finally {
      setSavingPrefs(false);
    }
  };

  const suggestedLocalUrl =
    Platform.OS === 'android' ? 'http://10.0.2.2:5000' : 'http://localhost:5000';

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Settings</Text>

      {/* Backend Connection Section */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Ionicons name="cloud-outline" size={22} color={gruvbox.aqua} />
          <Text style={styles.sectionTitle}>Backend Connection</Text>
        </View>
        <Text style={styles.sectionDesc}>
          Connect to your Node.js + Express backend (HTTPS recommended for production). No database credentials or LLM keys live on the device.
        </Text>

        <Text style={styles.label}>Backend URL</Text>
        <TextInput
          style={styles.input}
          value={backendUrlInput}
          onChangeText={setBackendUrlInput}
          placeholder="https://your-backend.example.com"
          placeholderTextColor={gruvbox.bg4}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
        />

        <TouchableOpacity
          style={styles.presetChip}
          onPress={() => setBackendUrlInput(suggestedLocalUrl)}
        >
          <Text style={styles.presetText}>Use local dev preset: {suggestedLocalUrl}</Text>
        </TouchableOpacity>

        <View style={styles.buttonRow}>
          <TouchableOpacity style={styles.btnSave} onPress={handleSaveBackendUrl}>
            <Ionicons
              name={savedUrlFlag ? 'checkmark-circle' : 'save-outline'}
              size={18}
              color="#fff"
            />
            <Text style={styles.btnText}>{savedUrlFlag ? 'Saved!' : 'Save URL'}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.btnTest}
            onPress={handleTestConnection}
            disabled={testing}
          >
            {testing ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Ionicons name="pulse-outline" size={18} color="#fff" />
            )}
            <Text style={styles.btnText}>{testing ? 'Testing...' : 'Test Health'}</Text>
          </TouchableOpacity>
        </View>

        {healthInfo && (
          <View style={styles.infoBox}>
            <Text style={styles.infoTitle}>Backend Status: {healthInfo.status?.toUpperCase()}</Text>
            <Text style={styles.infoLine}>
              MongoDB Atlas: {healthInfo.database?.connected ? 'Connected' : healthInfo.database?.state}
            </Text>
            <Text style={styles.infoLine}>
              LLM Provider Key: {healthInfo.llmConfigured ? 'Configured' : 'Placeholder / Missing'}
            </Text>
            <Text style={styles.infoLine}>Default Model: {healthInfo.defaultModel}</Text>
          </View>
        )}
      </View>

      {/* Profile / Assistant Preferences (No Auth) */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Ionicons name="person-outline" size={22} color={gruvbox.yellow} />
          <Text style={styles.sectionTitle}>Assistant Profile</Text>
        </View>
        <Text style={styles.sectionDesc}>
          Personalize how your assistant addresses you and which model it defaults to (no login required).
        </Text>

        <Text style={styles.label}>Your Name</Text>
        <TextInput
          style={styles.input}
          value={userName}
          onChangeText={setUserName}
          placeholder="User"
          placeholderTextColor={gruvbox.bg4}
        />

        <Text style={styles.label}>Assistant Name</Text>
        <TextInput
          style={styles.input}
          value={assistantName}
          onChangeText={setAssistantName}
          placeholder="Personal AI"
          placeholderTextColor={gruvbox.bg4}
        />

        <Text style={styles.label}>Preferred Model (optional)</Text>
        <TextInput
          style={styles.input}
          value={preferredModel}
          onChangeText={setPreferredModel}
          placeholder="gpt-4o-mini"
          placeholderTextColor={gruvbox.bg4}
          autoCapitalize="none"
          autoCorrect={false}
        />

        <TouchableOpacity
          style={[styles.btnSave, { marginTop: 6 }]}
          onPress={handleSavePreferences}
          disabled={savingPrefs}
        >
          <Ionicons name="checkmark-done-outline" size={18} color="#fff" />
          <Text style={styles.btnText}>
            {savingPrefs ? 'Saving...' : 'Save Preferences'}
          </Text>
        </TouchableOpacity>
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
    paddingBottom: 40,
    width: '100%',
    maxWidth: 860,
    alignSelf: 'center',
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: gruvbox.fg,
    marginBottom: 18,
  },
  section: {
    backgroundColor: gruvbox.bg0_s,
    borderRadius: 20,
    padding: 20,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: 'rgba(80, 73, 69, 0.3)',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: gruvbox.fg,
  },
  sectionDesc: {
    fontSize: 13,
    color: gruvbox.fg4,
    marginBottom: 14,
    lineHeight: 18,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: gruvbox.fg2,
    marginBottom: 6,
    marginTop: 4,
  },
  input: {
    backgroundColor: gruvbox.bg1,
    borderRadius: 14,
    padding: 13,
    fontSize: 15,
    color: '#fbf1c7',
    borderWidth: 1,
    borderColor: gruvbox.bg2,
    marginBottom: 10,
  },
  presetChip: {
    alignSelf: 'flex-start',
    backgroundColor: gruvbox.bg1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginBottom: 12,
  },
  presetText: {
    color: gruvbox.aqua,
    fontSize: 12,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 10,
  },
  btnSave: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: gruvbox.darkAqua,
    borderRadius: 14,
    padding: 13,
  },
  btnTest: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: gruvbox.darkBlue,
    borderRadius: 14,
    padding: 13,
  },
  btnText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 14,
  },
  infoBox: {
    marginTop: 14,
    backgroundColor: gruvbox.bg1,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(80, 73, 69, 0.3)',
  },
  infoTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: gruvbox.aqua,
    marginBottom: 6,
  },
  infoLine: {
    fontSize: 13,
    color: gruvbox.fg3,
    marginBottom: 3,
  },
});
