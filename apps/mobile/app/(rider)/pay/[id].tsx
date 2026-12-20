import { SafeAreaView } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { upiLink } from '@sampath/shared';
import { PayView } from '../../../src/features/rider/PayView';
import { usePay } from '../../../src/features/rider/usePay';
import { riderQueue } from '../../../src/riderQueue';
import { useLang } from '../../../src/i18n';
import { SHOP_UPI_VPA } from '../../../src/shopConfig';

// Take payment (design R3). The amount and pay type come from the stop screen, so this works with no network at the door;
// the payment goes through the offline queue and is sent when the network allows.
export default function PayScreen() {
  const lang = useLang();
  const { id, due, mode } = useLocalSearchParams<{ id: string; due: string; mode?: string }>();
  const amount = Number(due);
  const pay = usePay({ orderId: Number(id), due: amount, submit: (a) => riderQueue.submit(a) });
  return (
    <SafeAreaView style={{ flex: 1 }}>
      <PayView lang={lang} orderId={Number(id)} due={amount} payMode={mode ?? null} upiUri={upiLink({ vpa: SHOP_UPI_VPA, name: 'Sampath Super Market', amount, orderId: Number(id) })}
        result={pay.result} busy={pay.busy} error={pay.error} upi={pay.upi} cash={pay.cash} reason={pay.reason}
        onFull={(how) => void pay.payFull(how)} onCustom={() => void pay.payCustom()} onUpi={pay.setUpi} onCash={pay.setCash} onReason={pay.setReason}
        onBack={() => router.back()} onDone={() => router.replace('/(rider)/run' as never)} />
    </SafeAreaView>
  );
}
