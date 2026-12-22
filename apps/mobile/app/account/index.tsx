import { useCallback, useEffect, useState } from 'react';
import { Linking } from 'react-native';
import { router } from 'expo-router';
import type { MyAccount, SavedAddress } from '@sampath/api';
import { colors } from '@sampath/shared';
import { AccountView } from '../../src/features/account/AccountView';
import { getAccountService } from '../../src/accountService';
import { getAddressService } from '../../src/addressService';
import { getAuthService } from '../../src/authService';
import { useSession } from '../../src/auth/session';
import { useLang } from '../../src/i18n';
import { Screen } from '../../src/ui/Screen';
import { TabShell } from '../../src/ui/TabShell';

/** Account (design 25), one of the four main screens. */
export default function AccountScreen() {
  const lang = useLang();
  const session = useSession();
  const signedIn = !!session && !session.expired;
  const [account, setAccount] = useState<MyAccount | null>(null);
  const [failed, setFailed] = useState(false);
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);

  const load = useCallback(async () => {
    const acc = getAccountService(), adr = getAddressService();
    if (!signedIn || !acc) return setAccount(null);
    setFailed(false);
    try {
      const [me, mine] = await Promise.all([acc.me(), adr ? adr.mine() : Promise.resolve([])]);
      setAccount(me);
      setAddresses(mine);
    } catch {
      setAccount(null);
      setFailed(true);
    }
  }, [signedIn]);
  useEffect(() => { void load(); }, [load]);

  return (
    <Screen top={colors.headerGreen}>
      <TabShell active="account">
        <AccountView
          lang={lang}
          account={signedIn ? account : null}
          loading={signedIn && !failed}
          failed={signedIn && failed}
          onRetry={() => void load()}
          onBack={() => router.navigate('/' as never)}
          addresses={addresses}
          now={new Date()}
          onEdit={() => undefined}
          onMonthly={() => router.push('/monthly-list' as never)}
          onAddresses={() => router.push('/account/addresses' as never)}
          onAddAddress={() => router.push('/address/pin' as never)}
          onLanguage={() => router.push('/language' as never)}
          onCall={(phone) => void Linking.openURL(`tel:${phone}`)}
          onSignOut={() => void getAuthService()?.signOut().then(() => router.replace('/' as never))}
          onSignIn={() => router.push('/phone' as never)}
        />
      </TabShell>
    </Screen>
  );
}
