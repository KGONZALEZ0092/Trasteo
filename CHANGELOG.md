# Registro de cambios

## Clases: tareas libres

- Nuevo tipo de tarea «Tarea libre (escríbela tú)»: el profesor escribe qué hay que hacer (hasta 120 caracteres), con indicaciones y fecha opcionales. Los alumnos la ven y la marcan como hecha; no tiene botón «Practicar».
- Migración `supabase/migrations/20270101140000_clases_tarea_libre.sql` para que la tabla admita este tipo (`kind = 'free'`).

## Clases: permisos de tareas, alumnos y tareas hechas

- Nueva migración `supabase/migrations/20270101130000_clases_tareas_permisos.sql`: el profesor crea, ve y borra las tareas de sus clases y ve a sus alumnos y quién hizo cada tarea; el alumno ve sus clases y tareas, marca solo sus tareas hechas y puede salir. Hay que ejecutarla en Supabase.
- Si no se puede crear una tarea, el aviso muestra el motivo real.

## Crear clases durante el lanzamiento gratuito

- Nueva migración `supabase/migrations/20270101120000_clases_lanzamiento_gratis.sql`: cualquier usuario registrado puede crear clases solo a su nombre (y ver, renombrar y borrar las suyas). Hay que ejecutarla en Supabase.
- Si no se puede crear una clase, el aviso muestra el motivo real que devuelve Supabase.

## Micro recordado entre pantallas y Dos manos menos inclinado

- El micrófono recuerda si lo dejaste encendido o apagado: al entrar en otra pantalla con micro (juegos, Riffs, Cambios, Componer, Mapa de acordes, Escalas…) queda igual. Medir la voz no se enciende sola.
- Afinador: el micro se enciende siempre al entrar (si ya diste permiso; si no, se explica antes de pedirlo).
- Héroe del Mástil: si la última vez apagaste el micro, ya no se enciende solo.
- Dos manos: pista 3D menos inclinada, como el Héroe.

## Juegos solo en vertical, 3D en todos los juegos del iPhone y comentarios plegados

- Juegos: donde el navegador lo permite (Android instalada o a pantalla completa) se bloquea el giro a horizontal. En iPhone la web no puede bloquearlo, así que al girar el móvil se tapa el juego con el aviso «Gira el móvil».
- Notas del mástil: el 3D se aplica a un contenedor del mástil (Safari no inclina el propio SVG). Dos manos y Eco ya usan la perspectiva dentro del transform.
- Canción: los comentarios van plegados; el título muestra «Comentarios (N)» y se despliegan al tocarlo (publicado con «Seguir letra arranca solo»).

## «Seguir letra» arranca solo

- Al pulsar «Seguir letra» empieza directamente (con la cuenta de entrada 1-2-3-4), sin tener que darle después al play.

## Héroe del Mástil: pista 3D menos inclinada

- La pista por la que bajan los acordes se inclina menos (36° en vez de 50°, con una perspectiva más suave), ocupa todo el alto y las fichas se estiran menos, así que se leen mejor.

## «Seguir letra» con autoscroll continuo

- Mientras suena, la letra se desliza con suavidad para dejar la línea que toca a un tercio de la pantalla. Si mueves tú la pantalla, espera 2,5 s y retoma. Tocar los botones del propio panel ya no lo pausa.

## Juegos con el color del tema, reinicio en «Seguir letra» y Riffs sin nota de derechos

- Juegos (Héroe, Dos manos, Eco, Notas del mástil, Riffs jugables): los botones verdes pasan a neón con el color del tema, el nombre del juego en la cabecera también, y la barra de energía (en verde) y la de progreso usan el color del tema. Las fichas de los cinco carriles mantienen sus colores.
- El patrón rítmico flotante del Héroe es ahora un cristal oscuro semitransparente que deja ver la pista.
- «Seguir letra» tiene un botón para volver a empezar desde el principio.
- Riffs: se quita el texto final sobre derechos.

## Héroe del Mástil: 3D en iPhone y acordes del ritmo guardado

- La perspectiva 3D va ahora dentro del propio transform de la pista (Héroe, Dos manos y Eco), porque Safari en iPhone no aplicaba la del contenedor y la pista se veía plana.
- Al volver a abrir el juego con un ritmo guardado de otra vez, se recuperan sus acordes y su progresión (antes se quedaba con un solo acorde, Sol). Se conserva el tempo guardado.
- Maqueta de los botones neón con el color del tema (docs/mockups/juegos-botones-neon.png).

## Pellizcar la letra para ampliarla y micro con el color del tema

- En la canción, pellizcar con dos dedos (o Ctrl + rueda / pellizco del panel táctil en el ordenador) amplía o reduce la letra, y se guarda como el tamaño de letra de siempre.
- El interruptor del micrófono usa el color del tema cuando está encendido.

## Efecto al sostener una nota en el Héroe del Mástil

- Mientras mantienes una nota o acorde largo, la estela se ilumina y vibra y salen chispas continuas con el color del carril en la línea de golpeo. Con «reducir movimiento» queda solo el brillo.

## La racha enciende la banda en el Héroe del Mástil

- Además de la barra de energía, la racha suma instrumentos: batería con 4 aciertos seguidos, bajo con 10 y teclado con 20. Al fallar, la banda vuelve a lo que marque la energía.

## Arreglo: el 3D del Héroe ya no pasa a plano solo

- El tiempo en pausa se contaba como si el equipo fuera lento y, tras pausar y reanudar, el juego bajaba a plano. Ahora se mide frame a frame ignorando pausas; solo si va de verdad lento (<30 fps dos tandas seguidas) pasa de 3D total a 3D suave durante esa partida, con aviso. Nunca pasa a plano solo.
- El fundido del fondo de la pista 3D usa un degradado en vez de una máscara (más ligero).

## Panel de la canción con ancho ajustable

- En escritorio, un tirador entre la letra y el panel derecho permite arrastrar para ensanchar uno u otro (se guarda; doble clic vuelve al ancho normal; también con las flechas).
- Los botones «Escuchar con sus acordes» de «Cómo tocarla» usan el estilo neón con el color del tema.

## Efectos 3D en los juegos y controles con el color del tema

- Nuevo ajuste «Efectos 3D en los juegos» (Ajustes › Aspecto y ajustes del Héroe): Plano, 3D suave o 3D total. Con «reducir movimiento» del sistema se juega en plano; si el móvil va lento baja un nivel durante la partida.
- Héroe del Mástil: pista en perspectiva, fichas con grosor, discos de golpeo que se hunden (3D total) y sacudida cada 10 de racha. El nombre del acorde siempre cabe en la ficha.
- Dos manos en perspectiva con pads que se hunden; Eco con cuadrícula inclinada y pad tipo tambor; Notas del mástil con el mástil inclinado y teclas; Riffs jugables con la tablatura inclinada.
- «Escuchar» (Ritmos, Arpegios y Riffs) usa el color del tema, y la velocidad pasa a barras de ecualizador en ese color.

## Página Juegos solo con juegos y «Escuchar» en neón

- La página Juegos ya no muestra las herramientas (y Útiles no muestra los juegos), también en escritorio.
- En escritorio cada juego lleva una miniatura. Se añade «Riffs jugables» a la lista de juegos.
- El botón «Escuchar» de Ritmos y Arpegios y su control de velocidad pasan al estilo neón.

## 2027-01-01 · Riffs jugables y accesos de escritorio

- Nuevo «Jugar este riff» en Aprende › Riffs: la tablatura corre hacia una línea de golpeo y el micrófono comprueba cada nota (afinación y tiempo: perfecto, pronto, tarde o fallo). Puntos, racha, precisión y estrellas (se guarda la mejor marca de cada riff). Velocidad 50/75/100 %, repetir un tramo de compases, acompañamiento de batería y guitarra guía. Sin micrófono se juega pulsando la pantalla o una tecla al ritmo. La pestaña Riffs anterior sigue igual.
- Escritorio: botones en la cabecera para el Mapa de acordes y el Metrónomo (antes solo estaban en el menú del móvil).

## 2026-12-31 · Héroe del Mástil: nuevo diseño

- Pantalla más limpia: marcador en 4 tarjetas (puntos, racha, precisión y estrellas), barra de progreso y una sola línea de resumen con un botón «Ajustes» que reúne todos los controles de antes (ritmo, patrón, tónica, escala o canción, notas/acordes, dificultad, cambio de acorde, tempo, práctica, banda, retraso y calibración del micrófono).
- Nuevo: velocidad 50 / 75 / 100 % sobre el tempo del ritmo y «Tramo» para repetir un grupo de compases (se marca en morado en la barra de progreso).
- Franja «Oigo» con lo que detecta el micrófono y su nivel; la carta del acorde siguiente se marca con «SIGUIENTE».
- En escritorio, dos columnas: el juego a la izquierda y, a la derecha, lo que oye el micrófono, el siguiente acorde con su diagrama y los ajustes.

## Subidas sin cuenta y aviso del cancionero
- El aviso «El cancionero está creciendo» ya no sale al entrar: aparece al volver a la lista después de abrir una canción.
- Migración `20261231210000_subidas_sin_cuenta.sql`: los invitados pueden ver y publicar versiones (autor «Anónimo»), y nadie puede firmar una canción o versión en nombre de otro usuario.

## App de Android para Google Play
- Proyecto `android/`: Trusted Web Activity (`app.trasteo.twa`) que abre https://trasteo.app a pantalla completa.
- `/.well-known/assetlinks.json` publicado con la web (verificación de la app con el dominio).
- `docs/google-play/`: ficha de la tienda, icono 512, gráfico destacado y capturas.

## Mapa de acordes: escucha tu guitarra

- Botón «Mi guitarra» en el mapa: el micrófono reconoce cada acorde que tocas, lo añade a «Tu camino» y el mapa propone las siguientes opciones desde él. Indica si el acorde era seguro, con tensión, con color o fuera de las propuestas. Mientras suena la app, el micro no escucha.

## Mapa de acordes (vistas Pasos y Árbol)

- Nueva herramienta en Útiles › «Mapa de acordes» (también con el botón «Mapa» del diccionario, que abre el mapa en ese acorde, y en `?vista=mapa-acordes`).
- Vista «Pasos»: desde el acorde actual, opciones seguras (misma tonalidad, notas en común), con tensión (dominantes) y con color (acordes prestados), con la explicación de por qué suenan bien, sus siguientes pasos y caminos conocidos (pop, ii–V–I, cadencia andaluza…).
- Vista «Árbol»: ramas que llevan a otros acordes pasando por su séptima (dominante secundaria), con un segundo nivel de ramas.
- «Tu camino» se escucha con la guitarra, se puede deshacer y se lleva a Componer como «Mi idea».

## País del usuario y rankings por país

- Al registrarse se puede elegir el país (se propone el del idioma del navegador) y cambiarlo en Perfil › Editar.
- El ranking tiene un filtro por país («Todo el mundo» o un país, con atajo a «solo mi país») y muestra la bandera junto a cada nombre.
- Necesita la migración `supabase/migrations/20261231200000_pais_usuario.sql` (columna `country` en `user_scores`). Mientras no se ejecute, las puntuaciones se siguen guardando sin el país.

## Notas del mástil: micrófono, cuatro modos nuevos y mapa de calor

- Se puede responder tocando la guitarra («Con mi guitarra»): la app escucha la nota (mismo detector que el afinador) y avanza sola. Medidor de nivel y la nota oída en pantalla.
- Modos nuevos: Octavas (la misma nota en tres sitios), De oído (suena una nota sin nombre), A tempo (con metrónomo; sube 5 BPM cada cuatro aciertos) e Intervalos (desde la raíz marcada).
- «Tu progreso»: mapa de calor del mástil (verde, ámbar, rojo según lo que fallas) y notas débiles, guardados en el dispositivo.
- Botón «Terminar» durante la ronda.

## Más páginas para Google: ritmos, escalas, ukelele y canciones fáciles

- trasteo.app/ritmos/ y una página por ritmo (93): patrón de rasgueo, compás, tempo, consejo, progresiones y variaciones.
- trasteo.app/escalas/ y 60 escalas (pentatónica menor y mayor, mayor, menor y blues en los 12 tonos), con el mástil de guitarra y de ukelele.
- trasteo.app/ukelele/acordes/ y 168 acordes de ukelele con su diagrama.
- trasteo.app/canciones-faciles/ (por número de acordes) y trasteo.app/canciones-sin-cejilla/.
- Al entrar, la app abre ese ritmo, esa escala o ese acorde de ukelele. Todas van al sitemap.xml (unas 1.000 direcciones).

## Tarjeta para compartir: letra del logo

- La imagen para historias usa la misma letra y degradado del logo de la cabecera (Syne 800, licencia OFL, incluida en `app/public/fonts`).

## Páginas para Google (afinador, metrónomo y acordes) y tarjeta para compartir resultados

- Nuevas páginas: trasteo.app/afinador/, trasteo.app/metronomo/, trasteo.app/acordes/ y una por acorde (252, p. ej. trasteo.app/acordes/a-menor/), con título, descripción, diagramas, formas, notas y canciones con ese acorde escritas en el HTML. Al abrirlas se abre la herramienta o el diccionario en ese acorde. Todas van al sitemap.xml.
- Los diagramas salen del mismo código del diccionario (compilado al montar la web: `tools/deploy/build-seo.mjs`).
- Metrónomo suelto en Útiles › Metrónomo.
- Héroe del Mástil, Eco rítmico y Dos manos: botón «Compartir en historias» que crea una imagen 1080×1920 con el resultado (nota, estrellas, puntos) para subirla a Instagram.

## Aviso de transcripción en canciones de usuarios · 28/12/2026
- Al final de las canciones subidas por usuarios (con nombre o anónimas) aparece un aviso: es la transcripción personal de un usuario, solo para uso personal y de aprendizaje, sin copia, redistribución ni uso comercial. No sale en las de Trasteo (dominio público).

## Héroe del Mástil: solo los ritmos de Aprende · 28/12/2026
- El selector de estilo muestra solo «Ritmos · …» (los mismos que en Aprende › Ritmos). Los estilos propios del juego (ajustes guardados, Camino, retos) se abren con su ritmo equivalente, y completarlo sigue contando para ese paso del Camino o del reto.

