// In-app chat between a haul's customer and driver, ported from the shared
// design (packages/shared/src/ui/haul-widgets.tsx, ChatView). Messages live in
// public.messages and arrive live through Supabase Realtime.
import type { SupabaseClient } from '@supabase/supabase-js';
import React, { useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { KeyboardRoom, Notice, Row, T } from './components';
import { timeAgo } from './haul';
import { colors, radius } from './theme';
import { errText, uiLog } from './uiLog';

export type ChatMessage = { id: string; trip_id: string; sender_id: string; body: string; created_at: string };

/** Live chat for a haul. `canSend` is false once the haul is over. */
export function ChatView({
  supabase,
  tripID,
  me,
  otherName,
  canSend = true,
}: {
  supabase: SupabaseClient;
  tripID: string;
  me: string | undefined;
  otherName: string;
  canSend?: boolean;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const listRef = useRef<FlatList<ChatMessage>>(null);

  useEffect(() => {
    let live = true;
    uiLog.log('Chat opened:', tripID, canSend ? '(open)' : '(closed)');
    const add = (m: ChatMessage) =>
      setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m].sort((a, b) => a.created_at.localeCompare(b.created_at))));
    void supabase
      .from('messages')
      .select('*')
      .eq('trip_id', tripID)
      .order('created_at')
      .then(({ data, error: e }) => {
        if (!live) return;
        if (e) {
          uiLog.error('Chat: messages could not be loaded:', tripID, e.message);
          setError('Messages could not be loaded. Check your connection.');
        } else if (data) {
          uiLog.log(`Chat: ${data.length} message(s) loaded:`, tripID);
          (data as ChatMessage[]).forEach(add);
        }
      });
    const ch = supabase
      .channel(`chat:${tripID}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `trip_id=eq.${tripID}` }, (p) => {
        const m = p.new as ChatMessage;
        if (m.sender_id !== me) {
          const delay = ((Date.now() - new Date(m.created_at).getTime()) / 1000).toFixed(1);
          uiLog.log(`Chat: message received (${m.body.length} chars, ${delay} s after it was sent):`, tripID);
        }
        add(m);
      })
      .subscribe((status, err) => uiLog.log('Chat Realtime status:', status, tripID, err ? errText(err) : ''));
    return () => {
      live = false;
      void supabase.removeChannel(ch);
    };
  }, [tripID, supabase]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const t = setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 50);
    return () => clearTimeout(t);
  }, [messages.length]);

  const send = async () => {
    const body = text.trim();
    if (!body || !me || sending) return;
    setText('');
    setError(null);
    setSending(true);
    const started = Date.now();
    const { data, error: e } = await supabase.from('messages').insert({ trip_id: tripID, sender_id: me, body }).select().single();
    setSending(false);
    const secs = ((Date.now() - started) / 1000).toFixed(1);
    if (e) {
      uiLog.error(`Chat: message not sent (${body.length} chars, ${secs} s):`, tripID, e.message);
      setError('The message could not be sent. Please try again.');
      setText(body);
      return;
    }
    uiLog.log(`Chat: message sent (${body.length} chars, ${secs} s):`, tripID);
    const m = data as ChatMessage;
    setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['bottom']}>
      <KeyboardRoom>
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ padding: 16, gap: 8 }}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
          ListEmptyComponent={
            <T muted center>
              Say hi to {otherName}. Messages are kept with the haul record.
            </T>
          }
          renderItem={({ item }) => {
            const mine = item.sender_id === me;
            return (
              <View style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '80%' }}>
                <View
                  style={{
                    backgroundColor: mine ? colors.brand : colors.card,
                    borderRadius: radius.lg,
                    paddingVertical: 9,
                    paddingHorizontal: 13,
                  }}
                >
                  <Text style={{ color: mine ? '#fff' : colors.ink, fontSize: 15 }}>{item.body}</Text>
                </View>
                <Text style={{ fontSize: 11, color: colors.faint, marginTop: 2, alignSelf: mine ? 'flex-end' : 'flex-start' }}>
                  {timeAgo(item.created_at)}
                </Text>
              </View>
            );
          }}
        />
        {error ? (
          <View style={{ paddingHorizontal: 16 }}>
            <Notice kind="danger" text={error} />
          </View>
        ) : null}
        {canSend ? (
          <Row style={{ padding: 12, borderTopWidth: 1, borderColor: colors.line, backgroundColor: colors.card }}>
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder={`Message ${otherName}`}
              placeholderTextColor={colors.faint}
              style={{
                flex: 1,
                backgroundColor: colors.bg,
                borderRadius: radius.pill,
                paddingHorizontal: 16,
                paddingVertical: 10,
                fontSize: 16,
                color: colors.ink,
              }}
              maxLength={2000}
              onSubmitEditing={send}
              returnKeyType="send"
              submitBehavior="submit"
            />
            <Pressable
              onPress={send}
              disabled={sending || !text.trim()}
              accessibilityRole="button"
              accessibilityLabel="Send"
              style={({ pressed }) => ({
                backgroundColor: colors.brand,
                borderRadius: radius.pill,
                paddingHorizontal: 16,
                paddingVertical: 10,
                opacity: sending || !text.trim() ? 0.5 : pressed ? 0.8 : 1,
              })}
            >
              <Text style={{ color: '#fff', fontWeight: '700' }}>Send</Text>
            </Pressable>
          </Row>
        ) : (
          <View style={{ padding: 16 }}>
            <T muted center small>
              Chat is closed for this haul.
            </T>
          </View>
        )}
      </KeyboardRoom>
    </SafeAreaView>
  );
}
