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
// 3. More memory for Gradle (4 GB instead of the template's 2 GB). Without
//    code shrinking there is more code to merge, and builds sometimes ran out
//    ("java.lang.OutOfMemoryError: Java heap space" in mergeDexRelease, or a
//    failure while packaging the APK).
const GRADLE_JVM_ARGS = '-Xmx4096m -XX:MaxMetaspaceSize=1024m -Dfile.encoding=UTF-8';

const { withAppBuildGradle, withGradleProperties } = require('expo/config-plugins');

module.exports = function withAndroidRelease(config) {
  config = withGradleProperties(config, (c) => {
    c.modResults = c.modResults.filter((p) => !(p.type === 'property' && p.key === 'android.enableMinifyInReleaseBuilds'));
    c.modResults.push({ type: 'property', key: 'android.enableMinifyInReleaseBuilds', value: 'false' });
    c.modResults = c.modResults.filter((p) => !(p.type === 'property' && p.key === 'org.gradle.jvmargs'));
    c.modResults.push({ type: 'property', key: 'org.gradle.jvmargs', value: GRADLE_JVM_ARGS });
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
