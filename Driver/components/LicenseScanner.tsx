// Full-screen camera that reads the PDF417 barcode on the back of a driver's
// license and hands back the details in it.
import { Button, colors, H2, T } from '@laster/common/ui';
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { useRef, useState } from 'react';
import { Modal, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { parseLicenseBarcode, type LicenseData } from '@/lib/aamva';

export function LicenseScanner({ visible, onClose, onScanned }: { visible: boolean; onClose: () => void; onScanned: (data: LicenseData) => void }) {
  const [permission, requestPermission] = useCameraPermissions();
  const [notLicense, setNotLicense] = useState(false);
  const done = useRef(false);

  const onBarcode = ({ data }: BarcodeScanningResult) => {
    if (done.current) return;
    const license = parseLicenseBarcode(data);
    if (!license) return setNotLicense(true);
    done.current = true;
    onScanned(license);
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
      onShow={() => {
        done.current = false;
        setNotLicense(false);
      }}
    >
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.charcoal }}>
        {!permission ? null : !permission.granted ? (
          <View style={{ flex: 1, padding: 24, gap: 16, justifyContent: 'center' }}>
            <H2 style={{ color: '#fff' }}>Camera needed</H2>
            <T style={{ color: '#D1D5DB' }}>Allow the camera to scan the barcode on the back of your license, or type the details in instead.</T>
            {permission.canAskAgain ? <Button title="Allow camera" onPress={requestPermission} /> : null}
            <Button kind="secondary" title="Type it in instead" onPress={onClose} />
          </View>
        ) : (
          <View style={{ flex: 1 }}>
            <CameraView
              style={{ flex: 1 }}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: ['pdf417'] }}
              onBarcodeScanned={visible ? onBarcode : undefined}
            />
            {/* The frame to line the barcode up in. */}
            <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'center', padding: 20 }}>
              <View style={{ height: 150, borderWidth: 3, borderColor: '#fff', borderRadius: 14 }} />
            </View>
            <View style={{ padding: 20, gap: 12, backgroundColor: colors.charcoal }}>
              <T style={{ color: '#fff' }} bold>
                Turn your license over and fit the wide barcode inside the frame.
              </T>
              <T small style={{ color: notLicense ? '#FCA5A5' : '#D1D5DB' }}>
                {notLicense ? 'That barcode isn’t a driver’s license. Try the big barcode on the back.' : 'Hold steady in good light. It scans by itself.'}
              </T>
              <Button kind="secondary" title="Cancel" onPress={onClose} />
            </View>
          </View>
        )}
      </SafeAreaView>
    </Modal>
  );
}
