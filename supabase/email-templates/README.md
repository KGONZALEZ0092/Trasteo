# Plantillas de correo de Trasteo (Supabase Auth), en 10 idiomas

Cada correo sale en el idioma de la app del usuario: la app guarda el idioma en la cuenta (`user_metadata.lang`) al
registrarse y cada vez que lo cambia. Si no hay idioma guardado, el correo sale en español.

Se pegan a mano en Supabase → Authentication → Emails (Templates). Para cada plantilla:
- **Subject**: el contenido completo del archivo `.asunto.txt` (una sola línea).
- **Message body**: el contenido completo del archivo `.html`.

| Plantilla de Supabase | Asunto | Cuerpo |
|---|---|---|
| Confirm signup | 1-confirmar-registro.asunto.txt | 1-confirmar-registro.html |
| Invite user | 2-invitacion.asunto.txt | 2-invitacion.html |
| Magic Link | 3-enlace-magico.asunto.txt | 3-enlace-magico.html |
| Change Email Address | 4-cambio-de-correo.asunto.txt | 4-cambio-de-correo.html |
| Reset Password | 5-restablecer-contrasena.asunto.txt | 5-restablecer-contrasena.html |
| Reauthentication | 6-reautenticacion.asunto.txt | 6-reautenticacion.html |

Variables de Supabase usadas: `{{ .ConfirmationURL }}`, `{{ .Email }}`, `{{ .NewEmail }}`, `{{ .Token }}`, `{{ .Data }}`.
Probadas con el motor de plantillas de Go (el de Supabase) con idioma inglés, árabe, sin idioma y sin datos.
Se generan con un script a partir de los textos; para cambiar un texto, edítalo en los 10 idiomas a la vez.
