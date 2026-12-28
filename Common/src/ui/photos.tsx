// Showing a haul's item photos: the first photo with a "+2" badge when there
// are more, and a full-screen viewer to swipe through them all.
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { FlatList, Image, Modal, Pressable, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RemoteImage } from './components';
import { colors } from './theme';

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

/** Full-screen photos to swipe through, with "2 of 3" and a close button. */
export function PhotoViewer({ urls, visible, onClose }: { urls: string[]; visible: boolean; onClose: () => void }) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(0);
  return (
    <Modal visible={visible} animationType="fade" onRequestClose={onClose} onShow={() => setIndex(0)}>
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        <FlatList
          data={urls}
          keyExtractor={(u) => u}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
          onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
          renderItem={({ item }) => (
            <Image source={{ uri: item }} style={{ width, height: '100%' }} resizeMode="contain" />
          )}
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
