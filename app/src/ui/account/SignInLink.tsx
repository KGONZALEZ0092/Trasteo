// Enlace «Inicia sesión» dentro de un texto: abre la ventana de iniciar sesión o registrarse (App escucha el evento).
export const openSignIn = () => window.dispatchEvent(new Event('trasteo:open-account'));
export function SignInLink({ label }: { label: string }) {
  return <button type="button" onClick={(e) => { e.stopPropagation(); openSignIn(); }} className="signin-link underline font-bold text-amber-700 hover:text-amber-800">{label}</button>;
}
