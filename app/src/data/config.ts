// Conexión con Supabase. La clave es la «publicable»: está pensada para ir en el navegador (la seguridad
// la ponen las políticas RLS). Nunca se pone aquí una clave secreta ni la service_role.
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL ?? 'https://wgnavlpkhyquxiihfbmp.supabase.co';
export const SUPABASE_PUBLISHABLE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? 'sb_publishable_g2zU5bjlVbI3sv1VCJBG3A_x5XaUKcv';
