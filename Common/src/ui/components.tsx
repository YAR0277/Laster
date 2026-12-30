// Laster UI kit, ported from the shared design (packages/shared/src/ui).
// Photos here are public URLs (Laster stores trips.cargo_photo and similar
// as public storage URLs), so images take a `uri` instead of a bucket path.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { router, usePathname } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ImageStyle,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, radius } from './theme';
import { errText, kb, uiLog } from './uiLog';

// ---------- Layout ----------

/**
 * Keeps its content clear of the keyboard. Android apps are edge-to-edge, so
 * the window no longer shrinks for the keyboard: the view has to make room
 * itself (behavior "padding" on both platforms, as Expo's keyboard guide
 * says). React Native measures the view against its parent, so we pass the
 * view's real distance from the top of the screen (under a header or the
 * status bar) as the offset.
 */
export function KeyboardRoom({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const ref = useRef<React.ComponentRef<typeof View>>(null);
  const [top, setTop] = useState(0);
  return (
    <View
      ref={ref}
      style={[{ flex: 1 }, style]}
      onLayout={() => ref.current?.measureInWindow((_x: number, y: number) => setTop(Math.max(0, Math.round(y))))}
    >
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" keyboardVerticalOffset={top}>
        {children}
      </KeyboardAvoidingView>
    </View>
  );
}
export function Screen({
  children,
  scroll = true,
  padded = true,
  style,
  edges = ['top'],
  refreshControl,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  padded?: boolean;
  style?: StyleProp<ViewStyle>;
  edges?: ('top' | 'bottom' | 'left' | 'right')[];
  refreshControl?: React.ReactElement<any>;
}) {
  const inner = padded ? { padding: 20, gap: 16 } : undefined;
  return (
    <SafeAreaView style={[{ flex: 1, backgroundColor: colors.bg }, style]} edges={edges}>
      <KeyboardRoom>
        {scroll ? (
          <ScrollView
            contentContainerStyle={[inner, { paddingBottom: 48 }]}
            keyboardShouldPersistTaps="handled"
            refreshControl={refreshControl}
          >
            {children}
          </ScrollView>
        ) : (
          <View style={[{ flex: 1 }, inner]}>{children}</View>
        )}
      </KeyboardRoom>
    </SafeAreaView>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function Row({ children, style, gap = 8 }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; gap?: number }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>;
}

export function Divider() {
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.line, marginVertical: 4 }} />;
}

// ---------- Text ----------
export function H1({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[s.h1, style]}>{children}</Text>;
}

export function H2({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[s.h2, style]}>{children}</Text>;
}

export function T({ children, style, muted, bold, small, center, numberOfLines }: {
  children: React.ReactNode;
  style?: StyleProp<TextStyle>;
  muted?: boolean;
  bold?: boolean;
  small?: boolean;
  center?: boolean;
  numberOfLines?: number;
}) {
  return (
    <Text
      numberOfLines={numberOfLines}
      style={[
        s.body,
        muted && { color: colors.muted },
        bold && { fontWeight: '700' },
        small && { fontSize: 13 },
        center && { textAlign: 'center' },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

// ---------- Controls ----------
type BtnKind = 'primary' | 'secondary' | 'danger' | 'dangerOutline' | 'ghost' | 'dark';

/** Shows a spinner while an async onPress is running. */
export function Button({ title, onPress, kind = 'primary', loading, disabled, style, small, icon }: {
  title: string;
  onPress?: () => unknown;
  kind?: BtnKind;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  small?: boolean;
  icon?: React.ReactNode;
}) {
  const [busy, setBusy] = useState(false);
  const isLoading = loading || busy;
  const bg = { primary: colors.brand, secondary: colors.card, danger: colors.danger, dangerOutline: colors.card, ghost: 'transparent', dark: colors.ink }[kind];
  const fg = { primary: '#fff', secondary: colors.ink, danger: '#fff', dangerOutline: colors.danger, ghost: colors.brand, dark: '#fff' }[kind];
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || isLoading}
      onPress={async () => {
        if (!onPress) return;
        const r = onPress();
        if (r instanceof Promise) {
          setBusy(true);
          try {
            await r;
          } finally {
            setBusy(false);
          }
        }
      }}
      style={({ pressed }) => [
        s.btn,
        small && { paddingVertical: 9, paddingHorizontal: 14 },
        { backgroundColor: bg, opacity: disabled ? 0.45 : pressed ? 0.85 : 1 },
        kind === 'secondary' && { borderWidth: 1, borderColor: colors.line },
        kind === 'dangerOutline' && { borderWidth: 1, borderColor: colors.danger },
        style,
      ]}
    >
      {isLoading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <Row gap={8} style={{ justifyContent: 'center' }}>
          {icon}
          <Text style={[s.btnText, { color: fg }, small && { fontSize: 14 }]}>{title}</Text>
        </Row>
      )}
    </Pressable>
  );
}

export function Field({ label, hint, error, style, ...props }: TextInputProps & { label: string; hint?: string; error?: string | null }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput
        placeholderTextColor={colors.faint}
        style={[s.input, props.multiline && { minHeight: 84, textAlignVertical: 'top' }, error ? { borderColor: colors.danger } : null, style]}
        {...props}
      />
      {error ? <T small style={{ color: colors.danger }}>{error}</T> : hint ? <T small muted>{hint}</T> : null}
    </View>
  );
}

