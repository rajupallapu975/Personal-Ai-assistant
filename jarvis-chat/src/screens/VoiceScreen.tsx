import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Easing,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Audio } from 'expo-av';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  ExpoSpeechRecognitionModule,
  useSpeechRecognitionEvent,
} from 'expo-speech-recognition';

import { gruvbox } from '../theme';
import { fetchModels, sendChatMessage } from '../api';
import { buildSystemPrompt, executeAICommands, stripCommandBlocks, stripMarkdown } from '../ai-commands';
import { fetchTtsAudio } from '../vps-api';
import NeuralNetworkViz from '../components/NeuralNetworkViz';

type VoiceState = 'idle' | 'listening' | 'thinking' | 'speaking';

export default function VoiceScreen() {
  const insets = useSafeAreaInsets();
  const [voiceState, setVoiceState] = useState<VoiceState>('idle');
  const [transcript, setTranscript] = useState('');
  const [response, setResponse] = useState('');
  const [selectedModel, setSelectedModel] = useState('');
  const [statusText, setStatusText] = useState('Tap the mic to speak');
  const soundRef = useRef<Audio.Sound | null>(null);
  const voiceStateRef = useRef<VoiceState>('idle');

  // Keep ref in sync so callbacks get the latest state
  useEffect(() => {
    voiceStateRef.current = voiceState;
  }, [voiceState]);

  // Mic button pulse animation
  const micPulse = useRef(new Animated.Value(1)).current;
  const micGlow = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    loadModel();
    Audio.setAudioModeAsync({
      allowsRecordingIOS: false,
      playsInSilentModeIOS: true,
      staysActiveInBackground: false,
    });
  }, []);

  const loadModel = async () => {
    try {
      const saved = await AsyncStorage.getItem('@jarvis_selected_model');
      if (saved) {
        setSelectedModel(saved);
      } else {
        const models = await fetchModels();
        if (models.length > 0) setSelectedModel(models[0].id);
      }
    } catch { }
  };

  // STT event handlers via hooks
  useSpeechRecognitionEvent('result', (event) => {
    const text = event.results[0]?.transcript || '';
    setTranscript(text);
    if (event.isFinal && text.trim()) {
      handleSpeechResult(text.trim());
    }
  });

  useSpeechRecognitionEvent('end', () => {
    // Only reset to idle if we're still in listening state (not already moved to thinking)
    if (voiceStateRef.current === 'listening') {
      if (!transcript.trim()) {
        setVoiceState('idle');
        setStatusText('Tap the mic to speak');
      }
    }
  });

  useSpeechRecognitionEvent('error', (event) => {
    console.warn('STT error:', event.error);
    if (voiceStateRef.current === 'listening') {
      setVoiceState('idle');
      setStatusText('Tap the mic to speak');
    }
  });

  useEffect(() => {
    if (voiceState === 'listening') {
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.timing(micPulse, {
            toValue: 1.15,
            duration: 800,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(micPulse, {
            toValue: 1,
            duration: 800,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ])
      );
      const glow = Animated.loop(
        Animated.sequence([
          Animated.timing(micGlow, {
            toValue: 1,
            duration: 600,
            useNativeDriver: false,
          }),
          Animated.timing(micGlow, {
            toValue: 0,
            duration: 600,
            useNativeDriver: false,
          }),
        ])
      );
      pulse.start();
      glow.start();
      return () => {
        pulse.stop();
        glow.stop();
        micPulse.setValue(1);
        micGlow.setValue(0);
      };
    }
  }, [voiceState]);

  const startListening = useCallback(async () => {
    try {
      const result = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!result.granted) {
        Alert.alert('Permission needed', 'Microphone permission is required for voice input.');
        return;
      }

      setVoiceState('listening');
      setStatusText('Listening...');
      setTranscript('');
      setResponse('');

      ExpoSpeechRecognitionModule.start({
        lang: 'en-US',
        interimResults: true,
        continuous: false,
      });
    } catch (err: any) {
      Alert.alert('STT Error', err.message || 'Speech recognition not available');
      setVoiceState('idle');
      setStatusText('Tap the mic to speak');
    }
  }, []);

  const handleSpeechResult = useCallback(async (text: string) => {
    setTranscript(text);
    setVoiceState('thinking');
    setStatusText('Thinking...');

    try {
      const model = selectedModel || (await AsyncStorage.getItem('@jarvis_selected_model')) || '';
      if (!model) {
        throw new Error('No model selected. Go to Chat tab and pick a model first.');
      }

      const systemPrompt = await buildSystemPrompt();
      const messages = [
        { role: 'system', content: systemPrompt + '\n\nIMPORTANT: Keep your responses concise and conversational since they will be spoken aloud via TTS. Avoid markdown formatting, code blocks, and long lists. Be brief.' },
        { role: 'user', content: text },
      ];

      const fullResponse = await sendChatMessage(
        model,
        messages,
        (chunk) => setResponse(stripCommandBlocks(chunk)),
      );

      await executeAICommands(fullResponse);
      const cleanResponse = stripCommandBlocks(fullResponse);
      setResponse(cleanResponse);

      // Now speak it via Piper TTS
      setVoiceState('speaking');
      setStatusText('Speaking...');

      try {
        const audioUri = await fetchTtsAudio(stripMarkdown(cleanResponse));
        const { sound } = await Audio.Sound.createAsync(
          { uri: audioUri },
          { shouldPlay: true }
        );
        soundRef.current = sound;

        sound.setOnPlaybackStatusUpdate((status) => {
          if (status.isLoaded && status.didJustFinish) {
            setVoiceState('idle');
            setStatusText('Tap the mic to speak');
            sound.unloadAsync();
            soundRef.current = null;
          }
        });
      } catch (ttsErr) {
        console.warn('TTS failed:', ttsErr);
        setVoiceState('idle');
        setStatusText('TTS unavailable — see response above');
      }
    } catch (err: any) {
      setResponse(`Error: ${err.message}`);
      setVoiceState('idle');
      setStatusText('Tap the mic to speak');
    }
  }, [selectedModel]);

  const stopSpeaking = useCallback(() => {
    if (soundRef.current) {
      soundRef.current.stopAsync();
      soundRef.current.unloadAsync();
      soundRef.current = null;
    }
    setVoiceState('idle');
    setStatusText('Tap the mic to speak');
  }, []);

  const handleMicPress = useCallback(() => {
    if (voiceState === 'speaking') {
      stopSpeaking();
    } else if (voiceState === 'listening') {
      ExpoSpeechRecognitionModule.stop();
    } else if (voiceState === 'idle') {
      startListening();
    }
  }, [voiceState, startListening, stopSpeaking]);

  const micColor = voiceState === 'listening'
    ? gruvbox.red
    : voiceState === 'thinking'
      ? gruvbox.yellow
      : voiceState === 'speaking'
        ? gruvbox.aqua
        : gruvbox.fg2;

  const micBgColor = micGlow.interpolate({
    inputRange: [0, 1],
    outputRange: [
      'rgba(251, 73, 52, 0.15)',
      'rgba(251, 73, 52, 0.35)',
    ],
  });

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      {/* Neural Network Background */}
      <NeuralNetworkViz isActive={voiceState === 'speaking'} />

      {/* Status + Response overlay */}
      <View style={styles.overlay}>
        {/* Top status */}
        <View style={styles.topSection}>
          <Text style={styles.jarvisTitle}>JARVIS</Text>
          <Text style={styles.statusText}>{statusText}</Text>
        </View>

        {/* Middle — transcript & response */}
        <View style={styles.middleSection}>
          {transcript ? (
            <View style={styles.transcriptBox}>
              <Text style={styles.transcriptLabel}>You said:</Text>
              <Text style={styles.transcriptText}>{transcript}</Text>
            </View>
          ) : null}

          {response ? (
            <View style={styles.responseBox}>
              <Text style={styles.responseText} numberOfLines={8}>
                {response}
              </Text>
            </View>
          ) : null}
        </View>

        {/* Bottom — Mic button */}
        <View style={styles.bottomSection}>
          <TouchableOpacity
            onPress={handleMicPress}
            activeOpacity={0.7}
            disabled={voiceState === 'thinking'}
          >
            <Animated.View
              style={[
                styles.micButton,
                {
                  backgroundColor:
                    voiceState === 'listening'
                      ? micBgColor
                      : voiceState === 'speaking'
                        ? 'rgba(142, 192, 124, 0.15)'
                        : voiceState === 'thinking'
                          ? 'rgba(250, 189, 47, 0.15)'
                          : 'rgba(60, 56, 54, 0.6)',
                },
              ]}
            >
              <Animated.View
                style={{ transform: [{ scale: micPulse }] }}
              >
                <Ionicons
                  name={
                    voiceState === 'listening'
                      ? 'mic'
                      : voiceState === 'speaking'
                        ? 'stop'
                        : voiceState === 'thinking'
                          ? 'hourglass'
                          : 'mic-outline'
                  }
                  size={36}
                  color={micColor}
                />
              </Animated.View>
            </Animated.View>
          </TouchableOpacity>

          <Text style={styles.micHint}>
            {voiceState === 'idle'
              ? 'Tap to speak'
              : voiceState === 'listening'
                ? 'Listening... tap to stop'
                : voiceState === 'thinking'
                  ? 'Processing...'
                  : 'Tap to stop'}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: gruvbox.bg0_h,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'space-between',
  },
  topSection: {
    alignItems: 'center',
    paddingTop: 80,
  },
  jarvisTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: gruvbox.aqua,
    letterSpacing: 6,
    marginBottom: 8,
  },
  statusText: {
    fontSize: 14,
    color: gruvbox.fg4,
  },
  middleSection: {
    paddingHorizontal: 24,
    gap: 16,
  },
  transcriptBox: {
    backgroundColor: 'rgba(69, 133, 136, 0.15)',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(69, 133, 136, 0.25)',
  },
  transcriptLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: gruvbox.fg4,
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  transcriptText: {
    fontSize: 16,
    color: gruvbox.fg0,
    lineHeight: 22,
  },
  responseBox: {
    backgroundColor: 'rgba(60, 56, 54, 0.6)',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(80, 73, 69, 0.3)',
  },
  responseText: {
    fontSize: 15,
    color: gruvbox.fg1,
    lineHeight: 22,
  },
  bottomSection: {
    alignItems: 'center',
    paddingBottom: 60,
    gap: 14,
  },
  micButton: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'rgba(142, 192, 124, 0.25)',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  micHint: {
    fontSize: 13,
    color: gruvbox.fg4,
    fontWeight: '500',
  },
});
