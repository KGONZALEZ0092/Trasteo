// Aviso legal, política de privacidad, condiciones de uso y procedimiento de retirada de contenidos.
// Texto en español (versión que rige). Conviene que lo revise un abogado cuando la app crezca o empiece a cobrar.
import { useState, type ReactNode } from 'react';
import { LEGAL } from '../../features/legal/legalInfo';
import { FREE_LAUNCH } from '../../features/pro/checkout';
import { usePrefs } from '../../state/prefs';
import { Modal } from '../Modal';

type Tab = 'aviso' | 'privacidad' | 'condiciones' | 'retirada';
const H = ({ children }: { children: ReactNode }) => <h4 className="text-xs font-extrabold text-stone-900 pt-2">{children}</h4>;
const P = ({ children }: { children: ReactNode }) => <p className="text-[12px] text-stone-700 leading-relaxed">{children}</p>;

export function LegalModal({ onClose, initial = 'aviso' }: { onClose(): void; initial?: Tab }) {
  const { tr } = usePrefs();
  const { tx } = tr;
  const [tab, setTab] = useState<Tab>(initial);
  const L = LEGAL;
  const tabs: [Tab, string][] = [['aviso', 'Aviso legal'], ['privacidad', 'Privacidad'], ['condiciones', 'Condiciones de uso'], ['retirada', 'Retirada de contenidos']];
  return (
    <Modal open onClose={onClose} labelledBy="legal-title" panelClassName="bg-[#FFFDF9] border border-[#E6DEC8] rounded-2xl w-full max-w-2xl h-[86vh] p-4 flex flex-col gap-3 shadow-xl">
      <div id="legal-modal" className="contents">
        <div className="flex items-center justify-between gap-2">
          <h3 id="legal-title" className="text-sm font-extrabold text-stone-900">{tx('Información legal')}</h3>
          <button type="button" onClick={onClose} aria-label={tx('Cerrar')} className="w-7 h-7 rounded-lg bg-stone-100 text-stone-600 text-xs"><i className="fa-solid fa-xmark" aria-hidden="true"></i></button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 bg-stone-100 rounded-xl p-1 text-[11px] font-bold">
          {tabs.map(([k, n]) => <button key={k} type="button" id={`legal-tab-${k}`} onClick={() => setTab(k)} className={`py-1.5 rounded-lg ${tab === k ? 'bg-white shadow text-stone-900' : 'text-stone-500'}`}>{tx(n)}</button>)}
        </div>
        {tr.lang !== 'es' && <p className="text-[11px] text-stone-500">{tx('Este texto está en español, que es la versión que rige.')}</p>}
        <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-1.5">
          {tab === 'aviso' && (<>
            <H>1. Titular</H>
            <P>En cumplimiento del artículo 10 de la Ley 34/2002, de servicios de la sociedad de la información y de comercio electrónico (LSSI), se informa de que esta web y aplicación («Trasteo») pertenece a {L.titular ? <>{L.titular}{L.nif ? <>, con NIF {L.nif}</> : null}{L.domicilio ? <> y domicilio en {L.domicilio}</> : null}</> : 'su titular'}. Contacto: {L.email}.</P>
            <H>2. Objeto</H>
            <P>Trasteo es una herramienta para aprender y tocar la guitarra: cancionero, acordes, ritmos, afinador, juegos y otras utilidades. Parte del contenido (canciones, versiones, correcciones) lo aportan sus usuarios.</P>
            <H>3. Propiedad intelectual</H>
            <P>El código, el diseño, los textos propios y los ejercicios de Trasteo pertenecen a su titular. Las canciones de dominio público pueden usarse libremente. Las letras, músicas y demás obras de terceros pertenecen a sus autores y editores; Trasteo no reclama ningún derecho sobre ellas.</P>
            <H>4. Responsabilidad sobre lo que publican los usuarios</H>
            <P>Trasteo actúa como prestador de un servicio de alojamiento de los contenidos que suben sus usuarios y no los revisa antes de publicarlos. Cuando tenga conocimiento efectivo de que un contenido es ilícito o vulnera derechos de terceros, lo retirará con diligencia, según el procedimiento de «Retirada de contenidos».</P>
            <H>5. Datos personales</H>
            <P>El tratamiento de datos personales se explica en la pestaña «Privacidad».</P>
            <H>6. Legislación</H>
            <P>Se aplica la legislación española. Última actualización: {L.actualizado}.</P>
          </>)}
          {tab === 'privacidad' && (<>
            <H>1. Responsable</H>
            <P>El responsable del tratamiento es el titular de Trasteo (ver «Aviso legal»). Para cualquier asunto de privacidad: {L.email}.</P>
            <H>2. Qué datos tratamos y para qué</H>
            <P><b>Sin cuenta:</b> puedes usar casi toda la app sin registrarte. Tus favoritos, ajustes y progreso se guardan solo en tu dispositivo (almacenamiento local del navegador) y no se envían a ningún sitio.</P>
            <P><b>Cuenta:</b> correo, nombre de usuario y contraseña (guardada cifrada; nadie puede leerla). Si entras con Google, recibimos tu nombre, correo y foto de perfil. Sirven para iniciar sesión y sincronizar tus favoritos, setlists, notas, progreso y puntuaciones entre dispositivos.</P>
            <P><b>Lo que publicas:</b> canciones, versiones, peticiones y votos se muestran públicamente junto a tu nombre de usuario. Tu correo nunca se muestra.</P>
            <P><b>Contacto y denuncias:</b> si nos escribes o denuncias un contenido, tratamos lo que nos envías (y el contacto que indiques) para responderte y gestionar el aviso.</P>
            <P><b>Estadísticas:</b> contamos de forma anónima cuántas veces al día se abre cada sección o canción, sin ningún dato personal ni identificador del dispositivo.</P>
            <P><b>Micrófono:</b> el afinador, los juegos y el seguimiento de acordes analizan el sonido dentro de tu dispositivo. El audio no se graba ni se envía a ningún servidor.</P>
            <H>3. Base legal</H>
            <P>La ejecución del servicio que solicitas al crear la cuenta (art. 6.1.b RGPD); tu consentimiento para el contacto y las denuncias (art. 6.1.a); y nuestro interés legítimo en mantener la seguridad, evitar abusos y conocer de forma anónima el uso de la app (art. 6.1.f).</P>
            <H>4. Proveedores que intervienen</H>
            <P>No vendemos ni cedemos tus datos. Para funcionar, Trasteo usa estos proveedores, que solo tratan los datos necesarios para prestarnos su servicio:</P>
            <P>· <b>Supabase</b>: base de datos e inicio de sesión. · <b>Resend</b>: envío de los correos de la cuenta (confirmación, contraseña). · <b>GitHub Pages</b>: alojamiento de la web. · <b>Cloudflare</b>: dominio, correo de contacto y protección contra bots. · <b>FormSubmit</b>: envío del formulario de contacto. · <b>Google</b>: inicio de sesión con Google (si lo eliges) y tipografías. · <b>jsDelivr</b>: entrega de iconos.</P>
            <P>Algunos están fuera del Espacio Económico Europeo (sobre todo en EE. UU.); en esos casos la transferencia se ampara en el Marco de Privacidad de Datos UE-EE. UU. o en las cláusulas contractuales tipo de la Comisión Europea. Al cargar la web, como en cualquier sitio, estos servicios reciben tu dirección IP por motivos técnicos.</P>
            <H>5. Cuánto tiempo</H>
            <P>Los datos de la cuenta, mientras la mantengas. Al borrarla, se eliminan tus datos privados; el contenido público que subiste puede mantenerse de forma anónima. Los mensajes de contacto y denuncias, el tiempo necesario para gestionarlos y, después, durante los plazos legales.</P>
            <H>6. Tus derechos</H>
            <P>Puedes acceder a tus datos, rectificarlos, suprimirlos, oponerte o limitar su tratamiento y pedir su portabilidad escribiendo a {L.email}. Puedes borrar tus datos en cualquier momento desde Ajustes («Borrar todos mis datos»). Si crees que no hemos atendido bien tu solicitud, puedes reclamar ante la Agencia Española de Protección de Datos (aepd.es).</P>
            <H>7. Menores</H>
            <P>Para crear una cuenta hay que tener al menos 14 años; por debajo de esa edad hace falta el consentimiento de madre, padre o tutor. El «Modo niños» funciona sin cuenta y no recoge datos personales.</P>
            <H>8. Cookies y almacenamiento local</H>
            <P>Trasteo no usa cookies de publicidad ni de seguimiento. Solo guarda en tu navegador lo técnicamente necesario para que la app funcione (sesión, ajustes, favoritos y progreso), por lo que no necesita tu consentimiento. Puedes borrarlo desde el navegador o con «Borrar todos mis datos».</P>
            <H>9. Cambios</H>
            <P>Si esta política cambia de forma importante, lo avisaremos en la app. Última actualización: {L.actualizado}.</P>
          </>)}
          {tab === 'condiciones' && (<>
            <H>1. Uso del servicio</H>
            <P>Puedes usar Trasteo para tu práctica musical personal. No está permitido copiar de forma masiva su contenido, usarlo para fines ilícitos ni intentar acceder a datos de otras personas.</P>
            <H>2. Lo que subes</H>
            <P>Al publicar una canción, versión, corrección o cualquier otro contenido declaras que es obra tuya, que es de dominio público o que tienes permiso para publicarlo, y que no vulnera derechos de terceros. Eres responsable de lo que subes.</P>
            <P>Concedes a Trasteo una licencia gratuita, no exclusiva y mundial para alojar, mostrar, adaptar al formato de la app (por ejemplo, transponer o simplificar acordes) y distribuir ese contenido dentro del servicio, mientras siga publicado.</P>
            <H>3. Contenido no permitido</H>
            <P>No se permite subir contenido que infrinja derechos de autor u otros derechos, que sea ofensivo, discriminatorio o ilegal, ni publicidad o spam. Trasteo puede ocultar o eliminar cualquier contenido que incumpla estas condiciones y suspender las cuentas que lo hagan de forma repetida.</P>
            <H>4. Precio</H>
            {FREE_LAUNCH
              ? <P>Actualmente todas las funciones de Trasteo son gratuitas. Si en el futuro hay funciones de pago, se avisará con antelación en la app y nunca se cobrará nada sin que lo aceptes expresamente.</P>
              : <P>Las funciones PRO se ofrecen mediante suscripción, que se renueva automáticamente y puede cancelarse en cualquier momento desde Ajustes; seguirás teniendo PRO hasta el final del periodo pagado.</P>}
            <H>5. Cambios y garantía</H>
            <P>Trasteo se ofrece «tal cual». Puede cambiar o dejar de ofrecer funciones. Estas condiciones pueden actualizarse; los cambios importantes se avisarán en la app. Última actualización: {L.actualizado}.</P>
          </>)}
          {tab === 'retirada' && (<>
            <H>¿Crees que un contenido vulnera tus derechos?</H>
            <P>Si eres autor, editor o representante de una obra publicada en Trasteo sin autorización, puedes pedir su retirada de dos formas:</P>
            <P>1. Con el botón «Denunciar» de la propia canción (motivo «derechos de autor»), indicando un contacto.</P>
            <P>2. Escribiendo a {L.email} con: la dirección de la canción en Trasteo, la obra afectada, tus datos y en calidad de qué actúas, y una declaración de que la información es exacta y de que el uso no está autorizado.</P>
            <H>Qué hacemos</H>
            <P>Revisamos cada aviso y, si está fundado, ocultamos el contenido en un plazo máximo de 7 días (normalmente antes). Guardamos un registro de cada actuación. Si quien lo subió cree que la retirada es un error, puede escribir al mismo correo explicando por qué.</P>
          </>)}
        </div>
      </div>
    </Modal>
  );
}
