// Adds the Google Maps key for Android from .env (GOOGLE_MAPS_API_KEY), so the
// key stays out of git. app.json holds everything else. Rebuild the app
// (npx expo prebuild --clean, then npx expo run:android) after changing it.
module.exports = ({ config }) => ({
  ...config,
  plugins: [
    ...(config.plugins ?? []).filter((p) => (Array.isArray(p) ? p[0] : p) !== 'react-native-maps'),
    ['react-native-maps', { androidGoogleMapsApiKey: process.env.GOOGLE_MAPS_API_KEY }],
    '../Common/expo-plugins/withStripeAndroidRelease',
  ],
});
