import { MaterialCommunityIcons, MaterialIcons } from '@expo/vector-icons';
import * as Speech from 'expo-speech';
import React, { useEffect, useRef, useState } from 'react';
import {
    FlatList,
    KeyboardAvoidingView, Platform,
    StyleSheet,
    Text,
    TextInput, TouchableOpacity,
    View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MessageBubble } from '../components/MessageBubble';
import { useChat } from '../hooks/useChat';
import { useVoiceDictation } from '../hooks/useVoiceDictation';

export const ChatScreen: React.FC = () => {
  const [inputText, setInputText] = useState('');
  const [speechEnabled, setSpeechEnabled] = useState(true);
  const flatListRef = useRef<FlatList>(null);
  const { messages, isLoading, error, sendMessage, clearChat } = useChat();
  const lastSpokenMessageIdRef = useRef<string | null>(null);
  const {
    isStarting,
    isListening,
    isTranscribing,
    error: dictationError,
    isSupported,
    start,
    stop,
  } = useVoiceDictation();

  useEffect(() => {
    return () => {
      Speech.stop();
    };
  }, []);

  useEffect(() => {
    if (!speechEnabled) {
      Speech.stop();
      return;
    }

    const lastAssistantMessage = [...messages].reverse().find(message => message.role === 'assistant');

    if (!lastAssistantMessage) {
      return;
    }

    if (lastSpokenMessageIdRef.current === lastAssistantMessage.id) {
      return;
    }

    lastSpokenMessageIdRef.current = lastAssistantMessage.id;
    Speech.stop();
    Speech.speak(stripMarkdownForSpeech(lastAssistantMessage.content), {
      language: 'es-ES',
      pitch: 1,
      rate: 0.98,
    });
  }, [messages, speechEnabled]);

  const handleSend = async () => {
    if (!inputText.trim() || isLoading) return;
    const text = inputText;
    setInputText('');
    await sendMessage(text);
    flatListRef.current?.scrollToEnd({ animated: true });
  };

  const handleDictationPress = async () => {
    if (!isSupported) {
      return;
    }

    if (isListening) {
      const dictatedText = await stop();
      if (dictatedText.trim()) {
        setInputText(currentText => {
          if (!currentText.trim()) {
            return dictatedText.trim();
          }

          return `${currentText.trimEnd()} ${dictatedText.trim()}`;
        });
      }
      return;
    }

    await start();
  };

  const isSendDisabled = !inputText.trim() || isLoading || isTranscribing || isStarting;

  const handleClearChat = () => {
    Speech.stop();
    lastSpokenMessageIdRef.current = null;
    clearChat();
  };

  const handleToggleSpeech = () => {
    setSpeechEnabled(currentEnabled => {
      const nextEnabled = !currentEnabled;

      if (!nextEnabled) {
        Speech.stop();
      }

      return nextEnabled;
    });
  };

  const renderHeader = () => (
    <View style={styles.headerCard}>
      <View style={styles.headerLeft}>
        <View style={styles.logoWrap}>
          <MaterialIcons name="auto-awesome" size={22} color="#FFFFFF" />
          <View style={styles.logoDot} />
        </View>
        <View>
          <Text style={styles.headerTitle}>Gemini</Text>
          <Text style={styles.headerSubtitle}>Creative Intelligence</Text>
        </View>
      </View>
      <View style={styles.headerActions}>
        <TouchableOpacity style={styles.headerActionButton} onPress={handleToggleSpeech}>
          <MaterialIcons
            name={speechEnabled ? 'volume-up' : 'volume-off'}
            size={22}
            color={speechEnabled ? '#ADC7FF' : '#C1C6D6'}
          />
        </TouchableOpacity>
        <TouchableOpacity style={styles.headerActionButton} onPress={handleClearChat}>
          <MaterialCommunityIcons name="delete-outline" size={22} color="#C1C6D6" />
        </TouchableOpacity>
        {/* settings icon removed per design request */}
      </View>
    </View>
  );

  const renderEmptyState = () => (
    <View style={styles.emptyState}>
      <View style={styles.emptyIconWrap}>
        <MaterialIcons name="auto-awesome" size={26} color="#ADC7FF" />
      </View>
      <Text style={styles.emptyTitle}>Gemini listo para ayudarte</Text>
      <Text style={styles.emptyText}>
        Escribe, dicta o pide código, ideas y explicaciones. La IA responderá con formato markdown.
      </Text>
      <View style={styles.chipsRow}>
        {['Explain this code', 'Brainstorm ideas', 'Write a summary'].map(chip => (
          <TouchableOpacity key={chip} style={styles.chipButton} onPress={() => setInputText(chip)}>
            <Text style={styles.chipText}>{chip}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

  const renderFooter = () => (
    <View style={styles.footerWrapper}>
      <Text style={styles.disclaimer}>
        Gemini may display inaccurate info • Double-check responses
      </Text>
      <View style={styles.composerCard}>
        <TextInput
          style={styles.input}
          value={inputText}
          onChangeText={setInputText}
          placeholder='Ask Gemini anything...'
          placeholderTextColor='rgba(225,226,235,0.35)'
          multiline
          onSubmitEditing={handleSend}
        />
        <View style={styles.composerActions}>
          <TouchableOpacity
            style={[
              styles.micButton,
              (!isSupported || isLoading || isTranscribing || isStarting) && styles.micButtonDisabled,
              isListening && styles.micButtonActive,
            ]}
            onPress={handleDictationPress}
            disabled={!isSupported || isLoading || isTranscribing || isStarting}
          >
            <MaterialIcons
              name={isListening ? 'mic-off' : 'mic'}
              size={22}
              color={isListening ? '#FFFFFF' : '#C1C6D6'}
            />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.sendButton, isSendDisabled && styles.sendButtonDisabled]}
            onPress={handleSend}
            disabled={isSendDisabled}
          >
            <MaterialIcons name="send" size={18} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </View>
      {!isSupported && (
        <View style={styles.dictationHintContainer}>
          <Text style={styles.dictationHintText}>
            El dictado por voz usa grabación local y Gemini, así que funciona en Expo Go con permiso de micrófono.
          </Text>
        </View>
      )}
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.backgroundLayer}>
        <View style={styles.auraOne} />
        <View style={styles.auraTwo} />
        <View style={styles.auraThree} />
      </View>
      <View style={styles.contentShell}>
        {renderHeader()}
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <FlatList
            ref={flatListRef}
            data={messages}
            keyExtractor={item => item.id}
            renderItem={({ item }) => <MessageBubble message={item} />}
            contentContainerStyle={[
              styles.messagesList,
              messages.length === 0 && styles.messagesListEmpty,
            ]}
            ListEmptyComponent={renderEmptyState}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          />
          {isLoading && (
            <View style={styles.typingRow}>
              <View style={styles.aiAvatar}>
                <MaterialIcons name="auto-awesome" size={18} color="#FFFFFF" />
              </View>
              <View style={styles.typingBubble}>
                <View style={styles.typingDots}>
                  <View style={styles.typingDot} />
                  <View style={[styles.typingDot, styles.typingDotMiddle]} />
                  <View style={styles.typingDot} />
                </View>
              </View>
            </View>
          )}
          {error && (
            <View style={styles.errorContainer}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}
          {dictationError && (
            <View style={styles.errorContainer}>
              <Text style={styles.errorText}>{dictationError}</Text>
            </View>
          )}
          {renderFooter()}
        </KeyboardAvoidingView>
      </View>
    </SafeAreaView>
  );
};

const stripMarkdownForSpeech = (content: string) => {
  return content
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^>\s+/gm, '')
    .replace(/^[-*+]\s+/gm, '')
    .replace(/^\d+\.\s+/gm, '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[(.*?)\]\((.*?)\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0A0C10' },
  backgroundLayer: {
    ...StyleSheet.absoluteFillObject,
    overflow: 'hidden',
  },
  auraOne: {
    position: 'absolute',
    top: -80,
    left: -60,
    width: 220,
    height: 220,
    borderRadius: 220,
    backgroundColor: 'rgba(26, 115, 232, 0.12)',
  },
  auraTwo: {
    position: 'absolute',
    bottom: 120,
    right: -70,
    width: 240,
    height: 240,
    borderRadius: 240,
    backgroundColor: 'rgba(96, 22, 188, 0.18)',
  },
  auraThree: {
    position: 'absolute',
    top: '38%',
    left: '18%',
    width: 180,
    height: 180,
    borderRadius: 180,
    backgroundColor: 'rgba(0, 218, 243, 0.06)',
  },
  contentShell: {
    flex: 1,
    paddingTop: 12,
  },
  flex: { flex: 1 },
  headerCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginHorizontal: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 24,
    backgroundColor: 'rgba(31, 34, 41, 0.55)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 8,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  logoWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#1a73e8',
    shadowColor: '#1a73e8',
    shadowOpacity: 0.3,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 5,
  },
  logoDot: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 8,
    height: 8,
    borderRadius: 999,
    backgroundColor: '#00daf3',
    borderWidth: 1.5,
    borderColor: '#0A0C10',
  },
  headerTitle: {
    color: '#E1E2EB',
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  headerSubtitle: {
    color: 'rgba(193,198,214,0.6)',
    fontSize: 10,
    letterSpacing: 2,
    textTransform: 'uppercase',
    marginTop: -2,
  },
  headerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  headerActionButton: {
    width: 38,
    height: 38,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  messagesList: {
    paddingTop: 18,
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  messagesListEmpty: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  typingRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 8,
  },
  aiAvatar: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: 'rgba(96, 22, 188, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#1a73e8',
    shadowOpacity: 0.15,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  typingBubble: {
    backgroundColor: 'rgba(39, 42, 49, 0.55)',
    borderWidth: 1,
    borderColor: 'rgba(173, 199, 255, 0.12)',
    borderRadius: 20,
    borderTopLeftRadius: 4,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  typingDots: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
  },
  typingDot: {
    width: 7,
    height: 7,
    borderRadius: 999,
    backgroundColor: '#ADC7FF',
    opacity: 0.45,
  },
  typingDotMiddle: {
    backgroundColor: '#D5BAFF',
    opacity: 0.9,
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 8,
  },
  loadingText: { color: '#C1C6D6', fontSize: 14 },
  errorContainer: {
    marginHorizontal: 16,
    marginBottom: 8,
    padding: 12,
    backgroundColor: 'rgba(147, 0, 10, 0.25)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,180,171,0.12)',
  },
  errorText: { color: '#FFB4AB', fontSize: 14 },
  dictationHintContainer: {
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  dictationHintText: {
    color: 'rgba(225,226,235,0.45)',
    fontSize: 13,
  },
  footerWrapper: {
    paddingTop: 8,
    paddingBottom: Platform.OS === 'ios' ? 8 : 12,
  },
  disclaimer: {
    textAlign: 'center',
    color: 'rgba(225,226,235,0.35)',
    fontSize: 9,
    letterSpacing: 1.8,
    textTransform: 'uppercase',
    marginBottom: 12,
  },
  composerCard: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginHorizontal: 16,
    padding: 10,
    paddingLeft: 8,
    gap: 8,
    borderRadius: 28,
    backgroundColor: 'rgba(31, 34, 41, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 10,
  },
  composerIconButton: {
    width: 46,
    height: 46,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  input: {
    flex: 1,
    minHeight: 46,
    maxHeight: 120,
    borderWidth: 0,
    paddingHorizontal: 2,
    paddingVertical: 10,
    fontSize: 16,
    backgroundColor: 'transparent',
    color: '#E1E2EB',
  },
  composerActions: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    marginBottom: 1,
  },
  micButton: {
    borderRadius: 20,
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  micButtonActive: { backgroundColor: '#1a73e8' },
  micButtonDisabled: { opacity: 0.45 },
  sendButton: {
    backgroundColor: '#1a73e8',
    borderRadius: 999,
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#1a73e8',
    shadowOpacity: 0.3,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  sendButtonDisabled: { opacity: 0.4 },
  emptyState: {
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 28,
    gap: 14,
  },
  emptyIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(31, 34, 41, 0.75)',
    borderWidth: 1,
    borderColor: 'rgba(173, 199, 255, 0.12)',
  },
  emptyTitle: {
    color: '#E1E2EB',
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptyText: {
    color: 'rgba(225,226,235,0.72)',
    textAlign: 'center',
    lineHeight: 22,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
    marginTop: 6,
  },
  chipButton: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  chipText: {
    color: '#C1C6D6',
    fontSize: 12,
    fontWeight: '600',
  },
});