export function Label({ children }: { children: React.ReactNode }) {
  return <Text style={s.label}>{children}</Text>;
}

export function Choice<V extends string>({ options, value, onChange, columns }: {
  options: { value: V; label: string; sub?: string }[];
  value: V | null;
  onChange: (v: V) => void;
  columns?: number;
}) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            style={[
              s.choice,
              columns ? { width: `${100 / columns - 2}%` as `${number}%` } : null,
              on && { borderColor: colors.brand, backgroundColor: colors.brandSoft },
            ]}
          >
            <Text style={[s.choiceText, on && { color: colors.brandDark }]}>{o.label}</Text>
            {o.sub ? <Text style={s.choiceSub}>{o.sub}</Text> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

export function Toggle({ label, value, onChange, sub }: { label: string; value: boolean; onChange: (v: boolean) => void; sub?: string }) {
  return (
    <Pressable onPress={() => onChange(!value)} style={[s.toggle, value && { borderColor: colors.brand, backgroundColor: colors.brandSoft }]}>
      <View style={[s.checkbox, value && { backgroundColor: colors.brand, borderColor: colors.brand }]}>
        {value ? <Text style={{ color: '#fff', fontWeight: '900', fontSize: 12 }}>✓</Text> : null}
      </View>
      <View style={{ flex: 1 }}>
        <T bold>{label}</T>
        {sub ? <T small muted>{sub}</T> : null}
      </View>
    </Pressable>
  );
}

export function Badge({ text, color = colors.info, bg = colors.infoSoft }: { text: string; color?: string; bg?: string }) {
  return (
    <View style={{ backgroundColor: bg, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4, alignSelf: 'flex-start' }}>
      <Text style={{ color, fontWeight: '700', fontSize: 12 }}>{text}</Text>
    </View>
  );
}

export type NoticeKind = 'info' | 'warn' | 'danger' | 'success';

export function Notice({ text, kind = 'info' }: { text: string; kind?: NoticeKind }) {
  const c = {
    info: [colors.info, colors.infoSoft],
    warn: [colors.warn, colors.warnSoft],
    danger: [colors.danger, colors.dangerSoft],
    success: [colors.success, colors.successSoft],
  }[kind];
  return (
    <View style={{ backgroundColor: c[1], borderRadius: radius.md, padding: 12 }}>
      <Text style={{ color: c[0], fontSize: 14, lineHeight: 20 }}>{text}</Text>
    </View>
  );
}

export function Loading({ label }: { label?: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24, backgroundColor: colors.bg }}>
      <ActivityIndicator color={colors.brand} size="large" />
      {label ? <T muted>{label}</T> : null}
    </View>
  );
}

