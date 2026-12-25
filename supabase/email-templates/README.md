# Plantillas de correo de Trasteo (Supabase Auth)

Se pegan a mano en Supabase → Authentication → Emails (Templates). Cada archivo es el «Message body» (HTML).

| Plantilla de Supabase | Asunto | Archivo |
|---|---|---|
| Confirm signup | Confirma tu cuenta de Trasteo | 1-confirmar-registro.html |
| Invite user | Te han invitado a Trasteo | 2-invitacion.html |
| Magic Link | Tu enlace para entrar en Trasteo | 3-enlace-magico.html |
| Change Email Address | Confirma tu nuevo correo en Trasteo | 4-cambio-de-correo.html |
| Reset Password | Restablece tu contraseña de Trasteo | 5-restablecer-contrasena.html |
| Reauthentication | Tu código de verificación de Trasteo | 6-reautenticacion.html |

Variables de Supabase usadas: `{{ .ConfirmationURL }}`, `{{ .Email }}`, `{{ .NewEmail }}`, `{{ .Token }}`.
