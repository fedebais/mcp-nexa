/**
 * NEXA API Types
 * Types for the NEXA Medical Appointment System
 */
export interface NexaCredentials {
    IdCliente: number;
    IdTipoApi: number;
    Usuario: string;
    Password: string;
}
export interface NexaAuthResponse {
    token: string;
    expiration?: string;
}
export interface Profesional {
    id: number;
    nombre: string;
    apellido: string;
    especialidad?: string;
    matricula?: string;
    activo?: boolean;
}
export interface Turno {
    id: number;
    idProfesional: number;
    fecha: string;
    horaInicio: string;
    horaFin: string;
    estado: string;
    idPaciente?: number;
    nombrePaciente?: string;
    observaciones?: string;
}
export interface AgendaSlot {
    id: number;
    fecha: string;
    horaInicio: string;
    horaFin: string;
    disponible: boolean;
    idProfesional: number;
}
export interface GetProfesionalesParams {
    especialidad?: string;
    activo?: boolean;
}
export interface GetAgendaParams {
    idProfesional: number;
    fechaDesde: string;
    fechaHasta?: string;
}
export interface GetTurnosParams {
    fecha: string;
    idProfesional?: number;
}
export interface AsignarTurnoParams {
    idTurno: number;
    idPaciente?: number;
    nombrePaciente?: string;
    telefono?: string;
    email?: string;
    observaciones?: string;
}
export interface LiberarTurnoParams {
    idTurno: number;
    motivo?: string;
}
export interface NexaApiResponse<T> {
    success: boolean;
    data?: T;
    error?: string;
    message?: string;
}
//# sourceMappingURL=types.d.ts.map