export function Empty({ title, sub, children }: { title: string; sub?: string; children?: React.ReactNode }) {
  return (
    <View style={{ alignItems: 'center', padding: 32, gap: 8 }}>
      <T bold style={{ fontSize: 17 }}>{title}</T>
      {sub ? <T muted center>{sub}</T> : null}
      {children}
    </View>
  );
}

// ---------- Images ----------
export function RemoteImage({ uri, style, fallback }: {
  uri: string | null | undefined;
  style?: StyleProp<ImageStyle>;
  fallback?: React.ReactNode;
}) {
  if (!uri) {
    return (
      <View style={[{ backgroundColor: colors.line, alignItems: 'center', justifyContent: 'center' }, style as StyleProp<ViewStyle>]}>
        {fallback}
      </View>
    );
  }
  return <Image source={{ uri }} style={[{ backgroundColor: colors.line }, style]} resizeMode="cover" />;
}

export function initials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]!.toUpperCase())
      .join('') || '?'
  );
}

export function Avatar({ name, uri, size = 48 }: { name: string; uri?: string | null; size?: number }) {
  const st = { width: size, height: size, borderRadius: size / 2 };
  if (uri) return <RemoteImage uri={uri} style={st} />;
  return (
    <View style={[st, { backgroundColor: colors.charcoal, alignItems: 'center', justifyContent: 'center' }]}>
      <Text style={{ color: '#fff', fontWeight: '800', fontSize: size / 2.6 }}>{initials(name)}</Text>
    </View>
  );
}

export function Stars({ value, onChange, size = 30 }: { value: number; onChange?: (n: number) => void; size?: number }) {
  return (
    <Row gap={4}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Pressable key={n} disabled={!onChange} onPress={() => onChange?.(n)} hitSlop={6}>
          <Text style={{ fontSize: size, color: n <= value ? '#F5B301' : colors.line }}>★</Text>
        </Pressable>
      ))}
    </Row>
  );
}

// ---------- Photos ----------
export type PickedPhoto = { uri: string };

// Android can close the app while the camera is open (phones short of memory
// do this often). The app then restarts on the home screen and the photo is
// lost. We remember which screen and photo box opened the camera, and when,
// and on restart recover the photo, reopen that screen and hand it back.
//
// The image picker keeps the photo for getPendingResultAsync only when the
// screen alone was recreated: when Android ends the whole app it forgets the
// photo. But the camera has already written it into the picker's folder in
// the app's cache, so we take the newest photo written there since the camera
// opened.
const PENDING_KEY = 'laster.pendingPhoto';
type PendingPhoto = { key: string; at: number };

async function readPendingPhoto(): Promise<PendingPhoto | null> {
  const raw = await AsyncStorage.getItem(PENDING_KEY);
  if (!raw) return null;
  try {
    const p = JSON.parse(raw);
    if (p && typeof p.key === 'string') return { key: p.key, at: Number(p.at) || 0 };
  } catch {
    // An older app version stored the key alone.
  }
  return { key: raw, at: 0 };
}

/** The newest photo the camera wrote into the image picker's cache folder since `since` (ms), if any. */
function cameraFileSince(since: number): string | null {
  try {
    const dir = new Directory(Paths.cache, 'ImagePicker');
    if (!dir.exists) return null;
    let best: File | null = null;
    let bestTime = 0;
    for (const f of dir.list()) {
      if (!(f instanceof File) || !/\.jpe?g$/i.test(f.name)) continue;
      const t = f.lastModified ?? 0;
      // A little slack for clocks; an empty file means the camera never wrote it.
      if (t >= since - 2000 && (f.size ?? 0) > 0 && t > bestTime) {
        best = f;
        bestTime = t;
      }
    }
    return best?.uri ?? null;
  } catch {
    return null;
  }
}
let recovered: { key: string; photo: PickedPhoto } | null = null;
const recoveryListeners = new Set<() => void>();

