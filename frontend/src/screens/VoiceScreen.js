import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Easing,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Speech from 'expo-speech';
import {
  ExpoSpeechRecognitionModule,
  useSpeechRecognitionEvent,
} from 'expo-speech-recognition';

import { gruvbox } from '../theme';
import { sendChatMessage } from '../services/api';
import { getSelectedModel } from '../store/localCache';
import { showNotice } from '../utils/platform';
import NeuralNetworkViz from '../components/NeuralNetworkViz';

export default function VoiceScreen() {
  const insets = useSafeAreaInsets();
  const [voiceState, setVoiceState] = useState('idle');
  const [transcript, setTranscript] = useState('');
  const [response, setResponse] = useState('');
  const [actionsSummary, setActionsSummary] = useState([]);
  const [statusText, setStatusText] = useState('Tap the mic to speak');

  const voiceStateRef = useRef('idle');
  const transcriptRef = useRef('');
  const voiceConvoIdRef = useRef(null);

  useEffect(() => {
    voiceStateRef.current = voiceState;
  }, [voiceState]);

  useEffect(() => {
    return () => {
      Speech.stop();
    };
  }, []);

  const micPulse = useRef(new Animated.Value(1)).current;
  const micGlow = useRef(new Animated.Value(0)).current;

  const speakText = useCallback((text) => {
    if (!text) {
      voiceStateRef.current = 'idle';
      setVoiceState('idle');
      setStatusText('Tap the mic to speak');
      return;
    }

    voiceStateRef.current = 'speaking';
    setVoiceState('speaking');
    setStatusText('Speaking...');
    Speech.stop();
    Speech.speak(text, {
      language: 'en-US',
      onDone: () => {
        voiceStateRef.current = 'idle';
        setVoiceState('idle');
        setStatusText('Tap the mic to speak');
      },
      onStopped: () => {
        voiceStateRef.current = 'idle';
        setVoiceState('idle');
        setStatusText('Tap the mic to speak');
      },
      onError: () => {
        voiceStateRef.current = 'idle';
        setVoiceState('idle');
        setStatusText('Tap the mic to speak');
      },
    });
  }, []);

  const handleSpeechResult = useCallback(
    async (text) => {
      if (voiceStateRef.current === 'thinking') return;
      voiceStateRef.current = 'thinking';
      transcriptRef.current = text;
      setTranscript(text);
      setVoiceState('thinking');
      setStatusText('Thinking...');
      setActionsSummary([]);

      try {
        const model = await getSelectedModel();
        const result = await sendChatMessage({
          conversationId: voiceConvoIdRef.current || undefined,
          message: text,
          model: model || undefined,
        });

        if (result?.conversation?._id) {
          voiceConvoIdRef.current = result.conversation._id;
        }

        const replyText = result?.assistantMessage?.content || '';
        const executed = result?.executedActions || [];
        setResponse(replyText);
        setActionsSummary(executed);
        speakText(replyText);
      } catch (err) {
        setResponse(`Error: ${err.message}`);
        setVoiceState('idle');
        setStatusText('Tap the mic to speak');
      }
    },
    [speakText]
  );

  useSpeechRecognitionEvent('result', (event) => {
    const text = event.results?.[0]?.transcript || '';
    transcriptRef.current = text;
    setTranscript(text);
    if (event.isFinal && text.trim()) {
      handleSpeechResult(text.trim());
    }
  });

  useSpeechRecognitionEvent('end', () => {
    if (voiceStateRef.current === 'listening') {
      const captured = transcriptRef.current.trim();
      if (captured) {
        handleSpeechResult(captured);
      } else {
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
        showNotice('Permission needed', 'Microphone permission is required for voice input.');
        return;
      }

      transcriptRef.current = '';
      voiceStateRef.current = 'listening';
      setVoiceState('listening');
      setStatusText('Listening...');
      setTranscript('');
      setResponse('');
      setActionsSummary([]);

      ExpoSpeechRecognitionModule.start({
        lang: 'en-US',
        interimResults: true,
        continuous: false,
      });
    } catch (err) {
      showNotice('Voice Unavailable', err.message || 'Speech recognition is not available on this device.');
      setVoiceState('idle');
      setStatusText('Tap the mic to speak');
    }
  }, []);

  const stopSpeaking = useCallback(() => {
    Speech.stop();
    voiceStateRef.current = 'idle';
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

  const micColor =
    voiceState === 'listening'
      ? gruvbox.red
      : voiceState === 'thinking'
        ? gruvbox.yellow
        : voiceState === 'speaking'
          ? gruvbox.aqua
          : gruvbox.fg2;

  const micBgColor = micGlow.interpolate({
    inputRange: [0, 1],
    outputRange: ['rgba(251, 73, 52, 0.15)', 'rgba(251, 73, 52, 0.35)'],
  });

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <NeuralNetworkViz isActive={voiceState === 'speaking'} />

      <View style={styles.overlay}>
        <View style={styles.topSection}>
          <Text style={styles.assistantTitle}>PERSONAL AI</Text>
          <Text style={styles.statusText}>{statusText}</Text>
        </View>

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
              {actionsSummary.length > 0 && (
                <View style={styles.actionList}>
                  {actionsSummary.map((act, idx) => (
                    <Text key={idx} style={styles.actionItem}>
                      • {act.summary}
                    </Text>
                  ))}
                </View>
              )}
            </View>
          ) : null}
        </View>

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
              <Animated.View style={{ transform: [{ scale: micPulse }] }}>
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
                  : 'Tap to stop speaking'}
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
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
  },
  topSection: {
    alignItems: 'center',
    paddingTop: 72,
  },
  assistantTitle: {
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
    backgroundColor: 'rgba(60, 56, 54, 0.72)',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(80, 73, 69, 0.35)',
  },
  responseText: {
    fontSize: 15,
    color: gruvbox.fg1,
    lineHeight: 22,
  },
  actionList: {
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(168, 153, 132, 0.2)',
    gap: 4,
  },
  actionItem: {
    fontSize: 12,
    color: gruvbox.aqua,
  },
  bottomSection: {
    alignItems: 'center',
    paddingBottom: 56,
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
