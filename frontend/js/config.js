/**
 * ⚙️ CONFIGURAÇÃO DO SUPABASE
 * Pegue os dois valores em: Supabase → Project Settings → API Keys / Data API
 *  - SUPABASE_URL: "Project URL" (ex.: https://abcdefgh.supabase.co)
 *  - SUPABASE_KEY: a chave PÚBLICA ("publishable" — começa com sb_publishable_ —
 *                  ou a antiga "anon"). NUNCA coloque aqui a chave secreta / service_role.
 * A chave pública pode ficar no código: quem protege os dados são as regras (RLS) do banco.
 */
export const config = {
  SUPABASE_URL: 'https://hdzlrplnqjadtqiykgoc.supabase.co',
  SUPABASE_KEY: 'sb_publishable_tob2NAlHNYITi_J7vHv6Ag_DBbg0LQU',

  MEDIA_BUCKET: 'media',
  MAX_UPLOAD_MB: 20,
  STORAGE_PREFIX: 'samix:',
};

export const isConfigured = () =>
  /^https:\/\/.+\.supabase\.co\/?$/.test(config.SUPABASE_URL) && !config.SUPABASE_KEY.startsWith('COLE_AQUI');
