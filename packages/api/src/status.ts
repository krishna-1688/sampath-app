import { RpcError, type RpcPort } from './port';

export class StatusError extends Error {
  constructor(public code: 'invalid_transition' | 'reason_required' | 'not_your_order' | 'login_required' | 'unknown', message: string) {
    super(message);
  }
}

/** The one way an app changes an order's status (M8.1). Returns the status now in force. */
export async function setOrderStatus(port: RpcPort, orderId: number, to: string, reason?: string): Promise<string> {
  try {
    return await port.rpc<string>('set_order_status', { p_order_id: orderId, p_to: to, p_reason: reason });
  } catch (e) {
    const m = e instanceof RpcError ? e.message : String(e);
    const code = (['invalid_transition', 'reason_required', 'not_your_order', 'login_required'] as const).find((c) => m.includes(c)) ?? 'unknown';
    throw new StatusError(code, m);
  }
}
