#!/usr/bin/env node

/**
 * NEXA MCP HTTP Server
 * HTTP wrapper for the NEXA MCP Server for deployment on Heroku
 *
 * Exposes the MCP tools as REST endpoints for easy testing and integration
 * Supports dynamic credentials via headers for multi-tenant usage
 */

import express, { Request, Response, NextFunction } from "express";
import { NexaClient } from "./nexa-client.js";
import { NexaCredentials } from "./types.js";
import * as dotenv from "dotenv";

dotenv.config();

const app = express();
app.use(express.json());

// Default configuration from environment
const DEFAULT_AUTH_URL =
  process.env.NEXA_AUTH_URL ||
  "https://apiserver.nexa.com.ar:4001/api/login/authenticate";
const DEFAULT_API_URL =
  process.env.NEXA_API_URL || "http://nexainformatica.ddns.net:4060";
const DEFAULT_ID_TIPO_API = parseInt(process.env.NEXA_ID_TIPO_API || "1", 10);

// Default credentials from environment (fallback)
const DEFAULT_CREDENTIALS: NexaCredentials = {
  IdCliente: parseInt(process.env.NEXA_ID_CLIENTE || "2026741", 10),
  IdTipoApi: DEFAULT_ID_TIPO_API,
  Usuario: process.env.NEXA_USUARIO || "SANTI",
  Password: process.env.NEXA_PASSWORD || "SANTI",
};

// Cache for NexaClient instances (by credential hash)
const clientCache = new Map<string, { client: NexaClient; lastUsed: Date }>();

// Clean cache every 30 minutes
setInterval(
  () => {
    const now = new Date();
    for (const [key, value] of clientCache.entries()) {
      if (now.getTime() - value.lastUsed.getTime() > 30 * 60 * 1000) {
        clientCache.delete(key);
      }
    }
  },
  30 * 60 * 1000,
);

/**
 * Get or create NexaClient from request headers
 * Headers: X-Nexa-IdCliente, X-Nexa-Usuario, X-Nexa-Password
 */
function getClientFromRequest(req: Request): NexaClient {
  const idClienteHeader = req.headers["x-nexa-idcliente"] as string | undefined;
  const usuarioHeader = req.headers["x-nexa-usuario"] as string | undefined;
  const passwordHeader = req.headers["x-nexa-password"] as string | undefined;

  // If headers are provided, use them; otherwise fall back to defaults
  const hasCustomCredentials =
    idClienteHeader && usuarioHeader && passwordHeader;

  const credentials: NexaCredentials = hasCustomCredentials
    ? {
        IdCliente: parseInt(idClienteHeader, 10),
        IdTipoApi: DEFAULT_ID_TIPO_API,
        Usuario: usuarioHeader,
        Password: passwordHeader,
      }
    : DEFAULT_CREDENTIALS;

  // Create a cache key from credentials
  const cacheKey = `${credentials.IdCliente}:${credentials.Usuario}:${credentials.Password}`;

  // Check cache
  const cached = clientCache.get(cacheKey);
  if (cached) {
    cached.lastUsed = new Date();
    return cached.client;
  }

  // Create new client
  const client = new NexaClient({
    authUrl: DEFAULT_AUTH_URL,
    apiUrl: DEFAULT_API_URL,
    credentials,
  });

  // Cache the client
  clientCache.set(cacheKey, { client, lastUsed: new Date() });

  return client;
}

// CORS middleware
app.use((req: Request, res: Response, next: NextFunction) => {
  res.header("Access-Control-Allow-Origin", "*");
  res.header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  res.header(
    "Access-Control-Allow-Headers",
    "Origin, X-Requested-With, Content-Type, Accept, Authorization, X-Nexa-IdCliente, X-Nexa-Usuario, X-Nexa-Password",
  );

  if (req.method === "OPTIONS") {
    return res.sendStatus(200);
  }
  next();
});

// Health check
app.get("/", async (req: Request, res: Response) => {
  const client = getClientFromRequest(req);
  const connected = await client.testConnection();
  res.json({
    service: "NEXA MCP Server",
    version: "1.0.0",
    status: connected ? "connected" : "disconnected",
    dynamicCredentials: true,
    endpoints: {
      login: "POST /login - Validate credentials",
      profesionales: "GET /profesionales",
      agenda:
        "GET /agenda?idProfesional=X&fechaDesde=YYYY-MM-DD&fechaHasta=YYYY-MM-DD",
      turnos: "GET /turnos?fecha=YYYY-MM-DD&idProfesional=X",
      asignarTurno: "POST /turnos/:idTurno/asignar",
      liberarTurno: "POST /turnos/:idTurno/liberar",
    },
    headers: {
      "X-Nexa-IdCliente": "Client ID (number)",
      "X-Nexa-Usuario": "Username",
      "X-Nexa-Password": "Password",
    },
  });
});

