import { Linking } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { OutsideView } from '../../src/features/address/OutsideView';
import { useShopPhone } from '../../src/features/shop/useShopPhone';
import { useLang } from '../../src/i18n';

export default function OutsideScreen() {
  const { km } = useLocalSearchParams<{ km?: string }>();
  const shopPhone = useShopPhone();
  const n = Number(km);
  return (
    <OutsideView lang={useLang()} km={Number.isFinite(n) && n > 0 ? Math.round(n * 10) / 10 : 0}
      onAgain={() => router.replace('/address/pin' as never)} onHome={() => router.replace('/' as never)}
      shopPhone={shopPhone} onCall={(p) => void Linking.openURL(`tel:${p}`)} />
  );
}
