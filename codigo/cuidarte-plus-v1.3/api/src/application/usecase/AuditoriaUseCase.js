import { ROLES } from '../../domain/model/roles.js';
import { NoAutorizado } from '../../domain/error/errors.js';

/**
 * Consulta del registro de auditoria (ERS RF-5.1 y RF-5.2 propuesto).
 *
 * El registro es la evidencia de trazabilidad del sistema, por lo que su
 * lectura queda restringida al rol ADMIN: para el resto de los roles seria un
 * mapa de quien accedio a que dato clinico y cuando.
 */
export class AuditoriaUseCase {
  constructor({ auditoriaGateway }) {
    this.auditoria = auditoriaGateway;
  }

  #exigirAdmin(actor) {
    if (!actor || actor.rol !== ROLES.ADMIN) {
      throw new NoAutorizado('Solo un administrador puede consultar la auditoria');
    }
  }

  /**
   * Lista los registros aplicando filtros opcionales y un limite acotado.
   * El limite evita que una sola consulta exporte el registro completo.
   */
  async listar(filtro, actor) {
    this.#exigirAdmin(actor);
    const limite = Math.min(Number(filtro?.limite ?? 100), 500);
    return this.auditoria.listar({ ...filtro, limite });
  }

  /**
   * RF-5.3 (v1.3) — alertas de seguridad del periodo.
   *
   * Es la misma tabla filtrada, pero responde a una pregunta distinta. El
   * listado general responde "quien toco este dato clinico", que es una
   * consulta de cumplimiento y se hace cuando alguien la pide. Este listado
   * responde "que intento alguien hacer y el sistema no le dejo", que es una
   * consulta de operacion y se hace todos los dias.
   *
   * Tenerlas separadas importa por volumen: en la medicion de esta iteracion,
   * una jornada normal deja decenas de acciones y unas pocas alertas. Pedirle
   * al administrador que encuentre las segundas dentro de las primeras es
   * garantizar que no las mire.
   */
  async listarAlertas(filtro, actor) {
    this.#exigirAdmin(actor);
    const limite = Math.min(Number(filtro?.limite ?? 100), 500);
    const registros = await this.auditoria.listar({ ...filtro, soloAlertas: true, limite });
    return {
      total: registros.length,
      // Conteo por severidad: lo que el administrador mira primero no es la
      // lista sino si hay algo en ALTA.
      porSeveridad: registros.reduce((cuenta, registro) => {
        const clave = registro.severidad ?? 'INFO';
        cuenta[clave] = (cuenta[clave] ?? 0) + 1;
        return cuenta;
      }, {}),
      alertas: registros,
    };
  }

  /**
   * RF-5.2 (propuesto) — exportacion del registro para una auditoria externa.
   * La exportacion es en si misma una accion auditable.
   */
  async exportar(filtro, actor) {
    this.#exigirAdmin(actor);
    const registros = await this.auditoria.listar({ ...filtro, limite: 5000 });
    return {
      generadoEn: new Date().toISOString(),
      generadoPor: actor.id,
      total: registros.length,
      registros,
    };
  }
}
