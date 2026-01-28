/**
 * NEXA API Types
 * Types for the NEXA Medical Appointment System
 */

// Authentication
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

// Profesional (Doctor/Healthcare Provider)
export interface Profesional {
  id: number;
  nombre: string;
  apellido: string;
  especialidad?: string;
  matricula?: string;
  activo?: boolean;
}

// Turno (Appointment)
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

// Agenda (Schedule)
export interface AgendaSlot {
  id: number;
  fecha: string;
  horaInicio: string;
  horaFin: string;
  disponible: boolean;
  idProfesional: number;
}

// Request parameters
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

// API Response wrapper
export interface NexaApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}
