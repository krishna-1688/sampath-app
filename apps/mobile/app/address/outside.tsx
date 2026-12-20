import { router } from 'expo-router';
import { OutsideView } from '../../src/features/address/OutsideView';
import { useLang } from '../../src/i18n';

export default function OutsideScreen() {
  return <OutsideView lang={useLang()} km={0} onAgain={() => router.replace('/address/pin' as never)} onHome={() => router.replace('/' as never)} />;
}
