// Turns off Android's lint check on release builds (Gradle's lintVital tasks).
// Stripe's Android library lists a Google Pay part (play-services-tapandpay)
// that Google does not publish openly. Only the release lint check tries to
// download it, and the build then stops ("Could not find
// com.google.android.gms:play-services-tapandpay"). The app itself does not use it.
const { withAppBuildGradle } = require('expo/config-plugins');

module.exports = function withoutReleaseLint(config) {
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