// POST /login - Validate credentials
app.post("/login", async (req: Request, res: Response) => {
  try {
    const { idCliente, usuario, password } = req.body;

    if (!idCliente || !usuario || !password) {
      return res.status(400).json({
        success: false,
        error: "Se requiere idCliente, usuario y password",
      });
    }

    const credentials: NexaCredentials = {
      IdCliente: parseInt(idCliente, 10),
      IdTipoApi: DEFAULT_ID_TIPO_API,
      Usuario: usuario,
      Password: password,
    };

    const client = new NexaClient({
      authUrl: DEFAULT_AUTH_URL,
      apiUrl: DEFAULT_API_URL,
      credentials,
    });

    const connected = await client.testConnection();

    if (connected) {
      // Cache this client for future requests
      const cacheKey = `${credentials.IdCliente}:${credentials.Usuario}:${credentials.Password}`;
      clientCache.set(cacheKey, { client, lastUsed: new Date() });

      res.json({
        success: true,
        message: "Credenciales válidas",
        authenticated: true,
      });
    } else {
      res.status(401).json({
        success: false,
        error: "Credenciales inválidas",
        authenticated: false,
      });
    }
  } catch (error: any) {
    res.status(401).json({
      success: false,
      error: error.message || "Error de autenticación",
      authenticated: false,
    });
  }
});

// GET /profesionales - List professionals
app.get("/profesionales", async (req: Request, res: Response) => {
  try {
    const client = getClientFromRequest(req);
    const { especialidad, activo } = req.query;
    const profesionales = await client.getProfesionales({
      especialidad: especialidad as string | undefined,
      activo: activo === "true" ? true : activo === "false" ? false : undefined,
    });
    res.json({
      success: true,
      count: profesionales.length,
      profesionales,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET /agenda - Get available slots
app.get("/agenda", async (req: Request, res: Response) => {
  try {
    const client = getClientFromRequest(req);
    const { idProfesional, fechaDesde, fechaHasta } = req.query;

    if (!idProfesional || !fechaDesde) {
      return res.status(400).json({
        success: false,
        error: "Se requiere idProfesional y fechaDesde",
      });
    }

    const agenda = await client.getAgenda({
      idProfesional: parseInt(idProfesional as string, 10),
      fechaDesde: fechaDesde as string,
      fechaHasta: fechaHasta as string | undefined,
    });

    res.json({
      success: true,
      count: agenda.length,
      turnosDisponibles: agenda,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET /turnos - Get appointments for a date
app.get("/turnos", async (req: Request, res: Response) => {
  try {
    const client = getClientFromRequest(req);
    const { fecha, idProfesional } = req.query;

    if (!fecha) {
      return res.status(400).json({
        success: false,
        error: "Se requiere fecha en formato YYYY-MM-DD",
      });
    }

    const turnos = await client.getTurnos({
      fecha: fecha as string,
      idProfesional: idProfesional
        ? parseInt(idProfesional as string, 10)
        : undefined,
    });

    res.json({
      success: true,
      count: turnos.length,
      turnos,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// POST /turnos/:idTurno/asignar - Book appointment
app.post("/turnos/:idTurno/asignar", async (req: Request, res: Response) => {
  try {
    const client = getClientFromRequest(req);
    const idTurno = req.params.idTurno as string;
    const { idPaciente, nombrePaciente, telefono, email, observaciones } =
      req.body;

    const result = await client.asignarTurno({
      idTurno: parseInt(idTurno, 10),
      idPaciente,
      nombrePaciente,
      telefono,
      email,
      observaciones,
    });

    res.json({
      success: true,
      message: "Turno asignado exitosamente",
      result,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// POST /turnos/:idTurno/liberar - Cancel appointment
app.post("/turnos/:idTurno/liberar", async (req: Request, res: Response) => {
  try {
    const client = getClientFromRequest(req);
    const idTurno = req.params.idTurno as string;
    const { motivo } = req.body;

    const result = await client.liberarTurno({
      idTurno: parseInt(idTurno, 10),
      motivo,
    });

    res.json({
      success: true,
      message: "Turno liberado exitosamente",
      result,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Start server
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`🏥 NEXA MCP HTTP Server running on port ${PORT}`);
  console.log(`🌍 API URL: ${DEFAULT_API_URL}`);
  console.log(`🔑 Dynamic credentials supported via headers`);
});