/**
 * Waits for the picker's answer. On Android the screen behind the camera can
 * be recreated while the camera is open: the app keeps running, but the
 * picker's promise never settles and the photo waits in Android's pending
 * result. So when the app comes back to the foreground we also ask for that
 * pending result, and take whichever answer arrives first.
 */
function pickerResult(launch: Promise<ImagePicker.ImagePickerResult>): Promise<ImagePicker.ImagePickerResult> {
  if (Platform.OS !== 'android') return launch;
  return new Promise((resolve, reject) => {
    let done = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const finish = (r: ImagePicker.ImagePickerResult) => {
      if (done) return;
      done = true;
      sub.remove();
      if (timer) clearTimeout(timer);
      resolve(r);
    };
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active' || done) return;
      // Give the normal answer a moment to arrive first.
      timer = setTimeout(async () => {
        if (done) return;
        const pending = await ImagePicker.getPendingResultAsync().catch(() => null);
        if (pending && 'canceled' in pending && !pending.canceled && pending.assets?.length) finish(pending);
      }, 1500);
    });
    launch.then(finish, (e) => {
      if (done) return;
      done = true;
      sub.remove();
      if (timer) clearTimeout(timer);
      reject(e);
    });
  });
}

/** Opens the camera (or the library) and returns a compressed JPEG. */
export async function takePhoto(source: 'camera' | 'library' = 'camera', recoveryKey?: string): Promise<PickedPhoto | null> {
  const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.5, allowsEditing: false };
  const where = recoveryKey ?? source;
  if (source === 'camera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      uiLog.warn('Photo: camera permission not granted:', where);
      throw new Error('Camera permission is needed to take a photo.');
    }
  }
  if (recoveryKey && Platform.OS === 'android') {
    await AsyncStorage.setItem(PENDING_KEY, JSON.stringify({ key: recoveryKey, at: Date.now() } satisfies PendingPhoto));
  }
  const started = Date.now();
  uiLog.log(`Photo: ${source} opened:`, where);
  try {
    const r = await pickerResult(source === 'camera' ? ImagePicker.launchCameraAsync(opts) : ImagePicker.launchImageLibraryAsync(opts));
    const secs = Math.round((Date.now() - started) / 1000);
    if (r.canceled) {
      uiLog.log(`Photo: ${source} cancelled after ${secs} s:`, where);
      return null;
    }
    const asset = r.assets?.[0];
    if (!asset?.uri) {
      uiLog.error(`Photo: ${source} returned no photo after ${secs} s:`, where);
      throw new Error('The photo did not come back from the camera. Please take it again.');
    }
    let size: number | null = null;
    try {
      size = new File(asset.uri).size;
    } catch {
      // Size is only for the log.
    }
    uiLog.log(`Photo: taken in ${secs} s, ${asset.width}x${asset.height}, ${kb(size)}:`, where);
    return { uri: asset.uri };
  } catch (e) {
    uiLog.error(`Photo: ${source} failed:`, where, errText(e));
    throw e;
  } finally {
    if (recoveryKey && Platform.OS === 'android') await AsyncStorage.removeItem(PENDING_KEY);
  }
}

/** Render once inside the app's navigator: restores a photo lost when Android closed the app mid-camera. */
export function PhotoRecovery() {
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    (async () => {
      const pending = await readPendingPhoto();
      if (!pending) return;
      await AsyncStorage.removeItem(PENDING_KEY);
      const age = pending.at ? `${Math.round((Date.now() - pending.at) / 1000)} s` : 'unknown';
      uiLog.warn('Photo recovery: the app restarted while the camera was open (Android closed it):', pending.key, 'camera opened', age, 'ago');
      const r = await ImagePicker.getPendingResultAsync().catch(() => null);
      const asset = r && 'canceled' in r && !r.canceled ? r.assets?.[0] : null;
      const fromCache = asset?.uri ? null : pending.at ? cameraFileSince(pending.at) : null;
      const uri = asset?.uri || fromCache;
      if (!uri) {
        uiLog.warn('Photo recovery: no photo to recover (camera cancelled, or nothing was saved):', pending.key);
        return;
      }
      uiLog.log(`Photo recovery: photo recovered from ${asset?.uri ? 'the image picker' : 'the camera file'}:`, pending.key);
      recovered = { key: pending.key, photo: { uri } };
      recoveryListeners.forEach((fn) => fn());
      const path = pending.key.split('#')[0];
      if (!path || path === '/') return;
      // Give the navigator a moment to mount before reopening the screen, and
      // try again if it is not ready yet.
      let tries = 0;
      const open = () => {
        try {
          router.push(path as never);
          uiLog.log('Photo recovery: reopened', path);
        } catch (e) {
          if (++tries < 5) timer = setTimeout(open, 500);
          else uiLog.error('Photo recovery: could not reopen', path, errText(e));
        }
      };
      timer = setTimeout(open, 400);
    })().catch((e) => uiLog.error('Photo recovery failed:', errText(e)));
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, []);
  return null;
}

