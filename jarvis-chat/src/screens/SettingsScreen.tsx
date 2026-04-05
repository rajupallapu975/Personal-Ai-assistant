import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Switch,
  Alert,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';

import { gruvbox } from '../theme';
import { VpsSettings, getVpsSettings, saveVpsSettings } from '../store';
import { testVpsConnection, getVpsInfo, VpsInfo } from '../vps-api';

export default function SettingsScreen() {
  const [host, setHost] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [enabled, setEnabled] = useState(false);
  const [testing, setTesting] = useState(false);
  const [vpsInfo, setVpsInfo] = useState<VpsInfo | null>(null);
  const [saved, setSaved] = useState(false);

  const loadSettings = useCallback(async () => {
    const settings = await getVpsSettings();
    setHost(settings.host);
    setApiKey(settings.apiKey);
    setEnabled(settings.enabled);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadSettings();
    }, [loadSettings])
  );

  const handleSave = async () => {
    const settings: VpsSettings = { host: host.trim(), apiKey: apiKey.trim(), enabled };
    await saveVpsSettings(settings);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleTest = async () => {
    if (!host.trim()) {
      Alert.alert('Missing host', 'Enter your VPS agent URL first.');
      return;
    }

    setTesting(true);
    setVpsInfo(null);

    try {
      const result = await testVpsConnection();
      if (result.ok) {
        // Now try authenticated info
        const tempSettings: VpsSettings = { host: host.trim(), apiKey: apiKey.trim(), enabled: true };
        await saveVpsSettings(tempSettings);

        try {
          const info = await getVpsInfo();
          setVpsInfo(info);
          Alert.alert('Connected!', `Hostname: ${info.hostname}\nUptime: ${info.uptime}\nMemory: ${info.memory.used_percent} used`);
        } catch (authErr: any) {
          Alert.alert('Reachable but auth failed', `Health check passed but /info returned: ${authErr.message}`);
        }

        // Restore previous enabled state
        await saveVpsSettings({ host: host.trim(), apiKey: apiKey.trim(), enabled });
      } else {
        Alert.alert('Connection failed', result.error || 'Could not reach agent');
      }
    } catch (err: any) {
      Alert.alert('Error', err.message);
    } finally {
      setTesting(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Settings</Text>

      {/* VPS Section */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Ionicons name="server-outline" size={22} color={gruvbox.aqua} />
          <Text style={styles.sectionTitle}>VPS Connection</Text>
        </View>
        <Text style={styles.sectionDesc}>
          Connect to your VPS so Jarvis can run commands, install software, and manage services remotely.
        </Text>

        <View style={styles.row}>
          <Text style={styles.label}>Enabled</Text>
          <Switch
            value={enabled}
            onValueChange={setEnabled}
            trackColor={{ false: gruvbox.bg2, true: gruvbox.darkAqua }}
            thumbColor={enabled ? gruvbox.aqua : gruvbox.fg4}
          />
        </View>

        <Text style={styles.label}>Agent URL</Text>
        <TextInput
          style={styles.input}
          value={host}
          onChangeText={setHost}
          placeholder="http://your-vps-ip:3847"
          placeholderTextColor={gruvbox.bg4}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
        />

        <Text style={styles.label}>API Key</Text>
        <TextInput
          style={styles.input}
          value={apiKey}
          onChangeText={setApiKey}
          placeholder="your-agent-api-key"
          placeholderTextColor={gruvbox.bg4}
          autoCapitalize="none"
          autoCorrect={false}
          secureTextEntry
        />

        <View style={styles.buttonRow}>
          <TouchableOpacity style={styles.btnSave} onPress={handleSave}>
            <Ionicons name={saved ? 'checkmark-circle' : 'save-outline'} size={18} color="#fff" />
            <Text style={styles.btnText}>{saved ? 'Saved!' : 'Save'}</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.btnTest} onPress={handleTest} disabled={testing}>
            {testing ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Ionicons name="pulse-outline" size={18} color="#fff" />
            )}
            <Text style={styles.btnText}>{testing ? 'Testing...' : 'Test Connection'}</Text>
          </TouchableOpacity>
        </View>

        {vpsInfo && (
          <View style={styles.infoBox}>
            <Text style={styles.infoTitle}>Server Info</Text>
            <Text style={styles.infoLine}>Hostname: {vpsInfo.hostname}</Text>
            <Text style={styles.infoLine}>Platform: {vpsInfo.platform} ({vpsInfo.arch})</Text>
            <Text style={styles.infoLine}>CPUs: {vpsInfo.cpus}</Text>
            <Text style={styles.infoLine}>Memory: {vpsInfo.memory.used_percent} used of {vpsInfo.memory.total}</Text>
            <Text style={styles.infoLine}>Uptime: {vpsInfo.uptime}</Text>
            <Text style={styles.infoLine}>Load: {vpsInfo.load.join(', ')}</Text>
          </View>
        )}
      </View>

      {/* Instructions */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Ionicons name="book-outline" size={22} color={gruvbox.yellow} />
          <Text style={styles.sectionTitle}>Setup Guide</Text>
        </View>
        <Text style={styles.guideText}>
          1. Copy the <Text style={styles.code}>jarvis-agent</Text> folder to your VPS{'\n\n'}
          2. Run <Text style={styles.code}>npm install && npm start</Text>{'\n\n'}
          3. Copy the API key it prints on startup{'\n\n'}
          4. Enter your VPS IP + port and the API key above{'\n\n'}
          5. Enable the toggle and save{'\n\n'}
          Then tell Jarvis things like:{'\n'}
          <Text style={styles.code}>"check my server status"</Text>{'\n'}
          <Text style={styles.code}>"install nginx on my VPS"</Text>{'\n'}
          <Text style={styles.code}>"show running docker containers"</Text>
        </Text>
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
    padding: 20,
    paddingBottom: 40,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: gruvbox.fg,
    marginBottom: 20,
  },
  section: {
    backgroundColor: gruvbox.bg0_s,
    borderRadius: 20,
    padding: 20,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: 'rgba(80, 73, 69, 0.3)',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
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
    marginBottom: 16,
    lineHeight: 18,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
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
    borderRadius: 16,
    padding: 14,
    fontSize: 15,
    color: '#fbf1c7',
    borderWidth: 1,
    borderColor: gruvbox.bg2,
    marginBottom: 12,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
  btnSave: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: gruvbox.darkAqua,
    borderRadius: 14,
    padding: 14,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 2,
  },
  btnTest: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: gruvbox.darkBlue,
    borderRadius: 14,
    padding: 14,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 2,
  },
  btnText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 14,
  },
  infoBox: {
    marginTop: 16,
    backgroundColor: gruvbox.bg1,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(80, 73, 69, 0.3)',
  },
  infoTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: gruvbox.aqua,
    marginBottom: 8,
  },
  infoLine: {
    fontSize: 13,
    color: gruvbox.fg3,
    marginBottom: 3,
  },
  guideText: {
    fontSize: 13,
    color: gruvbox.fg3,
    lineHeight: 20,
  },
  code: {
    fontFamily: 'monospace',
    color: gruvbox.yellow,
    backgroundColor: gruvbox.bg1,
  },
});
