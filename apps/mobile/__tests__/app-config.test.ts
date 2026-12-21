import config from '../app.config';

// Security audit (D-028): the login session lives in app storage; Android must not copy it into backups.
describe('app.config security', () => {
  it('turns Android backup off', () => {
    expect(config.android?.allowBackup).toBe(false);
  });
  it('asks only for foreground location', () => {
    const loc = (config.plugins ?? []).find((p) => Array.isArray(p) && p[0] === 'expo-location') as [string, Record<string, unknown>] | undefined;
    expect(loc?.[1].isAndroidBackgroundLocationEnabled).toBe(false);
  });
});
