// Settings for Android release builds (the APKs):
// 1. No code shrinking (R8). Expo's SDK 58 template turns it on
//    (android.enableMinifyInReleaseBuilds=true). It strips classes that
//    libraries find by name at runtime, and the apps crashed on start
//    ("Failed to create an instance of class androidx.work.impl.WorkDatabase",
//    ML Kit registrars missing). Our earlier APKs were built without it.
// 2. No lint check on release builds. Stripe's library lists a Google Pay part
//    (play-services-tapandpay) that Google does not publish openly, and only
//    that check tries to download it ("Could not find
//    com.google.android.gms:play-services-tapandpay").
const { withAppBuildGradle, withGradleProperties } = require('expo/config-plugins');

module.exports = function withAndroidRelease(config) {
  config = withGradleProperties(config, (c) => {
    c.modResults = c.modResults.filter((p) => !(p.type === 'property' && p.key === 'android.enableMinifyInReleaseBuilds'));
    c.modResults.push({ type: 'property', key: 'android.enableMinifyInReleaseBuilds', value: 'false' });
    return c;
  });
  return withAppBuildGradle(config, (c) => {
    if (!c.modResults.contents.includes('checkReleaseBuilds')) {
      c.modResults.contents = c.modResults.contents.replace(
        /\nandroid\s*\{/,
        (m) => `${m}\n    lint {\n        checkReleaseBuilds false\n    }`,
      );
    }
    return c;
  });
};
