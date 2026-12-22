// Address entry with Google place suggestions. Each suggestion shows its
// street address under the name, closest first, so two stores with the same
// name in one town can be told apart.
import { Button, colors, Field, formatAddress, radius, Row, T } from '@laster/common/ui';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import {
  createSessionToken,
  retrieveLocation,
  searchLocations,
  type SearchResult,
} from '@/lib/locationSearch';
import type { Coordinates } from '@/lib/location/types';

export type Place = { address: string; latitude: number; longitude: number };

function miles(meters?: number) {
  if (meters == null) return null;
  const mi = meters / 1609.344;
  return mi < 10 ? `${mi.toFixed(1)} mi` : `${Math.round(mi)} mi`;
}

function subline(s: SearchResult) {
  return s.full_address ?? '';
}

export function AddressSearch({ label, value, onChange, near, onUseMyLocation, placeholder }: {
  label: string;
  value: Place | null;
  onChange: (p: Place | null) => void;
  /** Bias and sort suggestions around this point (usually the phone's location). */
  near?: Coordinates | null;
  /** Shows a "Use my location" button. */
  onUseMyLocation?: () => Promise<void>;
  placeholder?: string;
}) {
  const [text, setText] = useState(value?.address ?? '');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const session = useRef(createSessionToken());
  const requestId = useRef(0);

  // Show the chosen address when it is set from outside (e.g. "Use my location").
  const [shown, setShown] = useState(value?.address);
  if (value?.address !== shown) {
    setShown(value?.address);
    if (value) {
      setText(value.address);
      setResults([]);
    }
  }

  useEffect(() => {
    if (value || text.trim().length < 3) return;
    const id = ++requestId.current;
    const timer = setTimeout(async () => {
      setSearching(true);
      setError(null);
      try {
        const found = await searchLocations(text, session.current, near ?? undefined);
        if (id === requestId.current) setResults(found);
      } catch (e) {
        if (id === requestId.current) setError(e instanceof Error ? e.message : 'Address search failed.');
      } finally {
        if (id === requestId.current) setSearching(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [text, value, near]);

  const choose = async (item: SearchResult) => {
    setChoosing(true);
    setError(null);
    try {
      const place = await retrieveLocation(item, session.current);
      // A new session token after each completed search (Google bills per session).
      session.current = createSessionToken();
      // Businesses keep their name ("Walgreens, 2924 Chamberlayne Ave, …"). A
      // street address's name is the same street written out in full, so
      // it is not added again.
      const named = item.place && item.name && !place.address.startsWith(item.name) ? `${item.name}, ${place.address}` : place.address;
      setResults([]);
      onChange({ address: formatAddress(named), latitude: place.latitude, longitude: place.longitude });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not use this address.');
    } finally {
      setChoosing(false);
    }
  };

  return (
    <View style={{ gap: 8 }}>
      <Field
        label={label}
        value={text}
        onChangeText={(t) => {
          setText(t);
          if (value) onChange(null);
        }}
        placeholder={placeholder ?? 'Search a place or address'}
        autoCorrect={false}
        error={error}
      />
      {value ? (
        <Row style={{ justifyContent: 'space-between' }}>
          <T small style={{ color: colors.success, flex: 1 }}>✓ Address found</T>
          <Button small kind="ghost" title="Change" onPress={() => { setText(''); onChange(null); }} />
        </Row>
      ) : null}
      {!value && (searching || choosing) ? <ActivityIndicator color={colors.brand} /> : null}
      {!value && text.trim().length >= 3 && results.length > 0 ? (
        <View style={{ borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, overflow: 'hidden' }}>
          {results.map((r, i) => (
            <Pressable
              key={r.id}
              onPress={() => choose(r)}
              style={({ pressed }) => ({
                padding: 12,
                gap: 2,
                backgroundColor: pressed ? colors.brandSoft : colors.card,
                borderTopWidth: i ? 1 : 0,
                borderTopColor: colors.line,
              })}
            >
              <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <T bold style={{ flex: 1 }} numberOfLines={1}>{r.name}</T>
                {miles(r.distance) ? <T small muted>{miles(r.distance)}</T> : null}
              </Row>
              {subline(r) ? <T small muted numberOfLines={2}>{subline(r)}</T> : null}
            </Pressable>
          ))}
        </View>
      ) : null}
      {!value && onUseMyLocation ? (
        <Row>
          <Button small kind="ghost" title="📍 Use my location" onPress={onUseMyLocation} />
        </Row>
      ) : null}
    </View>
  );
}
