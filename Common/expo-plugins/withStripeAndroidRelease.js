// Lets Android release builds (APKs) through with Stripe's library, which
// refers to Google Wallet card provisioning that Laster does not use and
// whose libraries are not in the app:
// 1. Turns off Android's lint check on release builds. Stripe lists a Google
//    Pay part (play-services-tapandpay) that Google does not publish openly,
//    and only that check tries to download it ("Could not find
//    com.google.android.gms:play-services-tapandpay").
// 2. Tells R8 (code shrinking) not to stop at Stripe's push-provisioning
//    classes, which Stripe compiles against but leaves out of the app
//    ("Missing class com.stripe.android.pushProvisioning...").
const fs = require('fs');
const path = require('path');
const { withAppBuildGradle, withDangerousMod } = require('expo/config-plugins');

const R8_RULE = '-dontwarn com.stripe.android.pushProvisioning.**';

module.exports = function withStripeAndroidRelease(config) {
  config = withAppBuildGradle(config, (c) => {
    if (!c.modResults.contents.includes('checkReleaseBuilds')) {
      c.modResults.contents = c.modResults.contents.replace(
        /\nandroid\s*\{/,
        (m) => `${m}\n    lint {\n        checkReleaseBuilds false\n    }`,
      );
    }
    return c;
  });
  return withDangerousMod(config, [
    'android',
    (c) => {
      const file = path.join(c.modRequest.platformProjectRoot, 'app', 'proguard-rules.pro');
      const text = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
      if (!text.includes(R8_RULE)) {
        fs.writeFileSync(file, `${text.trimEnd()}\n\n# Stripe: Google Wallet card provisioning is not in the app.\n${R8_RULE}\n`);
      }
      return c;
    },
  ]);
};
