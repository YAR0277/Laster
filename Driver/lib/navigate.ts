// Turn-by-turn navigation opens Google Maps or Waze (in-app navigation is a later build).
import { Alert, Linking } from 'react-native';

export function navigateTo(latitude: number | null | undefined, longitude: number | null | undefined, label: string) {
  if (latitude == null || longitude == null || !Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    Alert.alert('Navigation unavailable', `The ${label} location is missing.`);
    return;
  }
  const google = `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}&travelmode=driving&dir_action=navigate`;
  const waze = `https://waze.com/ul?ll=${latitude},${longitude}&navigate=yes`;
  const open = (url: string) =>
    Linking.openURL(url).catch(() => Alert.alert('Navigation unavailable', 'The map app could not be opened.'));
  Alert.alert(`Navigate to ${label}`, undefined, [
    { text: 'Google Maps', onPress: () => void open(google) },
    { text: 'Waze', onPress: () => void open(waze) },
    { text: 'Cancel', style: 'cancel' },
  ]);
}
