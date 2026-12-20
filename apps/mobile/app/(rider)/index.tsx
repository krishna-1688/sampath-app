import { Redirect } from 'expo-router';

export default function RiderHome() {
  return <Redirect href={'/(rider)/run' as never} />;
}
