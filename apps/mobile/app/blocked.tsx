import { GateScreen } from '../src/ui/GateScreen';
import { useStrings } from '../src/i18n';

export default function Blocked() {
  const s = useStrings().gate;
  return <GateScreen title={s.blockedTitle} body={s.blockedBody} />;
}
