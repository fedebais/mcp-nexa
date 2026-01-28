#!/usr/bin/env node
/**
 * NEXA MCP HTTP Server
 * HTTP wrapper for the NEXA MCP Server for deployment on Heroku
 *
 * Exposes the MCP tools as REST endpoints for easy testing and integration
 */
import express from 'express';
import { NexaClient } from './nexa-client.js';
import * as dotenv from 'dotenv';
dotenv.config();
const app = express();
app.use(express.json());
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
// Health check
app.get('/', async (_req, res) => {
    const connected = await nexaClient.testConnection();
    res.json({
        service: 'NEXA MCP Server',
        version: '1.0.0',
        status: connected ? 'connected' : 'disconnected',
        endpoints: {
            profesionales: 'GET /profesionales',
            agenda: 'GET /agenda?idProfesional=X&fechaDesde=YYYY-MM-DD&fechaHasta=YYYY-MM-DD',
            turnos: 'GET /turnos?fecha=YYYY-MM-DD&idProfesional=X',
            asignarTurno: 'POST /turnos/:idTurno/asignar',
            liberarTurno: 'POST /turnos/:idTurno/liberar',
        },
    });
});
// GET /profesionales - List professionals
app.get('/profesionales', async (req, res) => {
    try {
        const { especialidad, activo } = req.query;
        const profesionales = await nexaClient.getProfesionales({
            especialidad: especialidad,
            activo: activo === 'true' ? true : activo === 'false' ? false : undefined,
        });
        res.json({
            success: true,
            count: profesionales.length,
            profesionales,
        });
    }
    catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});
// GET /agenda - Get available slots
app.get('/agenda', async (req, res) => {
    try {
        const { idProfesional, fechaDesde, fechaHasta } = req.query;
        if (!idProfesional || !fechaDesde) {
            return res.status(400).json({
                success: false,
                error: 'Se requiere idProfesional y fechaDesde',
            });
        }
        const agenda = await nexaClient.getAgenda({
            idProfesional: parseInt(idProfesional, 10),
            fechaDesde: fechaDesde,
            fechaHasta: fechaHasta,
        });
        res.json({
            success: true,
            count: agenda.length,
            turnosDisponibles: agenda,
        });
    }
    catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});
// GET /turnos - Get appointments for a date
app.get('/turnos', async (req, res) => {
    try {
        const { fecha, idProfesional } = req.query;
        if (!fecha) {
            return res.status(400).json({
                success: false,
                error: 'Se requiere fecha en formato YYYY-MM-DD',
            });
        }
        const turnos = await nexaClient.getTurnos({
            fecha: fecha,
            idProfesional: idProfesional ? parseInt(idProfesional, 10) : undefined,
        });
        res.json({
            success: true,
            count: turnos.length,
            turnos,
        });
    }
    catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});
// POST /turnos/:idTurno/asignar - Book appointment
app.post('/turnos/:idTurno/asignar', async (req, res) => {
    try {
        const idTurno = req.params.idTurno;
        const { idPaciente, nombrePaciente, telefono, email, observaciones } = req.body;
        const result = await nexaClient.asignarTurno({
            idTurno: parseInt(idTurno, 10),
            idPaciente,
            nombrePaciente,
            telefono,
            email,
            observaciones,
        });
        res.json({
            success: true,
            message: 'Turno asignado exitosamente',
            result,
        });
    }
    catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});
// POST /turnos/:idTurno/liberar - Cancel appointment
app.post('/turnos/:idTurno/liberar', async (req, res) => {
    try {
        const idTurno = req.params.idTurno;
        const { motivo } = req.body;
        const result = await nexaClient.liberarTurno({
            idTurno: parseInt(idTurno, 10),
            motivo,
        });
        res.json({
            success: true,
            message: 'Turno liberado exitosamente',
            result,
        });
    }
    catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});
// Start server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`🏥 NEXA MCP HTTP Server running on port ${PORT}`);
    console.log(`🌍 API URL: ${process.env.NEXA_API_URL || 'http://nexainformatica.ddns.net:4060'}`);
});
//# sourceMappingURL=server.js.map