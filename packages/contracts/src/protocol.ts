export const contractVersion = 1 as const;
export const apiRoot = '/api/v1' as const;
export const errors = {
  INVALID_REQUEST: [400, 'Confira os dados enviados.'],
  UNAUTHENTICATED: [401, 'A sessão expirou. Entre novamente.'],
  FORBIDDEN: [403, 'A permissão necessária está ausente.'],
  AUTH_REJECTED: [403, 'A operação de passkey ou convite foi recusada. Tente de novo.'],
  NOT_FOUND: [404, 'O endereço solicitado não existe.'],
  CONFLICT: [409, 'Os dados mudaram. Atualize a página e tente de novo.'],
  IDEMPOTENCY_CONFLICT: [409, 'A chave já foi usada com outros dados.'],
  TOO_LARGE: [413, 'A solicitação excede o tamanho permitido.'],
  RATE_LIMITED: [429, 'Muitas tentativas. Aguarde um minuto.'],
  UNAVAILABLE: [503, 'O serviço está temporariamente indisponível.'],
} as const;
export type ErrorCode = keyof typeof errors;
export type Envelope<T> =
  | { version: 1; data: T }
  | { version: 1; error: { code: ErrorCode; message: string; requestId: string } };