## Héroe del Mástil: partidas con estrellas, energía, notas largas, banda que se suma y calibración · 28/12/2026
- Cada partida dura unos 70 s (8 a 32 compases) y termina con nota (S, A, B, C, D) y de 0 a 3 estrellas; se guarda la mejor marca por ritmo o canción y se ve junto a la barra de energía. El modo práctica sigue sin final.
- Barra de energía del público: sube al acertar y baja al fallar (lo que resta depende de cuántas notas caen por segundo; los dos primeros compases no restan; en Fácil y con micrófono resta menos). Si se vacía, se pierde la partida. Multiplicador ×2/×3/×4 con rachas de 10/20/30.
- Notas largas: cada 8 compases y en el último, un golpe en el 1 que hay que mantener pulsado (con el micrófono basta con dejar sonar).
- Banda que se suma: empieza con el clic, entra la batería, luego el bajo y luego un teclado suave según la energía, y baja con margen (no por un fallo suelto). Botón para tenerla siempre entera.
- Micrófono: los ataques que no caen en ninguna nota ya no cuentan (un abanico o un rasgueo da varios ataques y cortaba la racha). Botón «Calibrar»: 4 clics y 8 rasgueos para ajustar el retraso solo y, si se oye flojo, subir la sensibilidad.

## «Inicia sesión» enlazado, mástil de Riffs y Héroe del Mástil en pantallas bajas · 28/12/2026
- Los avisos «Inicia sesión para sumar puntos / entrar en el ranking» llevan «Inicia sesión» como enlace que abre la ventana de acceso o registro.
- Riffs: el mástil no pasa de 560 px de ancho en ordenador.
- Héroe del Mástil en pantallas anchas y bajas (portátiles tipo Surface): controles a la izquierda y la pista a toda la altura a la derecha.

## Comentarios: lectura sin sesión · 28/12/2026
- Migración 20261231180000_comentarios_lectura_publica.sql: los visitantes sin sesión no podían leer los comentarios (la regla de lectura llamaba a is_app_admin(), que no pueden ejecutar). Ahora hay una regla para visitantes (solo visibles) y otra para usuarios con sesión.

## Ajustes: color elegido visible en modo oscuro · 28/12/2026
- En modo oscuro, el tema de color elegido se marca con borde y brillo de su propio color (antes no se distinguía de los demás).
## Búsqueda sin resultados: propone añadir la canción · 27/12/2026
- Si la canción buscada no está en el catálogo: «Esta aún no la tenemos», con un botón para añadirla (título ya puesto) y ganar 20 puntos. Pedirla queda como segunda opción.

## Aviso para subir canciones, 20 puntos por canción e insignia para los 20 primeros · 27/12/2026
- Al entrar en la app, aviso «El cancionero está creciendo» con el botón «Subir canción». Sale como mucho una vez cada 7 días (30 si se pulsa el botón) y no aparece al abrir un enlace a una canción ni en el modo niños.
- Cada canción subida con cuenta suma 20 puntos, también las ya subidas. Requiere la migración 20261231170000_puntos_por_cancion.sql.
- La insignia «Miembro original» pasa de los 10 a los 20 primeros registrados. Se celebra al entrar y ya se ve en tu propio perfil (antes la v3 no leía tu número de fundador).

## Héroe del Mástil: panel del patrón legible en modo oscuro · 27/12/2026
- El panel flotante del patrón rítmico salía con texto blanco sobre fondo claro en modo oscuro; ahora el fondo también es oscuro.

## Cómo tocarla: «Duración de cada acorde» plegada · 27/12/2026
- La fila de duraciones aparece siempre plegada y se abre al tocarla; si hay duraciones cambiadas, lo indica con «personalizada».
- Historia de Instagram para promocionar Trasteo (docs/instagram/trasteo-historia.png).

## Direcciones públicas del aviso legal · 27/12/2026
- trasteo.app/privacidad/, trasteo.app/condiciones/ y trasteo.app/aviso-legal/ abren la app con esa parte del aviso legal (también ?vista=privacidad|condiciones|aviso-legal). Las pide Google para «Iniciar sesión con Google».

## Resumen de la semana solo con sesión iniciada · 27/12/2026
- El aviso «Tu resumen de la semana está listo» y la ventana del resumen solo aparecen si has iniciado sesión.

## Cuenta: el botón de Google solo aparece si está activado · 27/12/2026
- «Continuar con Google» se oculta mientras el proveedor de Google no esté activado en Supabase (antes llevaba a una página de error «provider is not enabled»).

## Cómo tocarla: duración de cada acorde · 26/12/2026
- Nueva fila «Duración de cada acorde»: cada acorde de la canción se toca para cambiar lo que dura (1 compás → 2 compases → medio compás → 1 tiempo). El ritmo y el arpegio siguen esas duraciones; «Restablecer» vuelve a un compás por acorde. Se guarda por canción en el dispositivo.
- El arpegio pasa a tocar un compás por acorde por defecto, igual que el ritmo (antes eran dos).

## Desde foto: recorte de todas las fotos y acordes en negrita · 26/12/2026
- Al subir varias fotos, la pantalla de recorte mostraba siempre la primera imagen; ahora cada foto se ve y se recorta por separado.
- Los acordes en negrita que el lector lee dos veces («Cc», «CC», «Gg7») se corrigen a C, G7…, así esas líneas de acordes ya no se quedan sin convertir.

