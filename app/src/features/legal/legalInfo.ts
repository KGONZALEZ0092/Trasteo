// Datos del titular para el aviso legal (LSSI, art. 10). RELLENAR antes de abrir la web al público:
// mientras haya un campo entre corchetes, la página lo muestra así para que se note que falta.
export const LEGAL = {
  titular: '[Nombre y apellidos o razón social]',
  nif: '[NIF/CIF]',
  domicilio: '[Domicilio]',
  email: '[Correo de contacto para avisos legales]',
  actualizado: '24/12/2026',
};
export const legalPending = () => Object.values(LEGAL).some((v) => v.startsWith('['));
