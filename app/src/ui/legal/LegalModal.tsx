// Aviso legal, condiciones de uso y procedimiento de retirada de contenidos.
// BORRADOR: debe revisarlo un abogado antes de abrir la web al público. Texto en español (versión que rige).
import { useState, type ReactNode } from 'react';
import { LEGAL, legalPending } from '../../features/legal/legalInfo';
import { usePrefs } from '../../state/prefs';
import { Modal } from '../Modal';

type Tab = 'aviso' | 'condiciones' | 'retirada';
const H = ({ children }: { children: ReactNode }) => <h4 className="text-xs font-extrabold text-stone-900 pt-2">{children}</h4>;
const P = ({ children }: { children: ReactNode }) => <p className="text-[12px] text-stone-700 leading-relaxed">{children}</p>;

export function LegalModal({ onClose, initial = 'aviso' }: { onClose(): void; initial?: Tab }) {
  const { tr } = usePrefs();
  const { tx } = tr;
  const [tab, setTab] = useState<Tab>(initial);
  const L = LEGAL;
  const tabs: [Tab, string][] = [['aviso', 'Aviso legal'], ['condiciones', 'Condiciones de uso'], ['retirada', 'Retirada de contenidos']];
  return (
    <Modal open onClose={onClose} labelledBy="legal-title" panelClassName="bg-[#FFFDF9] border border-[#E6DEC8] rounded-2xl w-full max-w-2xl h-[86vh] p-4 flex flex-col gap-3 shadow-xl">
      <div id="legal-modal" className="contents">
        <div className="flex items-center justify-between gap-2">
          <h3 id="legal-title" className="text-sm font-extrabold text-stone-900">{tx('Información legal')}</h3>
          <button type="button" onClick={onClose} aria-label={tx('Cerrar')} className="w-7 h-7 rounded-lg bg-stone-100 text-stone-600 text-xs"><i className="fa-solid fa-xmark" aria-hidden="true"></i></button>
        </div>
        <div className="grid grid-cols-3 gap-1 bg-stone-100 rounded-xl p-1 text-[11px] font-bold">
          {tabs.map(([k, n]) => <button key={k} type="button" id={`legal-tab-${k}`} onClick={() => setTab(k)} className={`py-1.5 rounded-lg ${tab === k ? 'bg-white shadow text-stone-900' : 'text-stone-500'}`}>{tx(n)}</button>)}
        </div>
        {tr.lang !== 'es' && <p className="text-[11px] text-stone-500">{tx('Este texto está en español, que es la versión que rige.')}</p>}
        {legalPending() && <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2 py-1">Borrador: faltan los datos del titular.</p>}
        <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-1.5">
          {tab === 'aviso' && (<>
            <H>1. Titular</H>
            <P>En cumplimiento del artículo 10 de la Ley 34/2002, de servicios de la sociedad de la información y de comercio electrónico (LSSI), se informa de que esta web y aplicación («Trasteo») pertenece a {L.titular}, con NIF {L.nif} y domicilio en {L.domicilio}. Contacto: {L.email}.</P>
            <H>2. Objeto</H>
            <P>Trasteo es una herramienta para aprender y tocar la guitarra: cancionero, acordes, ritmos, afinador, juegos y otras utilidades. Parte del contenido (canciones, versiones, correcciones) lo aportan sus usuarios.</P>
            <H>3. Propiedad intelectual</H>
            <P>El código, el diseño, los textos propios y los ejercicios de Trasteo pertenecen a su titular. Las canciones de dominio público pueden usarse libremente. Las letras, músicas y demás obras de terceros pertenecen a sus autores y editores; Trasteo no reclama ningún derecho sobre ellas.</P>
            <H>4. Responsabilidad sobre lo que publican los usuarios</H>
            <P>Trasteo actúa como prestador de un servicio de alojamiento de los contenidos que suben sus usuarios y no los revisa antes de publicarlos. Cuando tenga conocimiento efectivo de que un contenido es ilícito o vulnera derechos de terceros, lo retirará con diligencia, según el procedimiento de «Retirada de contenidos».</P>
            <H>5. Datos personales</H>
            <P>Los datos de la cuenta (correo y nombre de usuario) se usan solo para prestar el servicio: iniciar sesión, sincronizar tus favoritos, setlists y notas, y mostrar tus aportaciones. Se alojan en Supabase y no se venden a terceros. Puedes borrarlos desde Ajustes («Borrar todos mis datos») o escribiendo a {L.email}. Puedes reclamar ante la Agencia Española de Protección de Datos.</P>
            <P>Para saber qué partes de la app se usan más, Trasteo cuenta de forma anónima cuántas veces al día se abre cada sección o canción. Esos contadores no incluyen ningún dato personal ni identificador del dispositivo, y no permiten saber quién ha hecho qué.</P>
            <H>6. Legislación</H>
            <P>Se aplica la legislación española. Última actualización: {L.actualizado}.</P>
          </>)}
          {tab === 'condiciones' && (<>
            <H>1. Uso del servicio</H>
            <P>Puedes usar Trasteo para tu práctica musical personal. No está permitido copiar de forma masiva su contenido, usarlo para fines ilícitos ni intentar acceder a datos de otras personas.</P>
            <H>2. Lo que subes</H>
            <P>Al publicar una canción, versión, corrección o cualquier otro contenido declaras que es obra tuya, que es de dominio público o que tienes permiso para publicarlo, y que no vulnera derechos de terceros. Eres responsable de lo que subes.</P>
            <P>Concedes a Trasteo una licencia gratuita, no exclusiva y mundial para alojar, mostrar, adaptar al formato de la app (por ejemplo, transponer o simplificar acordes) y distribuir ese contenido dentro del servicio, mientras siga publicado.</P>
            <H>3. Contenido no permitido</H>
            <P>No se permite subir contenido que infrinja derechos de autor u otros derechos, que sea ofensivo, discriminatorio o ilegal, ni publicidad o spam. Trasteo puede ocultar o eliminar cualquier contenido que incumpla estas condiciones y suspender las cuentas que lo hagan de forma repetida.</P>
            <H>4. Plan PRO</H>
            <P>Las funciones PRO se ofrecen mediante suscripción, que se renueva automáticamente y puede cancelarse en cualquier momento desde Ajustes; seguirás teniendo PRO hasta el final del periodo pagado.</P>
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
