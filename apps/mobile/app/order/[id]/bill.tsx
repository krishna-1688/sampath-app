import { Linking } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { BillView } from '../../../src/features/order/BillView';
import { useOrderDetail } from '../../../src/features/order/useOrderDetail';
import { getOrdersService } from '../../../src/ordersService';
import { getDiscoveryService } from '../../../src/discoveryService';
import { repeatOrder, useRepeatNotice } from '../../../src/stores/repeat';
import { useLang } from '../../../src/i18n';

const NONE = { orderDetail: () => Promise.reject(new Error('no orders service')) };

// Bill (design 24). "Download bill as a picture" needs an image-capture library: OQ-35, not built yet.
export default function BillScreen() {
  const lang = useLang();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { detail, error, reload } = useOrderDetail({ api: getOrdersService() ?? NONE, id: Number(id) });
  const repeat = async () => {
    const disc = getDiscoveryService();
    if (!disc || !detail) return;
    try { useRepeatNotice.getState().set(await repeatOrder(disc, detail)); }
    catch { useRepeatNotice.getState().set({ added: -1, skipped: [], capped: [] }); }
    router.push('/cart' as never);
  };
  return <BillView lang={lang} detail={detail} error={error} onRetry={() => void reload()} onRepeat={() => void repeat()} onCall={(p) => void Linking.openURL(`tel:${p}`)} />;
}
