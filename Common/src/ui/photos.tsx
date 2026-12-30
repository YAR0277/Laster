// Showing a haul's item photos: the first photo with a "+2" badge when there
// are more, and a full-screen viewer to swipe through them all.
import { Ionicons } from '@expo/vector-icons';
import { useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Image, Modal, Pressable, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RemoteImage } from './components';
import { colors } from './theme';
import { uiLog } from './uiLog';

/**
 * The first item photo, square, with "+N" when there are more. Tapping it
 * opens all of them, unless `tappable` is false (in a list row that opens the
 * haul instead).
 */
export function ItemPhotos({ urls, size, tappable = true }: { urls: string[]; size: number; tappable?: boolean }) {
  const [open, setOpen] = useState(false);
  const thumb = (
    <View>
      <RemoteImage uri={urls[0]} style={{ width: size, height: size, borderRadius: 12 }} />
      {urls.length > 1 ? (
        <View
          style={{
            position: 'absolute',
            right: 4,
            bottom: 4,
            backgroundColor: 'rgba(17,24,39,0.8)',
            borderRadius: 10,
            paddingHorizontal: 6,
            paddingVertical: 1,
          }}
        >
          <Text style={{ color: '#fff', fontWeight: '800', fontSize: 13 }}>+{urls.length - 1}</Text>
        </View>
      ) : null}
    </View>
  );
  if (!tappable || !urls.length) return thumb;
  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={urls.length > 1 ? `Show all ${urls.length} photos` : 'Show the photo'}
        style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
      >
        {thumb}
      </Pressable>
      <PhotoViewer urls={urls} visible={open} onClose={() => setOpen(false)} />
    </>
  );
}

/**
 * One photo of the viewer. Phone photos can be several MB, so on a phone
 * connection the next one may take a while: show a spinner until it is in,
 * and a way to try again if it fails.
 */
function ViewerPage({ uri, width, height, n }: { uri: string; width: number; height: number; n: string }) {
  const [state, setState] = useState<'loading' | 'shown' | 'failed'>('loading');
  const [attempt, setAttempt] = useState(0);
  const started = useRef(Date.now());
  return (
    <View style={{ width, height, alignItems: 'center', justifyContent: 'center' }}>
      <Image
        key={attempt}
        source={{ uri }}
        style={{ width, height }}
        resizeMode="contain"
        onLoad={() => {
          setState('shown');
          uiLog.log(`Photo viewer: photo ${n} shown after ${((Date.now() - started.current) / 1000).toFixed(1)} s`, attempt ? `(try ${attempt + 1})` : '');
        }}
        onError={(e) => {
          setState('failed');
          uiLog.warn(`Photo viewer: photo ${n} did not load after ${((Date.now() - started.current) / 1000).toFixed(1)} s:`, e.nativeEvent?.error ?? '', uri.split('/').pop());
        }}
      />
      {state === 'loading' ? <ActivityIndicator size="large" color="#fff" style={{ position: 'absolute' }} /> : null}
      {state === 'failed' ? (
        <Pressable
          onPress={() => {
            uiLog.log(`Photo viewer: try again on photo ${n}`);
            started.current = Date.now();
            setState('loading');
            setAttempt((k) => k + 1);
          }}
          accessibilityRole="button"
          style={{ position: 'absolute', alignItems: 'center', gap: 8, padding: 24 }}
        >
          <Ionicons name="cloud-offline-outline" size={36} color="#fff" />
          <Text style={{ color: '#fff', textAlign: 'center' }}>This photo did not load. Tap to try again.</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Full-screen photos to swipe through, with "2 of 3" and a close button. */
export function PhotoViewer({ urls, visible, onClose }: { urls: string[]; visible: boolean; onClose: () => void }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(0);
  return (
    <Modal
      visible={visible}
      animationType="fade"
      onRequestClose={onClose}
      onShow={() => {
        setIndex(0);
        uiLog.log(`Photo viewer: opened with ${urls.length} photo(s)`);
        // Start loading the others while the first one is looked at.
        urls.slice(1).forEach((u) => void Image.prefetch(u).catch(() => undefined));
      }}
    >
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        <FlatList
          data={urls}
          keyExtractor={(u) => u}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
          onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
          renderItem={({ item, index: i }) => <ViewerPage uri={item} width={width} height={height} n={`${i + 1} of ${urls.length}`} />}
        />
        <View
          style={{
            position: 'absolute',
            top: insets.top + 8,
            left: 16,
            right: 16,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Text style={{ color: '#fff', fontWeight: '700', fontSize: 16 }}>
            {urls.length > 1 ? `${index + 1} of ${urls.length}` : ''}
          </Text>
          <Pressable
            onPress={onClose}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Close"
            style={{ backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 20, padding: 6 }}
          >
            <Ionicons name="close" size={26} color="#fff" />
          </Pressable>
        </View>
        {urls.length > 1 ? (
          <Text style={{ position: 'absolute', bottom: insets.bottom + 20, alignSelf: 'center', color: colors.faint }}>
            Swipe to see the others
          </Text>
        ) : null}
      </View>
    </Modal>
  );
}
