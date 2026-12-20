import { useRef } from 'react';
import { Linking, SafeAreaView } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { StopView } from '../../../src/features/rider/StopView';
import { useRiderStop } from '../../../src/features/rider/useRiderStop';
import { getRiderService } from '../../../src/riderService';
import { riderQueue } from '../../../src/riderQueue';
import { useLang } from '../../../src/i18n';

const NONE = { stop: () => Promise.reject(new Error('no rider service')) };

// One door (design R2). "Handed over" goes to the payment screen (M12.4).
export default function StopScreen() {
  const lang = useLang();
  const { id } = useLocalSearchParams<{ id: string }>();
  const tries = useRef(0);
  // Can't deliver goes through the offline queue; the key includes how many times this order already failed, so a second failure is a new action.
  const api = {
    stop: (o: number) => (getRiderService() ?? NONE).stop(o),
    failDelivery: async (o: number, reason: string) => {
      const res = await riderQueue.submit({ key: `fail-${o}-${tries.current}`, kind: 'fail_delivery', args: { orderId: o, reason } });
      if (res.state === 'queued') return { status: 'queued', codBlocked: false };
      if (res.state === 'rejected') throw res.error;
      const v = res.value as { status: string; codBlocked: boolean };
      return { status: v.status, codBlocked: v.codBlocked };
    },
  } as Parameters<typeof useRiderStop>[0]['api'];
  const r = useRiderStop({ api, orderId: Number(id) });
  tries.current = r.stop?.order.tries ?? 0;
  return (
    <SafeAreaView style={{ flex: 1 }}>
      <StopView lang={lang} stop={r.stop} reason={r.reason} sending={r.sending} sendError={r.sendError} outcome={r.outcome} loadError={r.loadError}
        onBack={() => router.back()} onOpenUrl={(u) => void Linking.openURL(u)} onReason={r.pickReason} onConfirmFail={() => void r.confirmFail()}
        onHandedOver={() => r.stop && router.push(`/(rider)/pay/${id}?due=${r.stop.order.total}&mode=${r.stop.order.pay_mode ?? ''}` as never)} onDone={() => router.replace('/(rider)/run' as never)} />
    </SafeAreaView>
  );
}
