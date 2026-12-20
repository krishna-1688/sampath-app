import { Linking, SafeAreaView } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { StopView } from '../../../src/features/rider/StopView';
import { useRiderStop } from '../../../src/features/rider/useRiderStop';
import { getRiderService } from '../../../src/riderService';
import { useLang } from '../../../src/i18n';

const NONE = { stop: () => Promise.reject(new Error('no rider service')), failDelivery: () => Promise.reject(new Error('no rider service')) };

// One door (design R2). "Handed over" goes to the payment screen (M12.4).
export default function StopScreen() {
  const lang = useLang();
  const { id } = useLocalSearchParams<{ id: string }>();
  const r = useRiderStop({ api: getRiderService() ?? NONE, orderId: Number(id) });
  return (
    <SafeAreaView style={{ flex: 1 }}>
      <StopView lang={lang} stop={r.stop} reason={r.reason} sending={r.sending} sendError={r.sendError} outcome={r.outcome} loadError={r.loadError}
        onBack={() => router.back()} onOpenUrl={(u) => void Linking.openURL(u)} onReason={r.pickReason} onConfirmFail={() => void r.confirmFail()}
        onHandedOver={() => router.push(`/(rider)/pay/${id}` as never)} onDone={() => router.replace('/(rider)/run' as never)} />
    </SafeAreaView>
  );
}