## Desde foto: línea de acordes encima de la letra · 26/12/2026
- Una línea corta que va encima de la letra y cuyas palabras parecen acordes se trata como línea de acordes: se corrigen confusiones típicas del lector («Arn»→Am, «6»→G, «O»→D, «(»→C, «Bl»→B7) sin mover las columnas.

## Desde foto: capturas en modo oscuro y acordes de color · 26/12/2026
- Antes de leer la foto, si el fondo es oscuro (capturas de apps en modo oscuro) se invierte a letra negra sobre blanco, se estira el contraste y los acordes de color (naranja, azul…) se conservan.

## Comentarios en las canciones y sin zoom en la app instalada · 26/12/2026
- Al final de cada canción, sección «Comentarios»: todos pueden leerlos; escribir requiere sesión. Cada usuario borra los suyos; el administrador puede ocultar o borrar cualquiera. Límite de 1000 caracteres y 10 comentarios por hora. Requiere la migración 20261231160000_comentarios_canciones.sql.
- Instalada como app (PWA) ya no se puede hacer zoom con dos dedos ni con doble toque; en el navegador normal se mantiene.

## Subir canción: dirección ocupada por una canción oculta · 26/12/2026
- Si la dirección de la canción ya la usa una canción oculta (que no se ve en el listado), se usa la siguiente libre (-2, -3…) en vez de fallar con «songs_url_key».

## Desde foto: recortar la imagen y anotaciones en los acordes · 26/12/2026
- Antes de leer cada foto aparece una pantalla para recortarla (mover el recuadro o sus esquinas) y quedarse solo con la letra y los acordes; también «Usar toda» o «Cancelar».
- Las líneas de acordes con anotaciones entre paréntesis («SIm(golpe seco)», «(bis)», «(x2)») ya se reconocen como acordes.

## Desde foto: acordes en cifrado latino en mayúsculas · 26/12/2026
- El importador reconoce acordes latinos en MAYÚSCULAS (SIm, MIm, LA, RE, FA#, SOL7, LAM, DO/SOL), como los que salen al leer una foto o en muchos cancioneros, y los pasa a cifrado americano encima de la letra.

## Riffs y Ritmos: cambios al instante · 26/12/2026
- Riffs: al cambiar de instrumento o de velocidad mientras suena, sigue desde la nota actual con el nuevo sonido.
- Ritmos: al cambiar de instrumento mientras suena, el ritmo continúa con el instrumento nuevo (antes se paraba).

## Editor de canciones: arrastre hasta el final, varias fotos · 26/12/2026
- Al arrastrar un acorde, si el dedo se queda cerca del borde de arriba o de abajo, la letra sigue desplazándose sola (antes solo se movía si movías el dedo).
- «Desde foto» permite elegir imágenes de la galería o archivos (no solo la cámara) y varias a la vez: se leen en orden y se juntan.
- Aviso al guardar más corto: «Al guardar confirmas que tienes derecho a publicar este contenido».

## Arreglo al subir canciones · 26/12/2026
- Migración `20261231140000_arreglar_check_song_submission.sql`: el disparador de comprobación de envíos leía `new.content` y la tabla de canciones usa `raw_content` («record "new" has no field "content"»). Se conservan todas sus comprobaciones.

## Compatibilidad con iPad y iPhone antiguos · 26/12/2026
- La app se compila para Safari 12 y navegadores de 2018 en adelante (antes solo para navegadores recientes, y en iPads antiguos se quedaba la pantalla en blanco).
- Pequeños parches en `index.html` para funciones que faltan en iOS 12 (`matchAll`, `Object.fromEntries`, `globalThis`, `queueMicrotask`) y alternativa al `ResizeObserver` del afinador.

## La racha diaria solo cuenta con sesión iniciada · 26/12/2026
- Sin cuenta ya no aparece «🔥 Racha de 1 día» al entrar, igual que la rutina y el reto semanal.

## Panel de admin: pestaña Usuarios · ajustes en la cuenta · 26/12/2026
- Nueva pestaña «Usuarios» en el Panel de administración: total de cuentas, confirmadas, altas de hoy/7/30 días, activos y lista de los últimos registros con el correo enmascarado (migración `20261231120000_admin_usuarios.sql`).
- Ya no sale en cada inicio «No se pudieron guardar tus ajustes en tu cuenta»: faltaba la columna `profiles.preferences`. La migración `20261231130000_perfil_preferencias.sql` la añade y limita cada perfil a su dueño; mientras no se ejecute, los ajustes se quedan en el dispositivo sin avisar.

## Sin canción de prueba, canciones revisadas y villancicos · 26/12/2026
- Se elimina del código la «Canción de prueba»: el listado muestra solo las canciones de la base de datos.
- «Sin revisar»: las canciones oficiales cuentan como revisadas y el administrador puede marcar cualquiera con «Marcar revisada» (migración `20261230120000_canciones_revisadas.sql`).
- `supabase/seed/villancicos_libres.sql`: 24 villancicos de dominio público con letra y acordes (solo añade, no borra). Las páginas de Google los agrupan en Villancicos.

## Panel de admin: permiso de denuncias y búsqueda sin resultados · 26/12/2026
- Migración que da a la tabla de denuncias el permiso de lectura que le faltaba (las filas siguen limitadas al administrador por su regla RLS).
- La búsqueda del panel avisa cuando no encuentra nada y explica que la «Canción de prueba» viene incluida en la app.

## Vistas seguras y canciones ocultas fuera de la API · 25/12/2026
- Migración que corrige los 4 errores «Security Definer View» del Security Advisor (song_scores, song_requests_ranked, community_points y weekly_challenge_ranking) sin cambiar los rankings, y que impide leer las canciones ocultas desde la API. Probada en una base local que reproduce las vistas y reglas reales (antes/después idénticos salvo las canciones ocultas) y con su reversión.

## Lanzamiento: privacidad, anti-bots, papelera de admin y páginas para Google · 25/12/2026
- Política de privacidad completa (pestaña «Privacidad» en Información legal): datos, proveedores, base legal, plazos, derechos, menores y almacenamiento local. Enlace desde el registro. Las condiciones de uso reflejan que todo es gratis.
- Protección anti-bots con Cloudflare Turnstile en registro, inicio de sesión y recuperación de contraseña (se completa activando el CAPTCHA en Supabase).
- Administrador: eliminar canciones (van a una papelera con sus votos y favoritos, y se pueden restaurar) desde el panel y desde la propia canción, donde también se pueden ocultar.
- Google: páginas por autor (/cancion/<autor>/) y de villancicos, migas de pan, texto propio por canción (acordes y si son fáciles, sin cejilla) y más direcciones en el sitemap.
- SQL: borrar la cuenta de prueba y consulta de diagnóstico de las vistas que marca el Security Advisor.

## Correos de la cuenta en el idioma del usuario · 25/12/2026
- La app guarda el idioma elegido en la cuenta (al registrarse y al cambiar de idioma), y las plantillas de correo de Supabase lo usan: confirmación, invitación, enlace mágico, cambio de correo, contraseña y código de verificación salen en el idioma del usuario (10 idiomas; español si no hay ninguno). En árabe, de derecha a izquierda.

## Aviso de confirmación de correo y plantillas en español · 25/12/2026
- Al registrarse con correo, la ventana de cuenta muestra un aviso fijo: «Revisa tu correo», con la dirección a la que se envió, recordatorio de mirar en spam, y un botón para iniciar sesión cuando ya esté confirmado (con el correo ya escrito).
- Plantillas de correo de Supabase en español (confirmar registro, invitación, enlace mágico, cambio de correo, restablecer contraseña y código de verificación) en supabase/email-templates/.

## Perfil solo con sesión · 25/12/2026
- Sin sesión iniciada, el botón de perfil abre la pantalla de iniciar sesión en vez de un perfil vacío. El ranking sigue visible para todos.

## Todo gratis y aviso legal sin datos personales · 25/12/2026
- Lanzamiento gratuito: todas las funciones están disponibles para todo el mundo (estilos de la Banda, setlists de grupo, clases…). Se quita «Trasteo PRO» de Ajustes y el interruptor de pruebas; los pagos quedan preparados para activarlos más adelante (FREE_LAUNCH en features/pro/checkout.ts).
- Aviso legal: sin el aviso de «Borrador» y sin nombre, NIF ni domicilio; el titular se identifica con el correo info@trasteo.app.
- La rutina de hoy y el reto semanal solo se muestran con la sesión iniciada.

## Título de la canción en la pestaña y enlace de confirmación · 25/12/2026
- La pestaña del navegador muestra la canción abierta («La cucaracha — Tradicional · Acordes | Trasteo»), también para buscadores.
- El enlace del correo de confirmación de cuenta vuelve siempre a la web (trasteo.app).
- La publicación automática vuelve a estar activa (estaba desactivada) y su archivo de configuración está corregido.

## Trasteo en trasteo.app · 25/12/2026
- La web pasa al dominio propio https://trasteo.app (raíz del dominio). Las canciones quedan en trasteo.app/cancion/<artista>/<título>/; las páginas para buscadores, el sitemap y el robots.txt usan ya trasteo.app.
- Los enlaces antiguos de kgonzalez0092.github.io/Trasteo/… siguen funcionando: GitHub los redirige y la app los lleva a la misma canción o pantalla (también ?vista=…, /clasica/ y /v3/).
- Correo de contacto info@trasteo.app en el aviso legal y en el formulario de contacto.
- La imagen de «Mi semana» y la dirección guardada de las canciones nuevas usan trasteo.app.

## Cada canción con su dirección y su página para Google · 25/12/2026
- Al abrir una canción, la dirección cambia a cancion/<artista>/<título>/ (p. ej. /Trasteo/cancion/tradicional/al-pasar-la-barca/). Se puede copiar y compartir; al entrar por ella se abre esa canción, y «Atrás» vuelve a la lista.
- Al publicar, se genera una página estática por canción con título, artista, acordes y letra ya escritos en el HTML, más título y descripción propios, dirección canónica y datos estructurados, para que Google pueda leerla e indexarla. También se generan un índice de canciones (cancion/), sitemap.xml y robots.txt.
- Las canciones nuevas tienen su página en la publicación diaria automática; mientras tanto, su dirección ya abre la app igualmente (404.html).
- Inicio de sesión con Google, recuperar contraseña, retos y pagos vuelven siempre a la dirección principal de la app.

## Modo oscuro más completo y editor de canciones más grande · 25/12/2026
- Modo oscuro: arreglados los fondos claros que quedaban con letra blanca (pestañas del Perfil y otras barras) y las cajas de colores (avisos ámbar, verdes, azules, rosas y violetas), con su texto aclarado. Revisadas en modo oscuro todas las pantallas principales.
- Los iconos de los menús desplegables (Juegos, Útiles, Cuenta…) mantienen sus colores en modo oscuro, como en el claro.
- En escritorio, la ventana «Nueva canción o versión» es mucho más ancha y alta, con más espacio para la letra y para arrastrar acordes; el botón Guardar sigue a la vista.

## Arreglos: modo oscuro y rutina del día · 25/12/2026
- Modo oscuro: la tarjeta «Modo niños» de Ajustes tenía letra blanca sobre fondo claro; ahora tiene fondo oscuro. La pantalla del modo niños conserva sus colores claros aunque el modo oscuro esté activo.
- Rutina del día: el paso «Tu camino» se marca al abrir la lección que propone (antes solo al aprobar el test). El paso del día queda fijo y no cambia al completarlo.

## Riffs: tocar con tu guitarra · 25/12/2026
- Nuevo botón «Tocar con mi guitarra» en los riffs: el micrófono escucha y, cuando tocas la nota iluminada, el mástil y la tablatura pasan a la siguiente (que va corriendo hacia la derecha). Funciona también con notas repetidas.
- Muestra la nota que hay que tocar, la que se oye y el nivel del micrófono. Al terminar el riff vuelve a empezar.

## 12 riffs nuevos de dominio público · 25/12/2026
- Para empezar: Jingle Bells, Oh! Susanna, Noche de paz, Canción de cuna de Brahms, Amazing Grace y un lick de pentatónica en La menor.
- Intermedio: En la gruta del rey de la montaña (Grieg), La primavera (Vivaldi), El Danubio azul (Strauss), La casa del sol naciente (arpegio) y La bamba (arpegio).
- Avanzado: Marcha turca (Mozart).
- Digitados para no pasar del traste 9. Ya hay 23 riffs, traducidos a los 10 idiomas.

## Tablatura de los riffs en movimiento · 25/12/2026
- La tablatura de los riffs avanza sola hacia la derecha mientras suena y resalta en amarillo la nota que se está tocando. Los nombres de las cuerdas se quedan fijos a la izquierda.

## Acceso directo a los riffs · 25/12/2026
- «Riffs para puntear» aparece en el menú Útiles, además de en la pestaña de Aprende.

## Modo niños · 25/12/2026
- Nuevo «Modo niños» en Ajustes: pantalla sencilla con 4 botones grandes (Aprende, Juega, Canciones, Afinar), sin anuncios, cuenta ni comunidad. Para salir hay que resolver una suma.
- 10 lecciones con dibujos y palabras sencillas: partes de la guitarra, cómo cogerla, las seis cuerdas, los dedos con número y color, rasgueo, Mi menor, Do fácil, Sol7 fácil, cambiar de acorde y primera canción.
- Acordes de 1–2 dedos con los dedos en colores, que se pueden escuchar.
- 6 canciones infantiles tradicionales con acordes fáciles.
- Juegos adaptados: Notas de las cuerdas (solo cuerdas al aire), Eco rítmico fácil y Dos manos despacio (70 BPM).
- Álbum de pegatinas como premio en lugar de puntos.
- Traducido a los 10 idiomas.
- Notas del mástil: el botón de volver ya no queda tapado por la barra de estado en el iPhone instalado como app.

## Reto entre amigos por enlace · 25/12/2026
- Al terminar Notas del mástil, Eco rítmico o Dos manos: botón «Retar a un amigo». Comparte un enlace (WhatsApp, etc.) con tu puntuación y la partida exacta (ajustes, tempo y semilla).
- Quien lo abre juega la misma partida con los ajustes bloqueados, ve «X te reta: N puntos» y al acabar si ha ganado, empatado o cuánto le faltó, con «Devolver el reto». Sin servidor: todo va en el enlace y se valida al abrirlo.

## Juego «Notas del mástil» · 25/12/2026
- Nuevo juego en Juegos: «¿Qué nota es?» (se ilumina una posición y eliges la nota) y «Encuéntrala» (te pide una nota y la tocas en la cuerda indicada). Rondas de 60 s con puntos por racha y rapidez, récord, sonido de guitarra real y repaso de las notas falladas, que salen más a menudo.
- Ajustes: trastes 0–5, 5–12 o todo; qué cuerdas; solo notas naturales. Respeta la notación Do/Re/Mi o C/D/E.

## Riffs de dominio público y 24 ritmos nuevos · 25/12/2026
- Aprende › Riffs: 11 melodías de dominio público (Oda a la alegría, Estrellita, Martinillo, La cucaracha, When the Saints, Greensleeves, Para Elisa, Canon de Pachelbel, Romance anónimo, boogie de blues, cadencia andaluza) con mástil que se ilumina nota a nota, tablatura, guitarra real, velocidad, repetición y avance nota a nota. La digitación se calcula sola buscando la posición más cómoda.
- Ritmos: salsa, cha-cha-chá, guaracha, vallenato, cueca, chamamé, candombe, baião, forró, jota, pasodoble, muiñeira, farruca, tientos, verdiales, colombianas, metal, grunge, Motown, bluegrass, gospel, calypso, afrobeat y zouk, cada uno con sus progresiones (92 en total).
- Traducidos a los 9 idiomas.

## Tocar con micro, Mi semana y peticiones · 25/12/2026
- Canción: botón «Micro». El micrófono escucha cada rasgueo y, si suena el acorde que toca (o el siguiente), lo marca en verde y avanza; la letra se desplaza sola. Tocar un acorde de la letra salta a ese punto; «Saltar acorde» y contador de aciertos. Lo dudoso no avanza.
- «Mi semana»: minutos de los últimos 7 días (y comparación con la anterior), días tocando, racha, mejor precisión en juegos, oído, tempo máximo y canciones abiertas. Imagen para compartir (WhatsApp, Instagram…). Se abre desde el perfil y, domingo y lunes, desde un aviso en la portada.
- Peticiones: si la búsqueda no encuentra la canción, botón «Pide "…"» con el título ya escrito; el panel de administración muestra las más pedidas; el aviso de error indica el motivo.
- SQL `20261226120000_peticiones_permisos.sql`: permisos para pedir y votar (con cuenta), ver (todos).

## Editor de acordes arrastrables y volúmenes de la Banda · 25/12/2026
- Nueva canción: modo «Arrastrar acordes» además del modo Texto. Cada línea tiene encima su carril; los acordes se arrastran desde la paleta (acordes de la canción + básicos + «Otro…») con el dedo o el ratón, se mueven, se sacan fuera para quitarlos, y al tocar un acorde o el hueco del carril se escribe uno. Se valida que lo escrito sea un acorde (acepta también Do, Re, Mi…). Botón «Pantalla completa» y desplazamiento automático al arrastrar cerca del borde.
- Al guardar se avisan los acordes no válidos entre corchetes (los rótulos tipo [Estribillo] se respetan).
- Las ventanas ya no se cierran si se suelta el dedo fuera tras pulsar dentro.
- Banda: niveles igualados entre instrumentos (medidos): el bajo baja ~6,5 dB, la guitarra acústica sube ~8 dB, la eléctrica baja ~4 dB y piano, teclados, armónica y saxo suben.
- Diccionario: la pestaña «Arpegios por Ritmo» con margen y el icono del color del texto.

## Componer: «Mi tono» · 25/12/2026
- En Componer, el bloque «Mi tono» mide tu voz (o usa la medida guardada) y propone los 3 tonos más cómodos para cantar, priorizando los de acordes fáciles sin cejilla (★). Al tocar uno se usa como tono de la canción.

## Banda: guitarra española más presente · 25/12/2026
- La guitarra española de la Banda sonaba mucho más baja que las otras guitarras (sus muestras están grabadas ~9 dB más bajas): sube unos 6,6 dB.

## Héroe del Mástil: micro en modo Notas más fiable · 25/12/2026
- En modo Notas el micro ya no da por tocada una nota que es del acompañamiento del juego: exige un tono claro y bastante más fuerte que el fondo, y una nota que no toca ahora solo cuenta como fallo si se oye con mucha claridad.
- El medidor de nivel del micro del juego usa la misma escala que el del afinador.

## Arpegios con la forma elegida · 25/12/2026
- En «Arpegios por ritmo», los arpegios suenan y se escriben (tablatura) con la forma del acorde elegida en «Formas de tocar» (abierta, cejilla en La o en Mi).
- «Golpe» y «Arpegio» van a la derecha, uno encima del otro.

## Diccionario: notas visibles y estilos en desplegable · 25/12/2026
- Las notas del acorde (C · E · G) ya no quedan tapadas por «Golpe» y «Arpegio»: en pantallas estrechas los botones bajan a su propia fila.
- Los estilos de los arpegios se eligen en un desplegable, como en Ritmos.

## Rutina del día que se cumple de verdad · 25/12/2026
- «Calienta» ya no se marca al abrir el juego: cuenta al terminar una partida del juego de ese día (Eco rítmico, Dos manos, o el Héroe del Mástil con al menos 8 notas).
- «Tu camino» abre directamente la lección o el ejercicio que toca (antes se quedaba en Aprende). También al pulsar una lección desde el Camino.

## Impresión más limpia · 25/12/2026
- Al imprimir una canción no sale la barra inferior, ni la tira de acordes o «Cómo tocarla» si están plegadas, ni sus botones.

## Vuelven los iconos originales · 25/12/2026
- Vuelven los iconos de Font Awesome en toda la app; el afinador mantiene el icono de onda (Phosphor).
- Font Awesome 6.4.0 se sirve desde la propia app (`app/public/vendor/fontawesome`, licencias en su LICENSE.txt), así funciona sin conexión.

## Logo con brillo que late · 25/12/2026
- El brillo de neón detrás de «TRASTEO» parpadea suavemente (sube y baja cada 3,2 s). Se desactiva si el sistema pide reducir el movimiento.

## Logo con su letra original · 25/12/2026
- «TRASTEO» vuelve a la letra original (Syne estrecha) con un brillo de neón suave y fijo detrás, sin parpadeo. Se deja de descargar Comfortaa.

## Logo más sobrio y letras completas · 25/12/2026
- Logo «TRASTEO» de la cabecera sin parpadeo de neón ni barrido: color fijo con un halo muy tenue detrás de las letras.
- `supabase/seed/letras_completas.sql`: letra completa con acordes para 49 de las 50 canciones libres (solo actualiza la letra; no borra nada).

## Estadísticas de uso para administradores · 25/12/2026
- Panel de administración › «Estadísticas»: visitas por día, lo más usado (afinador, juegos, Aprende, Banda, Seguir letra, Modo Bolo…) y canciones más abiertas, en 7, 30 o 90 días.
- Contadores anónimos por día, sin datos personales ni identificador del dispositivo (`supabase/migrations/20261225120000_estadisticas_uso.sql`, probada en un PostgreSQL local). Mención en el aviso legal.

## Botón «Volver» de los juegos en iPhone · 25/12/2026
- Héroe del Mástil, Eco rítmico y Dos manos dejan libre la zona de la barra de estado y la muesca (app instalada en iPhone): el botón «Volver» quedaba debajo y no se podía pulsar.

## Favoritas sin conexión · 25/12/2026
- Las canciones favoritas se guardan en el dispositivo (gratis para todos). Sin conexión, la lista muestra esas canciones con el aviso «Sin conexión: estás viendo tus favoritas guardadas en este dispositivo».
- La copia se actualiza sola al añadir o quitar favoritas; el service worker la conserva (`trasteo-songs`).

## Sonido al volver a la app en iPhone · 24/12/2026
- Si la app ha estado más de 8 segundos en segundo plano, el primer toque al volver crea un audio nuevo y lo desbloquea (en iPhone el audio podía decir que funcionaba sin sonar).
- Las muestras ya cargadas (guitarras, ukelele, percusión…) se reutilizan al instante con el audio nuevo, sin volver a descargarlas ni a prepararlas.

## Aviso de derechos al subir canción · 24/12/2026
- Bajo «Guardar canción»: «Al guardar confirmas que tienes derecho a publicar este contenido…», con enlace a las Condiciones de uso. En los 10 idiomas.

## Información legal y panel de administración · 24/12/2026
- Ajustes › «Información legal»: aviso legal, condiciones de uso y procedimiento de retirada de contenidos (borrador; faltan los datos del titular en `app/src/features/legal/legalInfo.ts`).
- Ajustes › «Panel de administración» (solo cuentas administradoras): denuncias pendientes (ocultar la canción o descartar), buscar canciones y ocultar o volver a mostrar cualquiera, con registro de cada acción.
- Base de datos: `supabase/migrations/20261224120000_admin_moderacion.sql` (tabla `app_admins`, funciones de servidor que comprueban el permiso, registro `moderation_log`). Probada en un PostgreSQL local; hay que ejecutarla en Supabase.
- `supabase/seed/canciones_libres.sql`: corregida la comparación de identificadores (algunas tablas guardan el id de canción como texto).

## Ritmos y arpegios en bucle · 24/12/2026
- «Escuchar» en Ritmos, en los arpegios del diccionario y en «Cómo tocarla» suena en bucle hasta pulsar «Parar», elegir otro ritmo o arpegio, o cerrar la ventana.
- En los arpegios, cada vuelta toma el acorde, la velocidad y el instrumento elegidos en ese momento.

## La Banda ya no mueve la letra · 24/12/2026
- Al tocar con la Banda la letra ya no se resalta ni baja sola; para eso está «Seguir letra».

## «Seguir letra» en el Modo Bolo · 24/12/2026
- Botón de «Seguir letra» en la barra del Modo Bolo, junto a «Sig.». El panel sigue abierto al pasar de canción durante el bolo.

## «Seguir letra» sin la Banda · 24/12/2026
- Nuevo botón «Seguir letra» en los controles de la canción: la letra avanza sola, acorde a acorde, resaltando la línea como con la Banda pero sin instrumentos.
- Tempo ajustable (se recuerda por canción), cambio de acorde cada compás o cada 2, cuenta de entrada 1-2-3-4 y clic de metrónomo opcional. Traducido a los 10 idiomas.

## Héroe del Mástil más compacto · 24/12/2026
- Los controles de arriba pasan de 6 filas a 4: marcador; estilo + «Patrón»; tónica, escala, tempo y Notas/Acordes; dificultad y cambio de acorde en desplegables, y Modo práctica / Tempo que sube solo como iconos.
- Se quita la tira de flechas verdes: todos los estilos muestran el patrón con la misma rejilla que Aprende › Ritmos, flotante y ocultable con «Patrón».

## Juegos a pantalla completa sin desplazarse · 24/12/2026
- Héroe del Mástil, Dos manos y Eco rítmico ocupan exactamente la ventana (también con las barras del navegador del móvil): la pista se encoge o crece y el botón «Empezar» queda siempre a la vista, sin desplazarse.

## Juegos sin la barra inferior · 24/12/2026
- Al abrir el Héroe del Mástil, Eco rítmico o Dos manos se oculta la barra de navegación de abajo; la pista ocupa ese espacio. Se sale con la flecha de arriba.

## Logo en Comfortaa · 24/12/2026
- La palabra «TRASTEO» del logo pasa a Comfortaa (redonda, sin estrechar). Colores y brillo, los de siempre; el resto de la app mantiene su letra.

## Icono del afinador · 23/12/2026
- El afinador usa el icono de onda de sonido (Phosphor «waveform») en la barra inferior, la cabecera y el menú. El Drone, el Bajo de la Banda y el diccionario siguen con la onda cuadrada.

## Iconos Phosphor · 23/12/2026
- Todos los iconos de la app pasan de Font Awesome a Phosphor (licencia MIT), con trazo fino. El marcado no cambia: `app/src/ui/styles/icons.css` dibuja cada clase `fa-*` con su icono Phosphor (generado por `tools/icons/fa_to_phosphor.py`).
- Favorito, «me gusta» y «no me gusta» activos se ven rellenos.
- Batería propia con el mismo estilo (Phosphor no tiene).
- La app ya no descarga Font Awesome desde cdnjs.

## Sin selección de texto en toda la app · 23/12/2026
- Como en una app nativa: no se selecciona texto ni sale el menú de copiar al mantener pulsado. Los campos donde se escribe siguen funcionando con normalidad.

## Héroe del Mástil: modo práctica, tempo que sube solo y puntos débiles · 23/12/2026
- Modo práctica: el juego se para en el primer golpe de cada acorde nuevo («Para seguir, toca: G») y sigue cuando lo tocas, sin fallos por tiempo.
- Tempo que sube solo: empieza 30 BPM por debajo y sube 5 BPM cada 4 compases sin fallos, hasta el tempo elegido.
- Al pausar, resumen con el acorde que más fallas y el cambio más difícil, y botón «Practicar este cambio» que abre Cambios en un minuto con esa pareja.

## Fuego de racha y juegos sin selección de texto · 23/12/2026
- Héroe del Mástil y Dos manos: llamas en la parte baja de la pista desde 10 aciertos seguidos, más altas a 20 y a 30, y aviso «🔥 ×10» en cada múltiplo de 10.
- En el Héroe del Mástil, Dos manos y Eco rítmico ya no se selecciona texto ni sale el menú de copiar al tocar o mantener pulsado.

## Héroe del Mástil: cambios de acorde a tu ritmo · 23/12/2026
- Nuevo selector «Cambio de acorde»: cada compás, cada 2 o cada 4 compases. Por defecto cada 2 en Fácil y Normal, y cada compás en Difícil y Maestro (como antes).
- Con cambios cada 2 o 4 compases, los palos flamencos (soleá, bulería, alegrías…) usan un acorde por tramo en vez de cambiar dentro del compás.
- La pista muestra líneas de compás y de tiempo con su número.
- Aviso «Siguiente: G» un compás antes de cada cambio de acorde.

## Héroe del Mástil: mejor detección de acordes · 23/12/2026
- El micrófono comprueba si lo que tocas se parece al acorde que tocaba en ese momento, en vez de adivinar entre todos los acordes de la partida. Acordes parecidos (C y Am, G y Em) solo compiten si los dos tocaban a la vez.
- Al fallar un acorde, avisa de lo que ha oído: «Has tocado Am · tocaba C».

## Micrófono igual de sensible que el afinador · 23/12/2026
- El Héroe del Mástil, el entrenador de cambios, las lecciones y el Compositor oyen la guitarra con el mismo volumen mínimo que el afinador. Antes pedían entre 1,6 y 2,4 veces más volumen.
- El Héroe del Mástil también reconoce rasgueos más suaves.

## Traducciones completas y fallos del informe de QA · 23/12/2026
- 330 textos que solo existían en inglés y español, traducidos al francés, alemán, italiano, portugués, japonés, coreano, chino y árabe (días restantes del reto semanal, afinador, looper, juegos, perfil, avisos…).
- Traducidos también: precios del PRO (con el formato de cada idioma), nombres de afinaciones y «La = 441 Hz», sensibilidad «Alta», leyenda del Héroe del Mástil, nombre del juego Dos manos, calentamiento de la rutina, compases flamencos, botón de desplazamiento automático, etiqueta «GRATIS» en italiano y título de la pestaña del navegador.
- Las canciones reconocen acordes compuestos como [Bmsus2], [Bm7b5], [C°] o [F#m7(b5)]; antes salían como texto entre corchetes.
- Cuando un acorde es más ancho que su trozo de palabra, el hueco se une con una raya fina para que la palabra se lea entera.
- Crear un setlist desde «Añadir a setlist» avisa y cierra la ventana, igual que al marcar uno existente.
- En el ordenador la app es algo más ancha en pantallas grandes y el buscador muestra el texto completo.

## Más traducciones · 23/12/2026

- Círculo de quintas: «Armadura», «Rel. Menor/Mayor» y los papeles de los acordes (Relativo, Segundo, Tercero, Sexto, Subdom., Domin.) traducidos a los 9 idiomas.
- «Me escucha» en Cambios, el ejemplo «@tu_usuario» del perfil, «Nivel N de 3» del oído, «Reiniciar marcador» y un paso del Camino.

## Ritmos traducidos del todo · 23/12/2026

- La etiqueta «mano» y el dedo de la animación, y el conteo «y» de la rejilla, ya se traducen (en inglés: hand, and).
- Traducidos 30 nombres de progresiones (p. ej. «Pop clásico» → Classic pop) y 15 nombres de variaciones a los 9 idiomas.

## Círculo de quintas dentro de su lección · 23/12/2026

- La lección «El círculo de quintas» incluye el círculo interactivo de Escalas y quintas: tocar una tonalidad la marca y suena, con su tónica, relativa, armadura y sus acordes (que también suenan).

## Teoría mucho más completa: 13 lecciones nuevas · 23/12/2026

- Teoría pasa de 13 a 26 lecciones: ritmo y compás, acordes de séptima, sus/add9/acordes con bajo, grados y transporte, leer tablaturas, tonalidades menores y relativas, círculo de quintas, cadencias, modos, escala de blues, notas guía, afinar de oído y armónicos, y dinámica y articulación.
- Cada una con mástil, botones para escuchar, pregunta y ejercicio con micrófono; la séptima se marca en morado en el mástil.
- Traducidas a los 10 idiomas. También se traducen «Lección N de M» y el aviso de racha diaria.

## Dos manos: aviso de cada golpe como en el Héroe del Mástil · 23/12/2026
- Al tocar, sobre el carril aparece un aro, chispas y PERFECTO, PRONTO o TARDE (con los milisegundos). Si se te pasa una nota sale FALLO y si golpeas sin nota, FUERA DE RITMO. En los 10 idiomas.

## Diccionario en el móvil: arreglado el contenido amontonado · 23/12/2026
- En el móvil, las dos partes del diccionario (acorde y sus formas; lista de acordes o arpegios) se encogían y se montaban unas encima de otras. Ahora van una debajo de otra con su altura completa y la ventana se desplaza entera. En el ordenador no cambia.

## Teoría: el sistema CAGED · 23/12/2026
- Lección nueva en Teoría, «El sistema CAGED: un acorde en todo el mástil»: las cinco formas (C, A, G, E y D), cómo se mueven con cejilla, cómo se encadenan, cómo encontrar cualquier acorde y cómo practicarlo. Con el mástil de Do mayor del traste 0 al 12, botones para oír las cinco formas, pregunta y ejercicio con micrófono, en los 10 idiomas.

## Las formas de un acorde suenan cada una con sus notas · 23/12/2026
- Diccionario: al tocar una forma (abierto, cejilla en el 3, cejilla en el 8…) y al pulsar «Golpe» o «Arpegio», suena esa forma. Antes sonaba siempre la primera.

## Ventanas más anchas en el ordenador · 23/12/2026
- Diccionario de acordes y arpegios: en el ordenador la ventana es más ancha y se divide en dos columnas, con el acorde y sus formas a la izquierda y la lista de acordes o de arpegios a la derecha, cada una con su propio desplazamiento. En el móvil toda la ventana se desplaza de una vez, en vez de dejar los arpegios encogidos abajo.
- Más anchas en el ordenador: Aprende, Compositor, Perfil, Peticiones, ¿Qué puedo tocar?, Crear canción y Ajustes. Las ventanas pequeñas (iniciar sesión, compartir, avisos) no cambian.

## Ritmos más humanos y 7 ritmos nuevos · 23/12/2026
- Toque humano en la guitarra de los ritmos (Ritmos, «Cómo tocarla» y el entrenamiento): cada golpe se mueve unos milisegundos y cambia un poco de fuerza, el 1 del compás pesa más y los contratiempos menos, y los golpes flojos hacia abajo no tocan la cuerda más grave. Siempre suena igual para el mismo ritmo.
- Ritmos nuevos: Fandango de Huelva, Tanguillos de Cádiz, Garrotín, Soleá por bulería, Son montuno (guajeo), Joropo y Rumba catalana (ventilador), con variaciones, progresiones y textos en los 10 idiomas.
- Variaciones nuevas para Abanico y Alzapúa, que no tenían.

## Controles compactos en el móvil y más traducciones · 23/12/2026
- Móvil: los controles de la canción fluyen juntos y con botones más bajos (4 filas en un iPhone en vez de 7). El escritorio no cambia.
- Traducidos a los 9 idiomas unos 170 textos que seguían en español: controles de la canción, Banda, «Cómo tocarla», arpegios, looper, juegos, setlists, clases, avisos y frases con números (meses en Trasteo, horas de uso…).

## Trasteo clásico retirado · 23/12/2026
- /Trasteo/clasica/ ya no publica la app clásica: redirige a Trasteo (v3) conservando sus parámetros, que la v3 entiende.
- La v3 ya no manda nada a la clásica: las pantallas que aún podían caer allí (salto, cuenta, ajustes, setlists y peticiones) se abren dentro de la v3.
- El código de la clásica sigue en index.html de la raíz del repositorio y en el historial de Git, por si hiciera falta recuperarlo.

## Enlaces especiales en Trasteo v3 · 23/12/2026
- Los enlaces de canciones y setlists compartidos (?trasteo_share=) se importan en la v3: si la canción ya está en el cancionero se usa esa; si no, se guarda en el dispositivo.
- ?cancion=<ruta> abre la canción en la v3.
- El enlace del correo para cambiar la contraseña abre una ventana para escribir la nueva (la clásica solo iniciaba la sesión).
- Las direcciones antiguas ?vista= (salto, ritmo-…, retos, camino-N, cuenta, ajustes, setlists, peticiones) abren su pantalla de la v3. Solo una ?vista= desconocida va todavía a la clásica.

## «Más opciones» de Ajustes en Trasteo v3 · 22/12/2026
- Ajustes ya no manda a la app clásica: instalar la app (en iPhone explica cómo añadirla a la pantalla de inicio), Trasteo PRO, copia de seguridad (exportar e importar, en el mismo formato que la clásica) y contacto.
- Ventana de Trasteo PRO con los planes mensual y anual, pago con Stripe por las mismas funciones del servidor (create-checkout y billing-portal) y «Gestionar o cancelar suscripción».
- La vuelta del pago (?pro=) y la app de Play Store se atienden en la v3. Los estilos PRO de la Banda, los setlists de grupo y crear clases abren la ventana PRO en vez de solo avisar.
- El enlace «Invítame a un café» de la clásica estaba oculto y sin dirección, así que no se ha trasladado.

## Clases en Trasteo v3 · 22/12/2026
- La pestaña «Clases» del perfil ya no abre la app clásica: crear clase (PRO) con código, unirse con el código del profesor (gratis para alumnos) y salir.
- Tareas: el profesor envía canciones (con tono), ritmos o estilos del Héroe del Mástil con indicaciones y fecha; ve cuántos alumnos las han hecho y el progreso de cada uno.
- «Practicar» abre la canción (con su tono) o el Héroe del Mástil con el ritmo, estilo, dificultad y BPM de la tarea. Las tareas de ritmo del antiguo Salto se practican en el Mástil.
- Mismas tablas, RPC y permisos de Supabase que la clásica.

## Setlists de grupo en Trasteo v3 · 22/12/2026
- Los setlists de grupo ya no abren la app clásica: «Compartir con mi grupo» (PRO) crea el código y lo copia; con «Unirme» entras con el código de tu grupo.
- Se pueden editar dentro de la v3 (orden, tono, añadir y quitar canciones) y los cambios llegan a todo el grupo al momento (Realtime) o en 15 s.
- Las canciones del grupo que no estén en tu cancionero se guardan en el dispositivo. Borrar un setlist de grupo te saca del grupo (con confirmación).
- Modo Bolo sincronizado: al pasar de canción se avisa al grupo; botón «Sigo al grupo / Por libre».
- Mismas tablas y permisos de Supabase que la clásica (shared_setlists, shared_setlist_members y join_shared_setlist).

## Rincón de composición en Trasteo v3 · 22/12/2026
- El compositor ya no abre la app clásica: letra y título, ambiente y tono, progresiones que encajan, la Banda para escucharlas, «Apunta lo que tocas» con el micrófono (con medidor de nivel) y «Pasarla a una canción».
- El borrador se sigue guardando solo en el dispositivo y es el mismo que el de la clásica.
- Textos traducidos a los 10 idiomas.

## Perfil y ranking en Trasteo v3 · 22/12/2026
- El perfil ya no abre la app clásica: datos, estadísticas, logros, progreso de 14 días, canciones aportadas con sus votos, editar instrumento/mano/Instagram y la tarjeta para historias.
- Ranking (puntos totales, reto de la semana, Héroe del Mástil y Salto Rítmico) dentro de la v3; tocar a alguien abre su perfil. Solo lee las mismas tablas públicas que la clásica.
- «Ver ranking» del reto semanal abre el ranking de la v3. La pestaña «Clases» sigue en la clásica.
- Textos traducidos a los 10 idiomas.

## [Metrónomo en la v3] · 22/12/2026
- El metrónomo de la canción pasa a la v3 (barra de controles de la canción y Banda de Escalas y Quintas): punto que late, BPM ±5, compás 4/4 ↔ 3/4 y «Tap» que ahora sí fija el tempo con tus toques (en la clásica solo mostraba un aviso). Recuerda el tempo y el compás. La Banda ya no lleva a Trasteo clásico para el metrónomo.

## [Dos manos y Eco rítmico: ritmos revisados y aspecto neón] · 22/12/2026
- Dos manos: los ritmos se reparten como con dos manos en un cajón: grave = golpes hacia abajo y de bajo; agudo = golpes (✕) y golpes hacia arriba. Si un ritmo solo tiene un tipo de golpe (sevillanas…), el grave marca los acentos y el agudo el resto. Los ritmos de semicorcheas se simplifican a corcheas en el carril agudo.
- Dos manos: el tempo de cada ritmo se pone al elegirlo y también al abrir el juego.
- Cajón con grave y agudo mucho más diferenciados (más cuerpo en el grave, más chasquido en el agudo).
- Dos manos y Eco rítmico con el aspecto del Héroe del Mástil: fichas neón con brillo, línea de golpe iluminada y pads con resplandor.

## [Dos manos con 5 instrumentos y Banda siempre abierta en Escalas] · 22/12/2026
- El juego vuelve a llamarse «Dos manos» (en los 10 idiomas).
- Dos manos: selector de instrumento con Batería, Cajón, Congas, Bongós y Trueno (potente), que sustituye al botón «Potente». Grabaciones CC0; la app recuerda la elección.
- Escalas y Quintas: la Banda está siempre abierta bajo el constructor en bucle.

## [Más técnicas de mano en Ritmos] · 22/12/2026
- Ritmos › Técnicas de mano: 6 técnicas nuevas con variaciones: Rasgueo de pulgar, Trémolo de índice, Rasgueo de tres (a-m-i), Apagado con la palma, Rasgueo con golpe y Alzapúa larga. Traducidas a los 10 idiomas.

## [«Cómo tocarla» con todos los acordes de la canción] · 22/12/2026
- El ritmo y el arpegio de «Cómo tocarla» recorren todos los acordes de la canción en el orden en que aparecen (antes, solo los 4 primeros distintos). Un acorde que se repite seguido suena un solo compás.
- Ritmos: las progresiones de más de 4 compases (como el blues de 12) se tocan enteras.

## [Ritmos de jazz y tipos de acorde visibles] · 22/12/2026
- Ritmos › Jazz y bossa: 6 ritmos nuevos con sus progresiones típicas y variaciones: Swing en negras (I-vi-ii-V, II-V-I, rhythm changes), Blues de jazz de 12 compases (en Fa, en Si bemol y menor), Vals de jazz, Jazz manouche (la pompe, con acordes de sexta), Balada de jazz (con novenas) y Samba jazz.
- Sonido de comping de jazz: acordes cortos en las cuerdas centrales, que se sueltan después de cada golpe (la bossa y la balada siguen dejando sonar los acordes).
- Diccionario: los tipos de acorde pasan a varias líneas para que se vean todos.
- Textos nuevos traducidos a los 10 idiomas.

## [Diccionario: todos los tipos de acorde] · 22/12/2026
- Diccionario de acordes: fila nueva de tipos (Mayores y menores, Mayores, Menores, 7, m7, maj7, 6, m6, 9, m9, maj9, add9, sus2, sus4, 7sus4, 11, 13, 5, dim, dim7, m7b5 y aug) con las 12 tónicas de cada uno, en guitarra, bajo, piano y ukelele. Por ejemplo, Am9.
- Guitarra · Bajo · Piano · Ukelele del diccionario en una sola fila.

## [Cabecera de escritorio: menú de juegos y Setlists visible] · 22/12/2026
- El botón de juegos de la cabecera (escritorio) abre un menú con todos los juegos: Héroe del Mástil, Eco rítmico, Dos dedos, Cambios en un minuto y Entrenador de oído (como en el móvil). Antes solo abría el Mástil.
- El buscador se encoge antes, para que «Todas · Recientes · Setlists» no se salgan de la pantalla en pantallas de 1024–1300 px.

## [Instrumento en «Cómo tocarla» y fila de instrumentos] · 22/12/2026
- «Cómo tocarla», dentro de la canción: desplegable de instrumento (Clásica, Acústica, Eléctrica, Ukelele), compartido con Ritmos y Arpegios. Con ukelele el arpegio se adapta a sus 4 cuerdas.
- Controles de la canción: Guitarra · Piano · Ukelele · Bajo siempre en una sola línea; si no cabe el grupo «Acordes / C D E / mano», baja a la línea siguiente.

## [Lecciones de Teoría en los 10 idiomas] · 22/12/2026
- Las 12 lecciones de Teoría (incluida la nueva de la cejilla con el dedo) traducidas al francés, alemán, italiano, portugués, japonés, coreano, chino y árabe. Antes salían en inglés.
- Cada idioma se descarga solo al abrir Teoría en ese idioma (unos 5 kB comprimidos).
- Aviso de racha diaria («🔥 Racha de N días · +N puntos») traducido.

## [Traducción completa a los 10 idiomas y lección de la cejilla] · 22/12/2026
- Interfaz de la v3 traducida al inglés, francés, alemán, italiano, portugués, japonés, coreano, chino y árabe: unos 1.000 textos más por idioma (ritmos, arpegios, Banda, juegos, retos, afinador, cuenta, avisos y errores).
- El traductor rellena nombres y números dentro de las frases (setlists, acordes, títulos, niveles) con una plantilla genérica.
- Textos que no pasaban por el traductor: variaciones de Ritmos, estilos de la Banda, arpegios del diccionario y «Tono».
- Teoría: lección nueva «La cejilla con el dedo: acordes con barra» (en español e inglés), con mástil, sonidos, pregunta y ejercicio con micrófono.
- Pendiente: las lecciones de Teoría siguen saliendo en inglés en los idiomas que no son español ni inglés.

## [Mi tono: aplicar con o sin cejilla] · 22/12/2026
- «El tono para tu voz»: al aplicar con cejilla los acordes no cambian (la cejilla sube el tono), y parecía que no hacía nada. Ahora hay dos botones: «Aplicar con cejilla» y «Aplicar sin cejilla» (acordes ya cambiados), con una explicación.
- La canción con cejilla muestra «Suena en X · Cejilla N (formas de Y)».

## [Afinador con historial] · 22/12/2026
- Afinador: nota grande con su octava, Hz a la izquierda y cents a la derecha.
- Nuevo gráfico de historial: la línea baja mostrando los cents de cada instante (zona verde ±5 ¢, el lado desafinado se tiñe con el color de acento). Sustituye a la aguja.
- Se mantienen la barra, el mensaje de estado, las cuerdas, las afinaciones y la referencia.

## [Juegos en una pantalla, ritmos en el Mástil y Jam] · 22/12/2026
- Héroe del Mástil, Eco rítmico y Dos dedos caben en la pantalla del móvil sin desplazarse (el área de juego se adapta al alto).
- Héroe del Mástil abierto desde Juegos ofrece los mismos ritmos que Aprende › Ritmos, por categorías, con sus acordes, tempo y patrón (igual que «Entrenar» desde Ritmos).
- Banda: «Improvisar» pasa a llamarse «Jam» y va en la primera fila; quitado «como en Ritmos».

## [Banda: guitarra eléctrica] · 22/12/2026
- Nuevo instrumento «Guitarra eléctrica» en la Banda (Gretsch limpia grabada, CC0), con su volumen. En rock suena saturada en los acordes de quinta.
- Rock, funk y blues la llevan encendida de serie en lugar de la acústica.

## [Arpegios: deslizador de velocidad] · 22/12/2026
- Arpegios: la velocidad se ajusta con el mismo deslizador que Ritmos (de ×0,4 a ×2; tocar el valor vuelve a ×1). Si está sonando, se reinicia con la nueva velocidad.

## [Cortes reales en funk y reggae] · 22/12/2026
- La guitarra obligaba a cada nota a sonar al menos 1,5 s, así que los golpes cortos del skank y del funk seguían sonando largos. Ahora esas notas se apagan en seco al acabar (staccato), como cuando la mano izquierda para las cuerdas.

## [Reggae más real] · 22/12/2026
- Reggae, one drop, doble skank, ska y rocksteady: el skank es un golpe muy corto en las 3 cuerdas agudas, cortado en seco (antes era un rasgueo abierto que se quedaba sonando).
- Percusión de la demostración: el reggae ya no marca el 1; golpe de aro en el 3 («one drop»). El ska lleva caja en el 2 y el 4.
- Reggae, variación «Doble»: tres golpes arriba seguidos (imposibles de tocar) pasan a arriba-abajo-arriba.

## [Funk más real] · 22/12/2026
- Ritmos de funk: golpes cortos y secos sobre las 4 cuerdas agudas (antes barrían las 6 cuerdas y sonaban 0,8 s, y se pisaban en las semicorcheas).
- El ✕ del funk suena como cuerdas apagadas por la mano izquierda («chick»), en vez de un golpe de percusión.

## [Mezclar variaciones] · 22/12/2026
- Ritmos: botón «Mezclar» junto a las variaciones; suenan todas, una por compás, y la rejilla y el botón muestran la que está sonando.
- Banda: opción «Mezclar» en «Rasgueo»; cada compás la guitarra toca la siguiente variación del ritmo.

## [Instrumento: desplegable y una sola clásica] · 22/12/2026
- Ritmos y Arpegios: el instrumento se elige en un desplegable (Clásica, Acústica, Eléctrica, Ukelele).
- Quitada la antigua «Clásica» (nailon sin más); la «Española» pasa a llamarse «Clásica». Quien tenía la antigua elegida pasa a la nueva.

## [Volumen por instrumento y audio al volver a la app] · 22/12/2026
- Banda: «Volumen de cada instrumento» con un deslizador por instrumento encendido (0–150 %), también mientras suena; se recuerda.
- Audio: al volver a Trasteo desde otra app (iPhone) el sonido se reanuda en el primer toque; si el sistema no lo deja, se crea un audio nuevo. Antes se quedaba mudo porque el estado «interrupted» no se reanudaba.

## [Banda con los rasgueos de Ritmos] · 22/12/2026
- La guitarra de cada estilo de la Banda toca el patrón de su ritmo de Aprende › Ritmos (rumba, pop/universal, rock, balada, reggae, funk, shuffle, bossa, country, cumbia, vals y soul), con sus acentos.
- Nueva fila «Rasgueo» para elegir la variación, igual que en Ritmos (p. ej. rumba «Con abanico» o «Con rasgueo»).
- Quitado «Velocidad» de la Banda: se controla con el tempo (BPM).

## [Ritmos: pop primero y velocidad continua] · 22/12/2026
- «Pop, rock y balada» es el estilo por defecto y el primero del desplegable.
- La velocidad se ajusta con un deslizador de muy lento (×0,4) a muy rápido (×2, antes el máximo era ×1,45); tocar el valor vuelve a ×1. Si está sonando, se reinicia con la nueva velocidad.

## [Entrenar ritmo en Héroe del Mástil] · 22/12/2026
- El juego recibe los mismos acordes que suenan en Ritmos (sin progresión elegida, Do como en «Escuchar»; antes ponía La menor).
- Patrón del ritmo dibujado igual que en Ritmos, en un panel flotante sobre la pista que se oculta con «Ocultar patrón» o la ✕ (se recuerda).

## [Juegos de ritmo en retos y Camino; sin Salto; sesión] · 22/12/2026
- Eco rítmico: siempre es el reto del día (sin casilla) y entre «Escucha» y «Tu turno» hay una cuenta atrás visible de 3 s, con cuenta de entrada.
- «Dos manos» pasa a llamarse «Dos dedos».
- Salto quitado de la app: fuera del menú de Juegos y de Héroe del Mástil. Sus pasos del Camino, el calentamiento y las pruebas del reto se practican en Héroe del Mástil con el mismo ritmo y cuentan igual.
- Reto semanal: la tarea de ritmo de cada semana es de Eco rítmico o de Dos dedos.
- Rutina de hoy: el calentamiento rota entre Héroe del Mástil, el reto del día de Eco rítmico y el ritmo del día en Dos dedos.
- Camino: 7 pasos nuevos de Eco rítmico y Dos dedos (meta: 70 % de precisión).
- Sesión: al abrir la app con mala conexión ya no aparece la pantalla de iniciar sesión; se usa la sesión guardada mientras Supabase la confirma.

## [Dos manos: todos los ritmos de Aprende] · 22/12/2026
- El selector de patrones incluye los 50 ritmos de Aprende › Ritmos, agrupados por estilo, con su tempo. Carril grave = acentos del ritmo; carril agudo = el resto del rasgueo.

## [Dos manos: sonido potente] · 22/12/2026
- Botón «Sonido potente» (activo por defecto): bombo de concierto fortísimo + bombo, y caja a tope + látigo, grabados (VCSL, CC0), con compresor.
- Arreglo: los juegos de percusión no descodificaban los sonidos grabados y sonaba la síntesis; ahora usan las grabaciones.

## [Arreglo: Banda de Escalas y Quintas] · 21/12/2026
- «Tocar» usaba los acordes de la letra de una canción y avisaba «Esta canción no tiene acordes»; ahora toca los acordes del bucle (o I–V–vi–IV de la tonalidad).

## [Juegos de percusión: Eco rítmico y Dos manos] · 21/12/2026
- Juegos › «Eco rítmico»: cuenta 1-2-3-4, la app toca un patrón de 1 o 2 compases y lo repites. Tres niveles (negras, corcheas, síncopas, tresillos, clave), reto del día con semilla y comparativa de golpes a tiempo, adelantados, atrasados y fallados.
- Juegos › «Dos manos»: carril grave (izquierda) y agudo (derecha) sobre el mismo pulso, en modo guiado o fantasma. 6 patrones: pulso + contratiempo, bombo y caja, célula ternaria, clave 3-2, tresillo y polirritmo 3:2.
- Motor común (features/games/percussion.ts): reloj de audio con lookahead, bombo/caja/clic grabados, evaluación por ms (perfecto ±45, bien ±110, fallo >180), racha, desviación media, latencia calibrable, teclado (F/A/Espacio y J/L) y récords en los puntos de juego.

## [Escalas y Quintas: instrumento, Banda y looper] · 21/12/2026
- Las notas y la escala suenan con el instrumento elegido (guitarra, piano, ukelele o bajo grabados), igual que los acordes.
- «Banda» abre la misma banda de las canciones con los acordes del bucle; si está vacío, toca I–V–vi–IV de la tonalidad del círculo. La casilla que suena se ilumina.
- Looper en la v3: duración libre o de 1–8 compases con BPM, clic y cuenta atrás, capas encima (overdub), quitar capa, borrar y descargar en WAV.

## [Entrenar ritmos en Héroe del Mástil] · 21/12/2026 · Ritmos y juego
- «Destreza en el Mástil» pasa a llamarse **Héroe del Mástil** (en inglés y demás idiomas, **Fret Hero**), también en Trasteo clásico.
- En Ritmos, «Entrenar en Héroe del Mástil» abre el juego con ese mismo ritmo: su rasgueo (con la variación elegida), sus acordes (o la progresión elegida) y su velocidad. Funciona en todos los ritmos.
- Se quitan de Ritmos los botones del Salto.
- Nueva velocidad «Súper» (×1,45) en Ritmos y en los arpegios, junto a Lento, Normal y Rápido.

## [Variaciones de ritmos] · 21/12/2026 · Ritmos
- Cada ritmo tiene variaciones (más de 80 en total): abanicos (⟲) y rasgueos en rumba, tangos, sevillanas y palos de 12, versiones con golpe, arpegiadas, apagadas o más movidas en el resto. Se eligen en la tarjeta y cambian la rejilla y el sonido.

## [Arpegios: Rápido e instrumentos] · 21/12/2026 · Diccionario › Arpegios
- Velocidad Lento / Normal / Rápido en los arpegios y selector de instrumento (Clásica, Española, Acústica, Eléctrica, Ukelele), compartido con Ritmos.
- Ukelele: el arpegio se adapta a sus 4 cuerdas y a su digitación (pulgar entre Do y Sol, dedos en Mi y La).

## [Arreglo: botón Rápido visible] · 21/12/2026 · Ritmos
- En el móvil el botón «Rápido» quedaba cortado fuera de la tarjeta; la columna de «Escuchar» es más ancha y caben Lento, Normal y Rápido.

## [Lección de técnicas de punteo] · 21/12/2026 · Aprende › Teoría
- Nueva lección «Técnicas de punteo»: hammer-on, pull-off, slide, bending y vibrato, con su notación en tablatura y mástil. Cada técnica se puede escuchar: suena con la guitarra grabada y una sola púa, cambiando la afinación de la nota como lo hace el dedo.

## [Lección de cifrado americano] · 21/12/2026 · Aprende › Teoría
- Nueva lección «El cifrado americano: C, Am, G7…» (segunda de Teoría): letra de cada nota, mayor/menor, sostenidos y bemoles, séptimas y otros añadidos, acordes con barra; con acordes para escuchar, pregunta y ejercicio con micrófono. También en inglés.

## [Rasgueado flamenco y tempo rápido] · 21/12/2026 · Ritmos
- Ritmos: velocidad «Lento / Normal / Rápido» (×0,7 / ×1 / ×1,2) y BPM real en cada tarjeta.
- Rasgueado flamenco real en los palos y técnicas flamencas: abanico en tresillo (dedos ↓, pulgar ↓, pulgar ↑) en los acentos de los palos de 12 tiempos (bulería, soleá, alegrías…), rasgueo continuo e-a-m-i en crescendo, barridos de índice y de pulgar.
- Guitarra «Española» (antes «Flamenca») más brillante y seca: paso alto, más presencia y aire, notas cortas. La guitarra de nailon pasa a llamarse «Clásica».

## [Ritmos: guitarra «Flamenca» aproximada] · 21/12/2026 · Ritmos

- Nueva opción «Flamenca» en el selector de instrumento de Ritmos. No existe guitarra flamenca grabada con licencia CC0, así que es una aproximación sobre la guitarra española grabada (Meta Nylon Guitar): más agudos y presencia, menos graves, menos sustain y un golpe en la tapa grabado (FreePats, CC0) en cada ✕.
- Prueba básica en navegador (escritorio e iPhone 13): suena con la guitarra grabada y los golpes; sin errores.

## [Ritmos con guitarra española, acústica, eléctrica o ukelele, y corte más realista] · 21/12/2026 · Ritmos

- Ritmos: nuevo selector «Instrumento» (Española, Acústica, Eléctrica, Ukelele); se recuerda en el dispositivo y también lo usa «Cómo tocarla» en la canción. Eléctrica: Gretsch limpia de Karoryfer «Black And Green Guitars» (CC0). Ukelele: FreePats (CC0), solo sus 4 cuerdas. Española: Meta Nylon Guitar (CC0).
- Corte del acorde más realista: al cambiar de acorde la mano suelta el anterior justo antes del rasgueo (las cuerdas que no se vuelven a tocar se apagan); en el ✕ la palma apaga en seco y la púa raspa las cuerdas muertas; una cuerda repetida se corta más rápido.
- Prueba básica en navegador (escritorio e iPhone 13): las cuatro opciones suenan con sus grabaciones; sin errores. Pruebas unitarias actualizadas.

## [Piano, ukelele y bajo reales en el diccionario] · 21/12/2026 · Diccionario y Banda

- El diccionario de acordes y la ventana de acorde suenan con el instrumento del diagrama: piano grabado (Meta Piano), ukelele tenor (FreePats) y bajo eléctrico (Karoryfer «Black and Blue Basses»), todos CC0 1.0. Las notas son las mismas que dibuja cada diagrama. Antes sonaba siempre la guitarra o la síntesis.
- La Banda usa ese bajo eléctrico real en lugar de la guitarra española grave.
- Prueba básica en navegador (escritorio e iPhone 13): suenan los tres instrumentos y la Banda; sin errores.

## [Banda en la v3 con 12 instrumentos reales] · 21/12/2026 · Banda

- La Banda de la canción ya funciona dentro de la v3 (antes abría Trasteo clásico), con los 12 estilos, estrofa/estribillo, redobles, velocidad, tempo, «Improvisar» y el acorde resaltado en la letra.
- 12 instrumentos con grabaciones reales CC0: batería, cajón, congas y bongós, percusión (pandereta, shaker, güiro, claves, cencerro, palmas), bajo (guitarra española grabada una octava más grave: no existe bajo eléctrico CC0), guitarra acústica, guitarra española, piano, piano eléctrico, vibráfono, armónica y saxo tenor. Cada estilo enciende los suyos y se pueden encender o apagar todos.
- Fuentes: Meta Open Sound (piano, guitarras) y Versilian Community Sample Library (VCSL), CC0 1.0. Ver `app/public/audio/LICENSE-band.txt` y `tools/audio/build-*-sprite(s).mjs`. Se descargan solo al abrir la Banda (≈ 2 MB en total).
- El metrónomo sigue en Trasteo clásico (enlace en el panel).
- Prueba básica en navegador (escritorio e iPhone 13): suena, se descargan los instrumentos, se resalta el acorde, estilo PRO bloqueado sin PRO, Parar; sin errores.

## [Ritmos más completos y sonido único] · 21/12/2026 · Ritmos, diccionario y medidor del micrófono
- Pedido por el usuario: estilos de Ritmos en un desplegable; un ritmo o arpegio nuevo para el anterior («ahora se solapan»); «Normal / Lento» debajo de «Escuchar»; más ritmos de funk y reggae con progresiones que suenen a ellos; el diccionario «sigue sonando a robot»; medidor del nivel del micrófono en todas las pantallas que lo usan.
- Ritmos (`RhythmsTab.tsx`): desplegable de estilos (con el número de ritmos), «Normal / Lento» (70 % del tempo) bajo cada «Escuchar», que pasa a «Parar» mientras suena; progresiones recomendadas en cada ritmo (`progs` en `rhythmData.ts`, 45 ritmos): al pulsar una, el ritmo suena con esos acordes (`rhythmDemo(..., { bars, tempo })`).
- 8 ritmos nuevos solo de la v3 en «Funk, reggae y groove»: funk scratch, disco funk, funk menor, funk de un acorde, one drop, double skank, rocksteady y soul (con «Tocar (Mástil)»; sin Salto, que sigue en la clásica).
- Corte del sonido anterior (`guitar.ts`): además del fundido, cada nota y golpe recibe `stop()` y una petición que esperaba las muestras se descarta si llega otra. Notas simultáneas que caían en la misma cuerda ya no se cortan entre sí.
- Diccionario, ventana de acorde, entrenador de la canción, escalas, lecciones y «Cambios» suenan con la guitarra acústica (nuevo `chordSound.ts`, mismas notas y tiempos que antes). El afinador (tono de referencia) y el Mástil mantienen su sonido.
- Diccionario › Arpegios: «Normal / Lento» debajo de cada «Escuchar» (si el arpegio está sonando, vuelve a empezar a esa velocidad).
- Medidor del micrófono (`MicLevelMeter.tsx`, analizador propio en `micSource`): afinador, «Oír acorde», lecciones, «Cambios en un minuto» y «Mi tono». Avisa si llega muy poco sonido o si satura.
- Pruebas (reducidas a lo básico a petición del usuario): unitarias 298/298 (nuevo `tests/rhythm-extras.test.ts`); navegador nuevo `tools/qa/v3-rhythms-extra.js` 39/39 (detecta los fallos al quitar el `stop()` o las progresiones); v3-rhythms 44/44 y v3-scales 26/26 adaptadas. Sin regresión completa: `v3-dictionary.js` aún compara la fila de categorías de arpegios con la clásica y falla por el «Lento» movido (pendiente de adaptar).

## [Bloque 9 · Mástil en la v3] · 21/12/2026 · «Destreza en el Mástil» nativo en la v3
- Pedido por el usuario («Continúa» tras «el guitar hero cuándo lo integrarás»). El juego ya no se abre en la clásica: está en la v3, con el mismo aspecto, los mismos 23 estilos, 4 dificultades, notas o acordes, tónica, escala, «Canción», BPM, teclado (1-5, A S D F G y espacio) y micrófono con el detector de acordes.
- Lógica: `app/src/features/games/mastil.ts` (traslado fiel de la clásica: carriles, notas por paso, ventanas de acierto, acompañamiento de batería y bajo, rasgueo, puntuación y fallos); micrófono `mastilMic.ts` (misma regla de ataque y la decisión del detector); récords `scores.ts` (mismas claves que la clásica y subida de la fila propia a `user_scores` si hay sesión); `songContext.ts` (la canción abierta).
- Pantalla `app/src/ui/games/MastilView.tsx`, con los mismos `id` que la clásica y sus textos traducidos con las mismas claves. Sin el anuncio simulado (sigue pendiente la decisión sobre publicidad).
- Al terminar guarda el récord (`trasteo_scores_v1`), la práctica del día, el Camino y el reto semanal, como la clásica. Desde una canción abierta se abre en «Canción» con sus acordes y su tono.
- Entradas nativas: cabecera, Juegos › Mástil, `?vista=mastil`, retos `reto-mastil-*`, Ritmos «Tocar (Mástil)» y los pasos del Camino que son Mástil. «Salto» y el ranking siguen en la clásica.
- `synth.ts`: bombo y bajo del acompañamiento (copia de los de la clásica).
- Pruebas: unitarias `tests/mastil.test.ts` (9: comparan con el código de la clásica 920 combinaciones de estilo, tónica, dificultad y modo, el acompañamiento de todos los estilos, el rasgueo, la puntuación y los fallos; una mutación hace fallar 3). Navegador `tools/qa/v3-mastil.js` 55/55 en escritorio e iPhone 13: pantalla igual que la clásica en 9 pasos, ajustes guardados iguales, partida con teclado, pausa, récord que la clásica lee, reinicio, entradas y vuelta; con micrófono simulado (guitarra real CC0) los 10 rasgueos de acordes del juego marcan su carril y los 4 de fuera nunca otro carril. Quitando los acordes rivales del detector fallan 4.
- Regresión: unitarias 292/292 (3 omitidas, como antes); navegador v3-nav 31/31, v3-learn 37/37, v3-rhythms 44/44, v3-panels 106/106, v3-songs (56 estados iguales), v3-setlists 28/28, Ajustes idénticos en claro, v3-tuner 43/43, v3-scales 26/26, v3-dictionary 25/25, v3-playable 112/112, v3-auth 46/46, v3-contrib 54/54, v3-requests 34/34, v3-pro-test 32/32, v3-feedback 39/39, v3-guitar-audio 39/39, legacy-mic 13/13, legacy-mastil-mic 9/9, smoke-v2 sin errores y site-switch 36/36. Se actualizaron site-switch, v3-panels y v3-rhythms, que esperaban el Mástil en la clásica.
- Un `?vista=reto-mastil-…`, `ritmo-mastil-…` o `camino-…` escrito en la dirección sigue abriéndose en la clásica (dentro de la v3 ya se abren en ella).
- Encontrado: un acorde que sigue sonando puede «latir» y volver a dispararse una vez (1 de 14 rasgueos en la prueba). La clásica usa la misma regla de ataque; no se cambia sin probarlo con una guitarra real.

## [Fase 3 · Mástil con el detector] · 21/12/2026 · «Destreza en el Mástil» reconoce los acordes con el detector nuevo
- Pedido por el usuario: «Usa esta funcionalidad que has desarrollado para que el juego interprete bien los acordes». El Mástil (el juego tipo Guitar Hero, aún en la app clásica) usa en modo acordes el mismo detector que la v3.
- `chord-detector.js` (raíz) se **genera** desde `app/src/audio/ChordDetector.ts` con `node tools/legacy/build-chord-detector.mjs` (sucrase, ya instalado con Tailwind) y expone `window.TrasteoChord`. `tests/legacyChordDetector.test.ts` falla si no está al día. `build-site.mjs` lo copia a `clasica/`.
- Tras cada rasgueo se analizan los fotogramas siguientes (sin los primeros 50 ms) y se decide cuando el mismo acorde gana 3 fotogramas seguidos (≥ 60 ms), con umbral 0,72 y ventaja sobre el acorde rival (los 24 mayores y menores, además de los del juego). Un acorde que no está en el juego cuenta como fallo; si en 400 ms no hay un acorde claro, el rasgueo no cuenta.
- Ya no se favorece al acorde esperado: antes, tocar La con Lam en el juego daba Lam por bueno.
- Corregido: con el micrófono, una nota se daba por fallada antes de que llegara la decisión del micrófono (130 ms), y un rasgueo a tiempo podía contar como fallo. Ahora el fallo espera a la decisión (`ghMicGrace`).
- El modo notas, los golpes apagados y el resto de funciones con micrófono no cambian. Sin `chord-detector.js` se usa el método anterior.
- Pruebas: `tools/qa/legacy-mastil-mic.js` 9/9 con guitarra real CC0 por micrófono simulado. 14 rasgueos: los 10 del juego, en su carril; los 4 de fuera, fallo; 0 carriles equivocados. El método anterior, sobre el mismo audio: 5 carriles equivocados (La→Lam, Mi→Mim, Rem→Re) y un rasgueo contado dos veces. Quitando la comparación con el rival, la prueba falla. Regresión: smoke-v2 sin errores, legacy-mic 13/13, site-switch 36/36, 283 unitarias.

## [Fase 3 · detector de acordes] · 21/12/2026 · Detección de acordes por micrófono para el juego tipo Guitar Hero
- Pedido por el usuario. Módulo `app/src/audio/ChordDetector.ts`, sin dependencias, por verificación de hipótesis: el juego dice qué acorde espera y el detector devuelve `{ chord, score, isHit, justHit, quality, rms, rmsDb, chroma, timestamp, rivalChord, rivalScore, state }`.
- Micrófono sin cancelación de eco, supresión de ruido ni ganancia automática; reloj único `AudioContext.currentTime`; desbloqueo de iOS (resume + buffer mudo en el gesto, reanudación al tocar si se suspende).
- Puerta RMS calibrada (`calibrateNoiseFloor`: mediana del ruido + 10 dB); ataques con un RMS de 21 ms y enmascarado de 50 ms; FFT 4096, 75-1300 Hz, picos con interpolación parabólica, afinación global compensada, amplitud comprimida (raíz) y bajos ×2 hasta 330 Hz; cromagrama L2; similitud de coseno con plantillas (tónica > tercera > quinta, resto −0,08).
- Decisión: umbrales 0,72 / 0,84, 3 frames y ≥ 60 ms, un solo acierto por rasgueo, rasgueo reciente obligatorio (700 ms) y **superar al acorde rival** (mayores y menores): sin esto, D frente a Dm o A frente a Am llegan a 0,87 y darían falsos aciertos. `timestamp` es el momento del rasgueo corregido con `latencyOffsetMs`; `judge()` da great (±120 ms) / good (±220 ms) / miss.
- Buffers reutilizados en cada frame. Ejemplo de bucle de juego con `requestAnimationFrame`: `app/src/audio/ChordDetector.example.ts`. Aún no está conectado a ninguna pantalla.
- Pruebas: unitarias `tests/chordDetector.test.ts` (27: DSP, decisión por frames, cuerdas sintetizadas y guitarra real CC0 a 3 intensidades, afinada, +20 y −30 cents: 16/16 rasgueos, ±40 ms, 0 falsos positivos; ruido y palmas: 0). Rompiendo la interpolación fallan 8; quitando la comparación con el rival, 10. Navegador `tools/qa/chord-detector.js` 64/64 con el AnalyserNode real de Chromium y micrófono simulado.

## [Cambio de app · v3 en la raíz] · 21/12/2026 · Trasteo v3 sustituye a la app actual en /Trasteo/
- Pedido por el usuario: «Sustituyamos la app trasteo con la v3 con el nuevo código».
- `https://kgonzalez0092.github.io/Trasteo/` es ahora la v3. La app anterior sigue completa en `/Trasteo/clasica/` («Trasteo clásico»), con una pastilla «Volver a Trasteo». `/Trasteo/v3/` redirige a la raíz. `index1.html` sigue publicado.
- Nada se pierde: lo que aún no está en la v3 (Salto, Mástil y demás juegos, perfil y ranking, compositor, Banda y metrónomo, looper, grupos y clases, compra del PRO, copia de seguridad, instalar, contacto, enlaces de recuperación de contraseña) se abre en la clásica. Botones nuevos en la v3: «Banda» en la canción, «Setlists de grupo», «Más opciones» en Ajustes y búsqueda por voz en la lista.
- Las dos apps comparten los datos del dispositivo (favoritas, setlists, ajustes, puntos) y la sesión.
- Enlaces antiguos: `?vista=` de algo que aún no es de la v3, `?cancion=`, `trasteo_share`, `?pro=` (vuelta de Stripe) y la recuperación de contraseña se reenvían a la clásica (`classicForwardUrl`).
- Sin conexión: la v3 tiene su propio `sw.js` (red primero, copia si no hay red), que cubre también la clásica y borra la copia vieja `trasteo-shell-v1`. Mantiene el recordatorio diario.
- Publicación: `tools/deploy/build-site.mjs` monta la web (v3 en la raíz, clásica en `clasica/` con el manifiesto, los iconos y el `sw.js` de la raíz).
- `/Trasteo/v3/` lleva también el manifiesto y las etiquetas de app web, para que instalarla desde esa dirección en iPhone abra a pantalla completa (la vista previa antigua no las tenía).
- Pruebas: `tools/qa/site-switch.js` 36/36 en un servidor real con la web montada (rompiendo el reenvío: 24/36); unitarias `tests/classic.test.ts`.

## [Fase 1 · sonido de guitarra] · 21/12/2026 · Rasgueos y arpegios con guitarra real (muestras CC0) y guitarra sintetizada mejorada
- Pedido por el usuario («A y B»: mejorar el sonido generado y usar grabaciones de guitarra real con licencia libre).
- B · Muestras reales: «Meta Steel Guitar» de Meta Open Sound, licencia **CC0 1.0** comprobada en el propio repositorio (`LICENSE`, dominio público, uso comercial sin atribución). Se usan 60 de sus 375 notas (trastes 0, 3, 6, 9 y 12 de cada cuerda, capas media y fuerte), recortadas y unidas en `app/public/audio/guitar-steel.mp3` (≈ 770 KB) + `guitar-steel.json`; aviso en `app/public/audio/LICENSE-guitar-steel.txt`; se regeneran con `tools/audio/build-guitar-sprite.mjs`. Se descargan una vez, la primera vez que se escucha algo.
- A · Motor nuevo `app/src/audio/guitar.ts`: cada nota suena en su cuerda real (el ritmo indica la cuerda del acorde; los arpegios también), sigue sonando hasta que esa cuerda se vuelve a tocar, el ✕ apaga las cuerdas, ligera humanización (±2 ms, ±8 %), capa fuerte en los acentos, sala pequeña. Sin muestras (sin conexión o si fallan) suena la cuerda sintetizada con caja de resonancia, ruido de púa y sala.
- Lo usan Aprende › Ritmos, «Cómo tocarla» (ritmo y arpegio) y «Escuchar» de los arpegios del diccionario. «Parar» o cambiar de pestaña cortan ahora también el sonido ya programado (antes seguía sonando hasta el final).
- Las notas y los tiempos siguen siendo los de la app actual: `rhythmStrumAt`/`rhythmDemo` y `arpeggioSchedule` dan lo mismo; la cuerda va en un campo aparte (`withStrings`, `arpeggioScheduleStrings`).
- Pruebas: unitarias `tests/guitar.test.ts` (cuerda de cada nota en todos los acordes, cobertura de las muestras ≤ 1,5 semitonos, reparto, tono y pico de las 60 muestras decodificando el MP3, volumen y saturación en los 41 ritmos); navegador `tools/qa/v3-guitar-audio.js` 39/39 (graba la salida real: en cada tramo de acorde se oyen sus notas, sin saturar, con y sin muestras; rompiendo el desplazamiento de las muestras fallan 6); `v3-rhythms.js` 44/44, `v3-dictionary.js` 25/25 y `v3-feedback.js` 39/39 adaptadas para leer las notas de la guitarra.

## [App actual · micrófono] · 21/12/2026 · Sensibilidad del micrófono en toda la app actual y Salto con guitarra
- Pedido por el usuario: con «Máxima» el Mástil seguía oyendo muy bajo (nivel ~10 %), porque la sensibilidad solo existía en la v3. Ahora todas las funciones con micrófono de la app actual (afinador, Mástil, Salto, lecciones, Cambios, «Oír acorde», looper, Mi tono) pasan por `micIn()`: micrófono → ganancia → análisis, con la misma clave que la v3 (`trasteo_v3_mic_gain`, ×3 por defecto). La grabación del looper no se amplifica.
- Ajustes de la app actual: «Sensibilidad del micrófono» (Normal, Alta, Muy alta, Máxima), compartida con la v3.
- Salto: el modo «Palmas» pasa a «Palmas o guitarra». Además de la palmada (pico brusco), detecta el rasgueo: la energía se duplica sobre lo que aún suena del acorde anterior. Con un micrófono simulado: rasgueo fuerte 4/16 → 16/16, flojo 2/16 → 16/16, palmas 16/16 sin cambios, silencio 0.
- Pruebas: `tools/qa/legacy-mic.js` 13/13.

## [Fase 1 · bloque 9, primera parte completa] · 21/12/2026 · «Tu rutina de hoy» y «Reto semanal» en la lista de la v3
- «Tu rutina de hoy · 10 min» (`app/src/ui/list/DailyPanels.tsx`): calentamiento con el ritmo del día (abre el Salto en la app actual), paso del camino (abre Aprende › Camino de la v3) y «Toca una de tus canciones» (una favorita al azar). Plegable; al completar las tres, el día cuenta para el reto.
- «Reto semanal»: el reto de la semana con sus tres pruebas, participantes (lectura de `weekly_challenge_ranking`), días que quedan, puntos y «Ranking de la semana». Salto y Mástil del reto y el ranking se abren en la app actual (`?vista=reto-salto-…`, `reto-mastil-…`, `ranking-semana`, enlaces nuevos en `index.html`); «Oído» abre Aprende de la v3; «Sube una canción» abre el editor; «Completa la rutina 3 días» despliega la rutina.
- Como en la app actual, al buscar, con «Solo favoritas» o en otra pestaña se ocultan los paneles y los accesos «¿Qué puedo tocar?» / «Peticiones» (antes los accesos no se ocultaban en la v3).
- Mismo estado guardado que la app actual (`routine`, `routineCollapsed`, `weekly`, `weeklyCollapsed`); `LocalStore.writeScores` avisa a los paneles cuando otra pantalla lo cambia.
- Pruebas: `tools/qa/v3-panels.js` 106/106 (rompiendo dos cosas a propósito: 64/106); unitarias `tests/weeklyPanels.test.ts`.

## [Fase 1 · bloque 9, primera entrega] · 21/12/2026 · «¿Qué puedo tocar?», «Mi tono», sensibilidad del micrófono y PRO de pruebas sin enlace
- «¿Qué puedo tocar?» ya es de la v3 (antes abría la app actual): grupos de acordes con «Los sé todos», «Simplificar», «Tu siguiente acorde» con «Ya lo sé», canciones que puedes tocar (con cejilla) y las que te falta un acorde. Comparte los acordes con la app actual.
- «Mi tono» en la canción (faltaba en la v3): mide tu tesitura cantando 8 s y recomienda tono y cejilla; «Aplicar a la canción».
- Micrófono (pedido por el usuario: «no me detecta bien, muy bajito»): toda la entrada de micrófono de la v3 pasa por una ganancia ajustable (`app/src/audio/micInput.ts`), ×3 por defecto. Ajustes › «Sensibilidad del micrófono»: Normal (×1, como antes), Alta, Muy alta, Máxima. Afecta al afinador, lecciones, Cambios, «Oír acorde» y «Mi tono». La app actual no cambia.
- PRO de pruebas sin enlace (pedido por el usuario: le salía la ventana de pago): cinco toques seguidos en «Plan Trasteo» (app actual) o en el título «Ajustes» (v3) marcan el dispositivo como de pruebas. Sirve en la app instalada, donde no se puede abrir la dirección con `?modo-pruebas=1`.
- Pruebas: `tools/qa/v3-playable.js` 112/112; `tools/qa/v3-pro-test.js` 32/32; unitarias nuevas `tests/micInput.test.ts`.

## [Fase 1 · PRO de pruebas] · 21/12/2026 · Activar el PRO desde Ajustes sin pagar, solo en dispositivos de pruebas
- Pedido por el usuario: poder activar el PRO desde Ajustes mientras se prueba la app. Antes el interruptor abría siempre el pago de Stripe (`TRASTEO_TESTING = false`).
- App actual (`index.html`): `TRASTEO_TESTING` ya no es fijo; vale `true` solo en los dispositivos abiertos una vez con `?modo-pruebas=1` (se guarda en `trasteo_test_device_v1`; `?modo-pruebas=0` lo quita y apaga el PRO de pruebas). En esos dispositivos el interruptor de Ajustes activa y desactiva el PRO sin pagar, con el mecanismo que ya existía (`trasteo_test_pro_v1`). El resto de usuarios sigue viendo el plan de pago.
- v3: interruptor «Plan Trasteo» en Ajustes, visible solo en dispositivos de pruebas, que comparte las claves con la app actual (`app/src/features/pro/testPro.ts`, `state/auth.tsx`). `isPro` = suscripción o PRO de pruebas.
- Seguridad: es un desbloqueo solo en el dispositivo; no da acceso a nada del servidor ni cambia `user_subscriptions`.
- Pruebas: `tools/qa/v3-pro-test.js` 26/26 (escritorio e iPhone 13); unitarias `tests/testPro.test.ts`; regresión smoke-v2, v3-auth 46/46, v3-nav 31/31, v3-settings sin cambios.

## [Fase 1 · mejoras pedidas] · 21/12/2026 · Velocidad en el Modo Bolo, modo oscuro renovado, acordes audibles en Ritmos y «Cómo tocarla»
- Modo Bolo y pantalla completa: la barra flotante tiene «−» y «+» de velocidad del auto-scroll, con la velocidad a la vista (antes solo se podía cambiar desde la cabecera, que en pantalla completa está oculta; la app actual tiene el mismo fallo).
- Modo oscuro renovado (cambio visual autorizado): capas de grafito cálido en lugar de un único negro, borde de color en cada canción, etiquetas de colores, «¿Qué puedo tocar?» en ámbar y «Peticiones» en rosa, y ningún texto oscuro sobre fondo claro (las tarjetas de canción en escritorio salían blancas con el título blanco). Archivo nuevo `app/src/ui/styles/dark-theme.css`; el modo claro no cambia.
- Ritmos: los acordes suenan con una cuerda pulsada sintetizada (Karplus-Strong, sin samples) en lugar de la onda triangular, que en el altavoz de un móvil quedaba por debajo de la percusión. Mismo volumen total y mismo pico.
- Canción: tarjeta «Cómo tocarla» con un ritmo y un arpegio según la etiqueta de estilo (#rumba, #bolero, #balada, #rock…), que suenan con los acordes de la canción y llevan a su ficha en Aprende › Ritmos y en el diccionario. Sin etiqueta de estilo, sugerencia general. Plegada por defecto en el móvil.
- Pruebas: `tools/qa/v3-feedback.js` 38/38; unitarias nuevas `tests/pluck.test.ts` y `tests/suggest.test.ts`; `tools/qa/v3-rhythms.js` mide el tono real de la cuerda nueva.

## [Fase 1 · bloque 8, segunda parte] · 20/12/2026 · Ritmos, Cambios en un minuto y recordatorio diario en la v3
- Pestaña «Ritmos»: 42 ritmos en 6 estilos con rejilla de acentos, mano animada y demostración con percusión; «Practicar (Salto)» y «Tocar (Mástil)» abren esos juegos en la app actual con el ritmo elegido.
- Pestaña «Cambios en un minuto»: modos micrófono y toque, 16 parejas, cuenta atrás, récords, historial y gráfica.
- Recordatorio diario en Ajustes, con aviso en segundo plano a través del service worker de la app.
- `index.html`: `?vista=ritmo-salto-<id>` y `?vista=ritmo-mastil-<id>`.
- Pruebas: 226 unitarias y `tools/qa/v3-rhythms.js` 40/40 (pantalla, sonido, datos y micrófono simulado iguales a la actual).

## [Fase 1 · bloque 8, primera parte] · 20/12/2026 · Aprende en la v3: Camino, Teoría y Oído
- Ventana «Aprende»: camino por niveles, 9 lecciones con mástil que suena, «Escuchar», pregunta y ejercicio con micrófono, y entrenador de oído con tres modos.
- «Arpegios» abre el diccionario en esa pestaña; Ritmos, Cambios y los pasos de juegos se abren en la app actual hasta la parte 2 y el bloque 9.
- Insignias desbloqueadas a pantalla completa y minutos de uso (faltaban en la v3).
- `index.html`: `?vista=camino-N` para abrir un paso de juego del camino desde la v3.
- Pruebas: 217 unitarias y `tools/qa/v3-learn.js` 37/37 (pantalla, avisos, sonido y datos idénticos a la actual).

## [Fase 1 · bloque 7, tercera parte] · 20/12/2026 · Diccionario de acordes y arpegios en la v3
- Ventana «Diccionario Panorámico de Acordes»: 24 acordes en guitarra, bajo, piano y ukelele (tamaños S/M/L), formas de tocar, «Golpe» y «Arpegio», y los 40 arpegios por ritmo con tablatura, categorías, «Lento» y «Escuchar».
- Vuelve el botón «Acordes» de los controles de la canción, que faltaba en la v3.
- El rincón de composición pasa al bloque 11 (necesita la Banda); mientras, se abre en la app actual.
- Pruebas: 203 unitarias y `tools/qa/v3-dictionary.js` 25/25 (pantalla y sonido idénticos a la actual).

## [Fase 1 · bloque 7, segunda parte] · 20/12/2026 · Escalas, círculo de quintas y constructor en la v3
- Pantalla «Escalas y Quintas»: escalas en guitarra, piano, ukelele y bajo, nota pedal, círculo de quintas con «Oír acorde» y constructor en bucle con «Banda».
- El looper (bloque 9) se abre en la app actual desde un botón en su sitio.
- Los acordes suenan como en la actual (el último acorde abierto en su ventana suena con su digitación de guitarra).
- Pruebas: 200 unitarias y `tools/qa/v3-scales.js` 26/26 (pantalla y sonido idénticos a la actual).

## [Fase 1 · bloque 7, primera parte] · 20/12/2026 · Afinador en la v3
- Afinador propio: guitarra, ukelele y cromático, micrófono en vivo, cuerdas de referencia, 11 afinaciones y La de referencia, compartidas con la app actual.
- Permiso de micrófono con explicación previa, igual que la actual; el sonido se analiza en el dispositivo.
- La cabecera, la barra inferior y `?vista=afinador` abren el afinador de la v3.
- Pruebas: 188 unitarias (detector de tono idéntico al de la actual) y `tools/qa/v3-tuner.js` 43/43 con micrófono simulado.

## [Fase 1 · bloque 6, tercera parte] · 20/12/2026 · Peticiones, racha diaria y barra de inicio en la v3
- «Peticiones de canciones»: pedir, votar, «Pendientes»/«Conseguidas», «Tocar» y «La subo yo» con el premio al publicar.
- Racha diaria de puntos (antes la v3 no la registraba).
- Barra «¿Qué puedo tocar? / Peticiones» en la pantalla principal, que faltaba desde el bloque 5.
- Plan: perfil, ranking, logros y paneles de rutina y reto semanal pasan al bloque 9 (dependen de juegos y lecciones).
- Pruebas: 92 unitarias y `tools/qa/v3-requests.js` 34/34.

## [Fase 1 · bloque 6, segunda parte] · 20/12/2026 · Subir canciones y versiones, y votos en la v3
- Botón «+» y «+ Versión»: ventana «Nueva canción o versión» con importador de acordes (pegar, convertir, foto y deshacer), antispam y límite de 3 subidas al día sin cuenta.
- Publica en `public.songs` o, si la canción ya existe, en `song_versions`: mismas filas que la app actual.
- Votos de versiones (con sesión, en `song_votes` como la actual) y reto semanal al subir.
- Pruebas: 87 unitarias y `tools/qa/v3-contrib.js` 54/54.

## [Fase 1 · bloque 6, primera parte] · 20/12/2026 · Cuenta e inicio de sesión en la v3
- Ventana «Cuenta y Favoritos» propia: correo y contraseña, registro, Google, recuperar contraseña, cerrar sesión y eliminar cuenta (B1 corregido en la v3).
- Sesión compartida con la app actual y sincronización de favoritas, notas, setlists, etiquetas y ajustes, con avisos si algo falla (B19).
- Pruebas: 81 unitarias y `tools/qa/v3-auth.js` 46/46 (Supabase simulado con `tools/qa/supa-mock.js`).

## [Fase 1 · bloque 5, tercera parte] · 19/12/2026 · Navegación y herramientas de la canción en la v3
- Barra inferior del móvil, hojas de opciones y botones de cabecera; lo no migrado abre la app actual en esa pantalla (`?vista=…`).
- `index.html`: 3 líneas para abrir perfil, cuenta, «¿Qué puedo tocar?», peticiones, componer y diccionario por dirección (sin cambios visibles).
- Compartir canción y setlist, etiquetas propias (arreglo B23), notas, entrenador, copiar, imprimir y denunciar.
- Pruebas: 75 unitarias, `tools/qa/v3-nav.js` 31/31 y regresión completa.
- El secreto `DATABASE_URL` del repositorio ya está borrado.

## [Fase 1 · bloque 5, segunda parte] · 19/12/2026 · Setlists, Modo Bolo y diagramas en la v3
- Diagramas de acordes (tira, instrumentos y ventana de acorde con sonido), idénticos a la app actual.
- Setlists (crear, borrar con deshacer, añadir, ordenar, buscar, tono por canción), compartidas con la app actual.
- Modo Bolo, pantalla completa, auto-scroll, pantalla siempre encendida, manos libres y tutorial en YouTube.
- Pruebas: diagramas y setlists unitarias (70 en total) y `tools/qa/v3-setlists.js` (28/28 en navegador).

## [Fase 1 · bloque 5, primera parte] · 19/12/2026 · Lista y canción en la v3
- Lista de canciones (catálogo, búsqueda, favoritas, recientes, etiquetas) y vista de canción (transposición, cejilla, versión fácil, notación, tamaño de letra, solo acordes, versiones), con el mismo aspecto que la app actual.
- Aviso comprensible y botón «Reintentar» si el catálogo no carga (B4).
- Pruebas: 11 unitarias nuevas y `tools/qa/v3-songs.js` (texto de las canciones idéntico a la app actual en 56 casos).

## [Publicación] · 19/12/2026 · Flujo de GitHub Pages
- `.github/workflows/pages.yml`: publica la app actual en `/Trasteo/` y la vista previa de la v3 en `/Trasteo/v3/` (requiere origen «GitHub Actions» en Settings → Pages).

## [Decisión B14] · 19/12/2026 · Eliminado el scraper de LaCuerda
- Workflow «Sincronizar canciones a Supabase» desactivado en GitHub (deja de ejecutarse cada lunes).
- Borrados `.github/workflows/sync_lacuerda.yml`, `sync_lacuerda_supabase.py` y `requirements.txt`.
- No se ha tocado la base de datos: las 10 canciones ya importadas se quedan como están, por decisión del propietario.

## [Fase 1 · bloque 4] · 19/12/2026 · Ajustes e idiomas en la v3 (la app publicada no cambia)
- Idiomas: diccionarios extraídos de `index.html` (10 idiomas) y traslado de `t()`/`uiTr()`, con carga bajo demanda.
- Preferencias compartidas con la app actual (`trasteo_prefs_v1`) y aplicación del aspecto (oscuro, tema, escala, fuente, RTL).
- Componentes base: ventana, interruptor y aviso. Primera pantalla real: Ajustes, con el mismo aspecto que la actual.
- Pruebas: 14 nuevas (52 en total) y `tools/qa/v3-settings.js`, comparación en navegador con la app actual.

## [Fase 1 · bloque 3 + H8] · 19/12/2026
- **H8 (preparado, no ejecutado en producción):** SQL de `user_setlists` y `user_song_notes` con RLS (`supabase/migrations`) y parche de 7 líneas en `index.html` para no perder la transposición por canción de las setlists al sincronizar. Publicar el parche ANTES de ejecutar el SQL.
- Capa de datos de la v3 (`app/src/data/`): catálogo por páginas, errores visibles, almacenamiento local compartido con la app actual y sincronización de favoritas, notas y setlists.
- Pruebas: 10 de seguridad SQL, prueba en navegador de H8, 14 pruebas de la capa de datos y prueba de solo lectura contra el Supabase real.

## [Fase 1 · bloques 1-2] · 19/12/2026 · Base de Trasteo 3.0 (la app publicada no cambia)
- Nuevo proyecto `app/` (Vite, React, TypeScript, Tailwind 3.4, Vitest) con los estilos de la app actual copiados literalmente.
- Núcleo musical trasladado a TypeScript (`app/src/music/`): transposición, notación, acordes, digitaciones, versión fácil, formatos de canción y modelo de línea de canción.
- Pruebas de equivalencia que comparan cada función con la original de `index.html` (24 pruebas; también verificado con el catálogo real).
- Integración continua: `.github/workflows/app-ci.yml`.
- Detectado B22: la vista de canción no reconoce acordes como `[Bm7b5]` o `[C°]` (documentado; corrección prevista en la Fase 2).

## [Fase 0] · 19/12/2026 · Auditoría (sin cambios en la app)
- Añadido `docs/fase-0/`: informe de auditoría, propuesta de arquitectura, riesgos y plan de trabajo.
- Añadido `tools/qa/smoke-v2.js`: prueba de humo automatizada (escritorio y móvil) de la app actual.
- Comprobaciones de solo lectura en el Supabase de producción: las tablas `user_setlists`, `user_song_notes` y `custom_songs` no existen (la sincronización de setlists y notas no funciona).
- `index.html`, `sw.js` y `manifest.json` no se han modificado.
