import { isValidOtp, normalisePhone } from '@sampath/shared';

// Structural type so this package does not depend on supabase-js; pass the real client in.
export interface AuthLike {
  auth: {
    signInWithOtp(args: { phone: string }): PromiseLike<{ error: { message: string } | null }>;
    verifyOtp(args: { phone: string; token: string; type: 'sms' }): PromiseLike<{
      data: { session: unknown | null };
      error: { message: string } | null;
    }>;
    signOut(options?: { scope: 'local' }): PromiseLike<{ error: { message: string } | null }>;
  };
}

export type AuthErrorCode = 'invalid_phone' | 'invalid_code' | 'server' | 'no_session';
export class AuthError extends Error {
  constructor(public code: AuthErrorCode, message: string) {
    super(message);
  }
}

export function authApi(client: AuthLike) {
  return {
    async sendCode(rawPhone: string): Promise<string> {
      const phone = normalisePhone(rawPhone);
      if (!phone) throw new AuthError('invalid_phone', 'not an Indian mobile number');
      const { error } = await client.auth.signInWithOtp({ phone });
      if (error) throw new AuthError('server', error.message);
      return phone;
    },
    async verifyCode(rawPhone: string, code: string) {
      const phone = normalisePhone(rawPhone);
      if (!phone) throw new AuthError('invalid_phone', 'not an Indian mobile number');
      if (!isValidOtp(code)) throw new AuthError('invalid_code', 'the code is 6 digits');
      const { data, error } = await client.auth.verifyOtp({ phone, token: code, type: 'sms' });
      if (error) throw new AuthError('server', error.message);
      if (!data.session) throw new AuthError('no_session', 'no session returned');
      return data.session;
    },
    async signOut(): Promise<void> {
      const { error } = await client.auth.signOut({ scope: 'local' }); // this device only; the default ends every session of the account
      if (error) throw new AuthError('server', error.message);
    },
  };
}