export function PhotoBox({ photo, existing, onPick, label, allowLibrary = true, height = 180 }: {
  photo: PickedPhoto | null;
  /** Public URL of a photo already saved. */
  existing?: string | null;
  onPick: (p: PickedPhoto) => void;
  label: string;
  allowLibrary?: boolean;
  height?: number;
}) {
  const [err, setErr] = useState<string | null>(null);
  const key = `${usePathname()}#${label}`;
  useEffect(() => {
    const check = () => {
      if (recovered?.key === key) {
        onPick(recovered.photo);
        recovered = null;
      }
    };
    check();
    recoveryListeners.add(check);
    return () => {
      recoveryListeners.delete(check);
    };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const pick = async (src: 'camera' | 'library') => {
    setErr(null);
    try {
      const p = await takePhoto(src, key);
      if (p) onPick(p);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not take the photo.');
    }
  };
  const fill = { width: '100%', height: '100%', borderRadius: radius.md } as const;
  return (
    <View style={{ gap: 8 }}>
      <Pressable onPress={() => pick('camera')} style={[s.photoBox, { height }]}>
        {photo ? (
          <Image source={{ uri: photo.uri }} style={fill} />
        ) : existing ? (
          <RemoteImage uri={existing} style={fill} />
        ) : (
          <View style={{ alignItems: 'center', gap: 4 }}>
            <Text style={{ fontSize: 28 }}>📷</Text>
            <T bold>{label}</T>
            <T small muted>Tap to open the camera</T>
          </View>
        )}
      </Pressable>
      <Row style={{ flexWrap: 'wrap' }}>
        <Button small kind="secondary" title={photo || existing ? 'Retake photo' : 'Take photo'} onPress={() => pick('camera')} />
        {allowLibrary ? <Button small kind="ghost" title="Choose from library" onPress={() => pick('library')} /> : null}
      </Row>
      {err ? <T small style={{ color: colors.danger }}>{err}</T> : null}
    </View>
  );
}

/**
 * Photos of several items: a large view of the chosen photo, a row of
 * thumbnails to choose from, and buttons to retake it, add another or
 * remove it.
 */
export function PhotoList({ photos, onChange, label, max = 5, height = 180 }: {
  photos: PickedPhoto[];
  onChange: (photos: PickedPhoto[]) => void;
  label: string;
  max?: number;
  height?: number;
}) {
  const [err, setErr] = useState<string | null>(null);
  const [selected, setSelected] = useState(0);
  const base = `${usePathname()}#${label}`;
  const current = React.useRef(photos);
  current.current = photos;

  // `slot` is the photo to replace, or photos.length to add one.
  const put = (slot: number, p: PickedPhoto) => {
    const list = current.current;
    if (slot < list.length) onChange(list.map((x, i) => (i === slot ? p : x)));
    else {
      onChange([...list, p].slice(0, max));
      slot = Math.min(list.length, max - 1);
    }
    setSelected(slot);
  };

  // A photo lost when Android closed the app while the camera was open.
  useEffect(() => {
    const check = () => {
      if (recovered?.key.startsWith(`${base}#`)) {
        const slot = Number(recovered.key.slice(base.length + 1));
        put(Number.isFinite(slot) ? slot : current.current.length, recovered.photo);
        recovered = null;
      }
    };
    check();
    recoveryListeners.add(check);
    return () => {
      recoveryListeners.delete(check);
    };
  }, [base]); // eslint-disable-line react-hooks/exhaustive-deps

  const shoot = async (slot: number) => {
    setErr(null);
    try {
      const p = await takePhoto('camera', `${base}#${slot}`);
      if (p) put(slot, p);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not take the photo.');
    }
  };
  const remove = () => {
    onChange(photos.filter((_, i) => i !== shown));
    setSelected(Math.max(0, shown - 1));
  };

  const shown = Math.min(selected, Math.max(0, photos.length - 1));
  const fill = { width: '100%', height: '100%', borderRadius: radius.md } as const;
  return (
    <View style={{ gap: 8 }}>
      <Pressable onPress={() => shoot(photos.length ? shown : 0)} style={[s.photoBox, { height }]}>
        {photos.length ? (
          <Image source={{ uri: photos[shown].uri }} style={fill} />
        ) : (
          <View style={{ alignItems: 'center', gap: 4 }}>
            <Text style={{ fontSize: 28 }}>📷</Text>
            <T bold>{label}</T>
            <T small muted>Tap to open the camera</T>
          </View>
        )}
      </Pressable>
      {photos.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {photos.map((p, i) => (
            <Pressable
              key={p.uri}
              onPress={() => setSelected(i)}
              accessibilityRole="button"
              accessibilityLabel={`Photo ${i + 1} of ${photos.length}`}
              style={{ borderRadius: 10, borderWidth: 2, borderColor: i === shown ? colors.brand : 'transparent' }}
            >
              <Image source={{ uri: p.uri }} style={{ width: 60, height: 60, borderRadius: 8 }} />
            </Pressable>
          ))}
        </ScrollView>
      ) : null}
      <Row style={{ flexWrap: 'wrap' }}>
        <Button small kind="secondary" title={photos.length ? 'Retake' : 'Take photo'} onPress={() => shoot(photos.length ? shown : 0)} />
        {photos.length > 0 && photos.length < max ? (
          <Button small kind="secondary" title="Add" onPress={() => shoot(photos.length)} />
        ) : null}
        {photos.length > 1 ? <Button small kind="ghost" title="Remove" onPress={remove} /> : null}
      </Row>
      <T small muted>
        {photos.length >= max ? `That’s the most: ${max} photos.` : `Several items? Add a photo of each, up to ${max}.`}
      </T>
      {err ? <T small style={{ color: colors.danger }}>{err}</T> : null}
    </View>
  );
}

// ---------- Hooks ----------
/** Runs `fn` whenever the app returns to the foreground (live updates can be missed while the phone is locked). */
export function useOnForeground(fn: () => unknown) {
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') fn();
    });
    return () => sub.remove();
  }, [fn]);
}

const s = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: 16,
    gap: 10,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  h1: { fontSize: 28, fontWeight: '800', color: colors.ink, letterSpacing: -0.5 },
  h2: { fontSize: 19, fontWeight: '700', color: colors.ink },
  body: { fontSize: 15, color: colors.text, lineHeight: 21 },
  btn: { borderRadius: radius.md, paddingVertical: 15, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontSize: 16, fontWeight: '700' },
  label: { fontSize: 13, fontWeight: '700', color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.4 },
  input: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 16,
    color: colors.ink,
  },
  choice: {
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    paddingVertical: 10,
    paddingHorizontal: 12,
    gap: 2,
  },
  choiceText: { fontWeight: '700', color: colors.ink, fontSize: 15 },
  choiceSub: { color: colors.muted, fontSize: 12 },
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1.5,
    borderColor: colors.line,
    borderRadius: radius.md,
    padding: 12,
    backgroundColor: colors.card,
  },
  checkbox: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: colors.faint, alignItems: 'center', justifyContent: 'center' },
  photoBox: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.faint,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.card,
    overflow: 'hidden',
  },
});
