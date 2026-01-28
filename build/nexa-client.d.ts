/**
 * NEXA API Client
 * Handles authentication and API requests to NEXA Medical System
 */
import { NexaCredentials, Profesional, Turno, AgendaSlot, GetProfesionalesParams, GetAgendaParams, GetTurnosParams, AsignarTurnoParams, LiberarTurnoParams } from './types.js';
export declare class NexaClient {
    private authUrl;
    private apiUrl;
    private credentials;
    private token;
    private tokenExpiration;
    private axiosInstance;
    constructor(config: {
        authUrl: string;
        apiUrl: string;
        credentials: NexaCredentials;
    });
    /**
     * Authenticate with NEXA API and get bearer token
     */
    authenticate(): Promise<string>;
    /**
     * Make authenticated API request
     */
    private request;
    /**
     * Test connection to NEXA API
     */
    testConnection(): Promise<boolean>;
    /**
     * Get list of professionals (doctors)
     * GET /api/Profesionales
     */
    getProfesionales(params?: GetProfesionalesParams): Promise<Profesional[]>;
    /**
     * Get available appointment slots for a professional
     * GET /api/Turnos/agenda
     */
    getAgenda(params: GetAgendaParams): Promise<AgendaSlot[]>;
    /**
     * Get appointments for a specific date
     * GET /api/Turnos
     */
    getTurnos(params: GetTurnosParams): Promise<Turno[]>;
    /**
     * Assign an appointment to a patient
     * PATCH /api/Turnos/{idTurno}/AsignarTurno
     */
    asignarTurno(params: AsignarTurnoParams): Promise<any>;
    /**
     * Cancel/release an appointment
     * PATCH /api/Turnos/{idTurno}/LiberarTurno
     */
    liberarTurno(params: LiberarTurnoParams): Promise<any>;
}
//# sourceMappingURL=nexa-client.d.ts.map