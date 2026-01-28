#!/usr/bin/env node
/**
 * NEXA MCP Server
 * Model Context Protocol server for NEXA Medical Appointment System
 *
 * Provides tools for medical bots to:
 * - Query available professionals (doctors)
 * - Search available appointment slots
 * - Book appointments for patients
 * - Cancel appointments
 *
 * @version 1.0.0
 * @author Botssy
 */
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema, } from '@modelcontextprotocol/sdk/types.js';
import { NexaClient } from './nexa-client.js';
import { z } from 'zod';
import * as dotenv from 'dotenv';
// Load environment variables
dotenv.config();
// Validation schemas
const GetProfesionalesSchema = z.object({
    especialidad: z.string().optional().describe('Filter by specialty'),
    activo: z.boolean().optional().describe('Filter by active status'),
});
const GetAgendaSchema = z.object({
    idProfesional: z.number().describe('Professional ID'),
    fechaDesde: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe('Start date (YYYY-MM-DD)'),
    fechaHasta: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe('End date (YYYY-MM-DD)'),
});
const GetTurnosSchema = z.object({
    fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe('Date to query (YYYY-MM-DD)'),
    idProfesional: z.number().optional().describe('Filter by professional ID'),
});
const AsignarTurnoSchema = z.object({
    idTurno: z.number().describe('Appointment slot ID to book'),
    idPaciente: z.number().optional().describe('Patient ID (if exists in system)'),
    nombrePaciente: z.string().optional().describe('Patient full name'),
    telefono: z.string().optional().describe('Patient phone number'),
    email: z.string().email().optional().describe('Patient email'),
    observaciones: z.string().optional().describe('Notes or observations'),
});
const LiberarTurnoSchema = z.object({
    idTurno: z.number().describe('Appointment ID to cancel'),
    motivo: z.string().optional().describe('Cancellation reason'),
});
// Initialize NEXA client
const nexaClient = new NexaClient({
    authUrl: process.env.NEXA_AUTH_URL || 'https://apiserver.nexa.com.ar:4001/api/login/authenticate',
    apiUrl: process.env.NEXA_API_URL || 'http://nexainformatica.ddns.net:4060',
    credentials: {
        IdCliente: parseInt(process.env.NEXA_ID_CLIENTE || '2026741', 10),
        IdTipoApi: parseInt(process.env.NEXA_ID_TIPO_API || '1', 10),
        Usuario: process.env.NEXA_USUARIO || 'SANTI',
        Password: process.env.NEXA_PASSWORD || 'SANTI',
    },
});
// Create MCP server
const server = new Server({
    name: 'nexa-mcp-server',
    version: '1.0.0',
}, {
    capabilities: {
        tools: {},
    },
});
// Define available tools
const tools = [
    {
        name: 'nexa_get_profesionales',
        description: 'Obtiene la lista de profesionales (medicos/doctores) disponibles en el sistema. Usa esto para mostrar al paciente los profesionales disponibles antes de buscar turnos.',
        inputSchema: {
            type: 'object',
            properties: {
                especialidad: {
                    type: 'string',
                    description: 'Filtrar por especialidad medica (opcional)',
                },
                activo: {
                    type: 'boolean',
                    description: 'Filtrar solo profesionales activos (opcional)',
                },
            },
            required: [],
        },
    },
    {
        name: 'nexa_get_agenda',
        description: 'Consulta los turnos libres disponibles de un profesional en un rango de fechas. IMPORTANTE: Primero debes obtener el ID del profesional usando nexa_get_profesionales.',
        inputSchema: {
            type: 'object',
            properties: {
                idProfesional: {
                    type: 'number',
                    description: 'ID del profesional (obtenido de nexa_get_profesionales)',
                },
                fechaDesde: {
                    type: 'string',
                    description: 'Fecha desde en formato YYYY-MM-DD (ej: 2025-01-20)',
                    pattern: '^\\d{4}-\\d{2}-\\d{2}$',
                },
                fechaHasta: {
                    type: 'string',
                    description: 'Fecha hasta en formato YYYY-MM-DD (opcional, si no se especifica solo busca fechaDesde)',
                    pattern: '^\\d{4}-\\d{2}-\\d{2}$',
                },
            },
            required: ['idProfesional', 'fechaDesde'],
        },
    },
    {
        name: 'nexa_get_turnos',
        description: 'Consulta todos los turnos de un dia determinado. Muestra tanto turnos libres como ocupados. Util para ver la agenda completa de un dia.',
        inputSchema: {
            type: 'object',
            properties: {
                fecha: {
                    type: 'string',
                    description: 'Fecha a consultar en formato YYYY-MM-DD (ej: 2025-01-20)',
                    pattern: '^\\d{4}-\\d{2}-\\d{2}$',
                },
                idProfesional: {
                    type: 'number',
                    description: 'ID del profesional para filtrar (opcional)',
                },
            },
            required: ['fecha'],
        },
    },
    {
        name: 'nexa_asignar_turno',
        description: 'Reserva/toma un turno para un paciente. IMPORTANTE: Primero debes buscar turnos disponibles con nexa_get_agenda y confirmar con el paciente el horario antes de reservar.',
        inputSchema: {
            type: 'object',
            properties: {
                idTurno: {
                    type: 'number',
                    description: 'ID del turno a reservar (obtenido de nexa_get_agenda)',
                },
                idPaciente: {
                    type: 'number',
                    description: 'ID del paciente si ya existe en el sistema (opcional)',
                },
                nombrePaciente: {
                    type: 'string',
                    description: 'Nombre completo del paciente',
                },
                telefono: {
                    type: 'string',
                    description: 'Telefono de contacto del paciente',
                },
                email: {
                    type: 'string',
                    description: 'Email del paciente (opcional)',
                },
                observaciones: {
                    type: 'string',
                    description: 'Notas u observaciones adicionales (opcional)',
                },
            },
            required: ['idTurno'],
        },
    },
    {
        name: 'nexa_liberar_turno',
        description: 'Cancela/libera un turno previamente reservado. El turno vuelve a estar disponible para otros pacientes.',
        inputSchema: {
            type: 'object',
            properties: {
                idTurno: {
                    type: 'number',
                    description: 'ID del turno a cancelar',
                },
                motivo: {
                    type: 'string',
                    description: 'Motivo de la cancelacion (opcional pero recomendado)',
                },
            },
            required: ['idTurno'],
        },
    },
];
// Handle tool listing
server.setRequestHandler(ListToolsRequestSchema, async () => {
    return { tools };
});
// Handle tool execution
server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;
    try {
        switch (name) {
            case 'nexa_get_profesionales': {
                const params = GetProfesionalesSchema.parse(args);
                const profesionales = await nexaClient.getProfesionales(params);
                return {
                    content: [
                        {
                            type: 'text',
                            text: JSON.stringify({
                                success: true,
                                profesionales,
                                count: Array.isArray(profesionales) ? profesionales.length : 0,
                            }, null, 2),
                        },
                    ],
                };
            }
            case 'nexa_get_agenda': {
                const params = GetAgendaSchema.parse(args);
                const agenda = await nexaClient.getAgenda(params);
                return {
                    content: [
                        {
                            type: 'text',
                            text: JSON.stringify({
                                success: true,
                                turnosDisponibles: agenda,
                                count: Array.isArray(agenda) ? agenda.length : 0,
                                busqueda: {
                                    idProfesional: params.idProfesional,
                                    fechaDesde: params.fechaDesde,
                                    fechaHasta: params.fechaHasta || params.fechaDesde,
                                },
                            }, null, 2),
                        },
                    ],
                };
            }
            case 'nexa_get_turnos': {
                const params = GetTurnosSchema.parse(args);
                const turnos = await nexaClient.getTurnos(params);
                return {
                    content: [
                        {
                            type: 'text',
                            text: JSON.stringify({
                                success: true,
                                turnos,
                                count: Array.isArray(turnos) ? turnos.length : 0,
                                fecha: params.fecha,
                            }, null, 2),
                        },
                    ],
                };
            }
            case 'nexa_asignar_turno': {
                const params = AsignarTurnoSchema.parse(args);
                const result = await nexaClient.asignarTurno(params);
                return {
                    content: [
                        {
                            type: 'text',
                            text: JSON.stringify({
                                success: true,
                                message: 'Turno asignado exitosamente',
                                result,
                                turnoId: params.idTurno,
                            }, null, 2),
                        },
                    ],
                };
            }
            case 'nexa_liberar_turno': {
                const params = LiberarTurnoSchema.parse(args);
                const result = await nexaClient.liberarTurno(params);
                return {
                    content: [
                        {
                            type: 'text',
                            text: JSON.stringify({
                                success: true,
                                message: 'Turno liberado/cancelado exitosamente',
                                result,
                                turnoId: params.idTurno,
                            }, null, 2),
                        },
                    ],
                };
            }
            default:
                throw new Error(`Unknown tool: ${name}`);
        }
    }
    catch (error) {
        return {
            content: [
                {
                    type: 'text',
                    text: JSON.stringify({
                        success: false,
                        error: error.message,
                        details: error.stack,
                    }, null, 2),
                },
            ],
            isError: true,
        };
    }
});
// Start server
async function main() {
    console.error('🏥 NEXA MCP Server starting...');
    console.error('🔌 Testing NEXA connection...');
    const isConnected = await nexaClient.testConnection();
    if (!isConnected) {
        console.error('❌ Failed to connect to NEXA API. Please check your credentials.');
        process.exit(1);
    }
    console.error('✅ Connected to NEXA API');
    console.error(`🌍 API URL: ${process.env.NEXA_API_URL || 'http://nexainformatica.ddns.net:4060'}`);
    const transport = new StdioServerTransport();
    await server.connect(transport);
    console.error('✅ NEXA MCP Server running');
}
main().catch((error) => {
    console.error('Fatal error:', error);
    process.exit(1);
});
//# sourceMappingURL=index.js.map