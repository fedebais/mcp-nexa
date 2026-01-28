/**
 * NEXA API Client
 * Handles authentication and API requests to NEXA Medical System
 */

import axios, { AxiosInstance } from 'axios';
import {
  NexaCredentials,
  NexaAuthResponse,
  Profesional,
  Turno,
  AgendaSlot,
  GetProfesionalesParams,
  GetAgendaParams,
  GetTurnosParams,
  AsignarTurnoParams,
  LiberarTurnoParams,
} from './types.js';

export class NexaClient {
  private authUrl: string;
  private apiUrl: string;
  private credentials: NexaCredentials;
  private token: string | null = null;
  private tokenExpiration: Date | null = null;
  private axiosInstance: AxiosInstance;

  constructor(config: {
    authUrl: string;
    apiUrl: string;
    credentials: NexaCredentials;
  }) {
    this.authUrl = config.authUrl;
    this.apiUrl = config.apiUrl.replace(/\/$/, ''); // Remove trailing slash
    this.credentials = config.credentials;

    this.axiosInstance = axios.create({
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json',
      },
    });
  }

  /**
   * Authenticate with NEXA API and get bearer token
   */
  async authenticate(): Promise<string> {
    // Check if we have a valid token
    if (this.token && this.tokenExpiration && new Date() < this.tokenExpiration) {
      return this.token;
    }

    try {
      console.error('🔐 Authenticating with NEXA API...');

      const response = await this.axiosInstance.post<NexaAuthResponse>(
        this.authUrl,
        this.credentials
      );

      if (response.data && response.data.token) {
        this.token = response.data.token;
        // Set expiration to 1 hour from now (adjust based on actual token expiration)
        this.tokenExpiration = new Date(Date.now() + 60 * 60 * 1000);
        console.error('✅ Authentication successful');
        return this.token;
      }

      throw new Error('No token received from authentication');
    } catch (error: any) {
      console.error('❌ Authentication failed:', error.message);
      throw new Error(`Authentication failed: ${error.message}`);
    }
  }

  /**
   * Make authenticated API request
   */
  private async request<T>(
    method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE',
    endpoint: string,
    params?: Record<string, any>,
    data?: any
  ): Promise<T> {
    const token = await this.authenticate();

    const url = `${this.apiUrl}${endpoint}`;

    try {
      const response = await this.axiosInstance.request<T>({
        method,
        url,
        params,
        data,
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      return response.data;
    } catch (error: any) {
      if (error.response) {
        throw new Error(
          `API Error ${error.response.status}: ${JSON.stringify(error.response.data)}`
        );
      }
      throw error;
    }
  }

  /**
   * Test connection to NEXA API
   */
  async testConnection(): Promise<boolean> {
    try {
      await this.authenticate();
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Get list of professionals (doctors)
   * GET /api/Profesionales
   */
  async getProfesionales(params?: GetProfesionalesParams): Promise<Profesional[]> {
    return this.request<Profesional[]>('GET', '/api/Profesionales', params);
  }

  /**
   * Get available appointment slots for a professional
   * GET /api/Turnos/agenda
   */
  async getAgenda(params: GetAgendaParams): Promise<AgendaSlot[]> {
    return this.request<AgendaSlot[]>('GET', '/api/Turnos/agenda', {
      idProfesional: params.idProfesional,
      fechaDesde: params.fechaDesde,
      fechaHasta: params.fechaHasta,
    });
  }

  /**
   * Get appointments for a specific date
   * GET /api/Turnos
   */
  async getTurnos(params: GetTurnosParams): Promise<Turno[]> {
    return this.request<Turno[]>('GET', '/api/Turnos', {
      fecha: params.fecha,
      idProfesional: params.idProfesional,
    });
  }

  /**
   * Assign an appointment to a patient
   * PATCH /api/Turnos/{idTurno}/AsignarTurno
   */
  async asignarTurno(params: AsignarTurnoParams): Promise<any> {
    const { idTurno, ...body } = params;
    return this.request<any>('PATCH', `/api/Turnos/${idTurno}/AsignarTurno`, undefined, body);
  }

  /**
   * Cancel/release an appointment
   * PATCH /api/Turnos/{idTurno}/LiberarTurno
   */
  async liberarTurno(params: LiberarTurnoParams): Promise<any> {
    const { idTurno, ...body } = params;
    return this.request<any>('PATCH', `/api/Turnos/${idTurno}/LiberarTurno`, undefined, body);
  }
}
