import { GateScreen } from '../src/ui/GateScreen';
import { useStrings } from '../src/i18n';

export default function UseTablet() {
  const s = useStrings().gate;
  return <GateScreen title={s.tabletTitle} body={s.tabletBody} />;
}
