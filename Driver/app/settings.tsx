import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import {
  getAppMessage,
  MESSAGE_CODES,
} from '@laster/common';
import * as Linking from 'expo-linking';
import { useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';

import Constants from 'expo-constants';
import { styles as commonStyles } from '../../Common/src/components/common';
import { styles as settingsStyles } from '../components/settings';
import { useDriver } from '../data/driverProvider';
import {
  DEFAULT_TRIP_SEARCH_RADIUS_MILES,
  getTripSearchRadiusMiles,
  saveTripSearchRadiusMiles,
} from '../data/settings';

const LASTER_WEBSITE = 'https://laster.example.com';

export default function SettingsScreen() {
  const { driver } = useDriver();
  const [radius, setRadius] = useState(
    String(DEFAULT_TRIP_SEARCH_RADIUS_MILES)
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;

    const loadRadius = async () => {
      if (!driver) {
        setRadius(String(DEFAULT_TRIP_SEARCH_RADIUS_MILES));
        setLoading(false);
        return;
      }

      setLoading(true);

      const savedRadius = await getTripSearchRadiusMiles(
        driver.driverID
      );

      if (active) {
        setRadius(String(savedRadius));
        setLoading(false);
      }
    };

    void loadRadius();

    return () => {
      active = false;
    };
  }, [driver?.driverID]);

  const saveRadius = async () => {
    if (!driver || saving) return;

    const value = Number(radius);

    if (!Number.isFinite(value) || value <= 0) {
      const appMessage = getAppMessage(MESSAGE_CODES.DRIVER_SETTINGS_INVALID_RADIUS);
      Alert.alert(appMessage.title, appMessage.message);
      return;
    }

    setSaving(true);

    try {
      await saveTripSearchRadiusMiles(driver.driverID, value);

      setRadius(String(value));

      const appMessage = getAppMessage(MESSAGE_CODES.DRIVER_SETTINGS_SAVED);
      Alert.alert(appMessage.title);
    } catch (error) {
      console.error('Save trip search radius failed:', error);

      const appMessage = getAppMessage(MESSAGE_CODES.DRIVER_SETTINGS_SAVE_ERROR);
      Alert.alert(appMessage.title, appMessage.message);
    } finally {
      setSaving(false);
    }
  };

  const openWebsite = () => {
    Linking.openURL(LASTER_WEBSITE);
  };

  return (
    <ScrollView
      style={commonStyles.container}
      contentContainerStyle={commonStyles.contentContainer}
    >
      {/* Page Header */}
      <View style={settingsStyles.pageHeader}>
        <Text style={settingsStyles.pageTitle}>Settings</Text>
        <Text style={settingsStyles.pageSubtitle}>
          Laster app settings
        </Text>
      </View>

      {/* Trip Search */}
      <View style={settingsStyles.section}>
        <Text style={settingsStyles.sectionTitle}>
          Trip Search
        </Text>

        <Text style={settingsStyles.infoLabel}>
          MAXIMUM PICKUP DISTANCE
        </Text>

        <View style={settingsStyles.tripSearchRow}>
          <TextInput
            style={settingsStyles.radiusInput}
            value={radius}
            onChangeText={setRadius}
            keyboardType="decimal-pad"
            placeholder="25"
            placeholderTextColor="#8F96A3"
            editable={!loading && !saving && !!driver}
          />

          <Text style={settingsStyles.radiusUnit}>miles</Text>
        </View>

        <Text style={settingsStyles.settingDescription}>
          Show trips within this distance of your current location.
        </Text>

        <Pressable
          onPress={saveRadius}
          disabled={!driver || loading || saving}
          style={[
            settingsStyles.saveButton,
            (!driver || loading || saving) &&
              settingsStyles.saveButtonDisabled,
          ]}
        >
          <Text style={settingsStyles.saveButtonText}>
            {loading
              ? 'Loading...'
              : saving
                ? 'Saving...'
                : 'Save'}
          </Text>
        </Pressable>
      </View>

      {/* About */}
      <View style={settingsStyles.section}>
        <Text style={settingsStyles.sectionTitle}>About</Text>

        {/* App Version */}
        <View style={settingsStyles.infoRow}>
          <View style={settingsStyles.infoContent}>
            <Text style={settingsStyles.infoLabel}>APP VERSION</Text>
            <Text style={settingsStyles.infoValue}>{Constants.expoConfig?.version ?? 'Unknown'}</Text>
          </View>
        </View>

        <View style={settingsStyles.separator} />

        {/* Website */}
        <Pressable
          style={settingsStyles.websiteRow}
          onPress={openWebsite}
        >
          <View style={settingsStyles.infoContent}>
            <Text style={settingsStyles.infoLabel}>LASTER WEBSITE</Text>
            <Text
              style={settingsStyles.infoValue}
              onPress={() => Linking.openURL('https://lasterapp.com')}
            >
              Visit the Laster website
            </Text>
          </View>

          <MaterialCommunityIcons
            name="open-in-new"
            size={24}
            color="#B8BCC4"
          />
        </Pressable>
      </View>
    </ScrollView>
  );
}
