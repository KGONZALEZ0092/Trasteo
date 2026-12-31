# Trasteo para Android (Google Play)

App de Android de Trasteo: una **Trusted Web Activity** que abre https://trasteo.app a pantalla completa con
Chrome. Cada cambio que se publica en la web llega también a la app sin volver a subirla a Google Play.
Solo hace falta subir una versión nueva si cambian el nombre, el icono, los colores o la dirección.

## Compilar

Requisitos: JDK 17 o superior, Gradle 8.13 o superior y el SDK de Android (plataforma 36).

```bash
export ANDROID_HOME=/ruta/al/android-sdk
export TRASTEO_KEYSTORE=/ruta/a/trasteo-upload.jks      # la clave de subida (NO está en el repositorio)
export TRASTEO_KEYSTORE_PASSWORD='…'
cd android && gradle bundleRelease
# Resultado: app/build/outputs/bundle/release/app-release.aab
```

Para cada versión nueva, sube `versionCode` (y `versionName`) en `app/build.gradle`.

## Verificación con la web

`/.well-known/assetlinks.json` (en la raíz del repositorio; el despliegue lo copia a trasteo.app) autoriza a la app
`app.trasteo.twa`. Debe contener la huella SHA-256 de:

1. La **clave de subida** (ya incluida).
2. La **clave de firma de Google Play** (Play Console › Prueba y lanzamiento › Configuración › Integridad de la app ›
   Firma de apps). Sin ella, la app instalada desde Google Play mostraría la barra del navegador.
