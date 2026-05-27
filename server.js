const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 3000;
const MIME_TYPES = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

// Load Database Config
let dbConfig = null;
try {
  dbConfig = require('./db_config.js');
} catch (e) {
  console.log('Advertencia: No se encontró el archivo de configuración db_config.js. Usando valores por defecto.');
  dbConfig = {
    host: 'localhost',
    port: 3306,
    user: 'root',
    password: '',
    database: 'vigiladores_db'
  };
}

// In-Memory Database Fallback (Simulation Mode)
let inMemoryDatabase = [
  {
    id_postulante: 1,
    fecha_registro: "2026-05-10T14:32:00.000Z",
    nombre_apellido: "Carlos Alberto Gómez",
    dni: "34.281.992",
    tel_contacto: "11 4567-8901",
    email: "cgomez@gmail.com",
    fecha_nacimiento: "1989-04-12",
    residencia: "Quilmes (GBA Sur)",
    exp_seg_privada: "Más de 3 años",
    curso_habilitante_vigente: "Sí",
    dispon_horaria: "Full-time / Rotativa",
    puesto_postulado: "Vigilador General",
    url_cv: "https://ejemplo-cv.pdf",
    credencial_vigente: "Sí",
    notas: "Buen perfil, con experiencia previa en securitas. Buena presencia física. Se sugiere avanzar a psicotécnico."
  },
  {
    id_postulante: 2,
    fecha_registro: "2026-05-12T09:15:00.000Z",
    nombre_apellido: "Martín Rodríguez",
    dni: "37.192.839",
    tel_contacto: "11 5678-9012",
    email: "mrodriguez@hotmail.com",
    fecha_nacimiento: "1993-08-25",
    residencia: "Morón (GBA Oeste)",
    exp_seg_privada: "1 a 3 años",
    curso_habilitante_vigente: "Sí",
    dispon_horaria: "Turno Nocturno",
    puesto_postulado: "Vigilador General",
    url_cv: "",
    credencial_vigente: "No",
    notas: "Curso habilitante al día. Debe regularizar la credencial antes del ingreso."
  },
  {
    id_postulante: 3,
    fecha_registro: "2026-05-15T11:45:00.000Z",
    nombre_apellido: "Laura Elena Benítez",
    dni: "39.021.847",
    tel_contacto: "11 6789-0123",
    email: "laura.benitez@outlook.com",
    fecha_nacimiento: "1995-11-03",
    residencia: "CABA (Palermo)",
    exp_seg_privada: "Sin experiencia",
    curso_habilitante_vigente: "Sí",
    dispon_horaria: "Fines de semana y feriados",
    puesto_postulado: "Vigilador de Eventos",
    url_cv: "https://ejemplo-cv.pdf",
    credencial_vigente: "Sí",
    notas: "Joven con buena actitud, busca ingresar al rubro. Ideal para eventos deportivos o corporativos en CABA."
  },
  {
    id_postulante: 4,
    fecha_registro: "2026-05-18T16:00:00.000Z",
    nombre_apellido: "Alejandro Damián Silva",
    dni: "31.982.748",
    tel_contacto: "11 2345-6789",
    email: "asilva.seg@gmail.com",
    fecha_nacimiento: "1986-02-14",
    residencia: "Lanús (GBA Sur)",
    exp_seg_privada: "Más de 3 años",
    curso_habilitante_vigente: "No",
    dispon_horaria: "Full-time / Rotativa",
    puesto_postulado: "Supervisor de Seguridad",
    url_cv: "https://ejemplo-cv.pdf",
    credencial_vigente: "No",
    notas: "Ex cabo de la Policía de la Provincia de Bs As. Tiene personal a cargo en su historial. Requiere curso de ley actual."
  },
  {
    id_postulante: 5,
    fecha_registro: "2026-05-20T10:10:00.000Z",
    nombre_apellido: "Juan Pablo Castro",
    dni: "35.882.109",
    tel_contacto: "11 3456-7890",
    email: "jp.castro@live.com.ar",
    fecha_nacimiento: "1991-07-30",
    residencia: "San Martín (GBA Norte)",
    exp_seg_privada: "1 a 3 años",
    curso_habilitante_vigente: "Sí",
    dispon_horaria: "Turno Diurno",
    puesto_postulado: "Custodio Mercadería en Tránsito",
    url_cv: "",
    credencial_vigente: "Sí",
    notas: "Posee registro de conducir profesional LINTI vigente. Perfil apto para camiones o furgonetas de reparto de valor."
  },
  {
    id_postulante: 6,
    fecha_registro: "2026-05-21T08:22:00.000Z",
    nombre_apellido: "Sofía Inés Díaz",
    dni: "41.229.384",
    tel_contacto: "11 7890-1234",
    email: "sofidiaz@outlook.com",
    fecha_nacimiento: "1998-05-18",
    residencia: "CABA (Flores)",
    exp_seg_privada: "Menos de 1 año",
    curso_habilitante_vigente: "No",
    dispon_horaria: "Fines de semana y feriados",
    puesto_postulado: "Vigilador de Eventos",
    url_cv: "",
    credencial_vigente: "Sí",
    notas: "Disponibilidad los fines de semana. Habilitación de credencial vigente por traslado de otra empresa."
  },
  {
    id_postulante: 7,
    fecha_registro: "2026-05-22T15:30:00.000Z",
    nombre_apellido: "Christian Hernán Torres",
    dni: "33.109.847",
    tel_contacto: "11 8901-2345",
    email: "ctorres.seguridad@yahoo.com.ar",
    fecha_nacimiento: "1987-12-05",
    residencia: "Quilmes (GBA Sur)",
    exp_seg_privada: "Más de 3 años",
    curso_habilitante_vigente: "Sí",
    dispon_horaria: "Full-time / Rotativa",
    puesto_postulado: "Custodio Personal",
    url_cv: "https://ejemplo-cv.pdf",
    credencial_vigente: "Sí",
    notas: "Excelente perfil físico, ex infante de marina. Cuenta con portación de armas civil condicional (CLU vigente). Muy recomendable."
  },
  {
    id_postulante: 8,
    fecha_registro: "2026-05-23T11:15:00.000Z",
    nombre_apellido: "Diego Armando Luque",
    dni: "38.449.192",
    tel_contacto: "11 9012-3456",
    email: "diego.luque94@gmail.com",
    fecha_nacimiento: "1994-09-10",
    residencia: "Avellaneda (GBA Sur)",
    exp_seg_privada: "Menos de 1 año",
    curso_habilitante_vigente: "Sí",
    dispon_horaria: "Turno Nocturno",
    puesto_postulado: "Vigilador General",
    url_cv: "",
    credencial_vigente: "No",
    notes: "Estudios secundarios completos. Proactivo, buena modulación. Busca estabilidad laboral nocturna."
  },
  {
    id_postulante: 9,
    fecha_registro: "2026-05-24T14:40:00.000Z",
    nombre_apellido: "María Florencia Ortíz",
    dni: "42.109.284",
    tel_contacto: "11 1234-5678",
    email: "flor.ortiz@gmail.com",
    fecha_nacimiento: "1999-10-22",
    residencia: "CABA (Caballito)",
    exp_seg_privada: "Sin experiencia",
    curso_habilitante_vigente: "Sí",
    dispon_horaria: "Turno Diurno",
    puesto_postulado: "Vigilador General",
    url_cv: "https://ejemplo-cv.pdf",
    credencial_vigente: "Sí",
    notas: "Curso legal CABA realizado en Abril 2026. Buscando incorporarse en portería de edificio u oficinas comerciales."
  },
  {
    id_postulante: 10,
    fecha_registro: "2026-05-24T17:05:00.000Z",
    nombre_apellido: "Lucas Daniel Pereyra",
    dni: "36.992.834",
    tel_contacto: "11 2345-0987",
    email: "lpereyra@hotmail.com",
    fecha_nacimiento: "1992-06-15",
    residencia: "Morón (GBA Oeste)",
    exp_seg_privada: "1 a 3 años",
    curso_habilitante_vigente: "Sí",
    dispon_horaria: "Full-time / Rotativa",
    puesto_postulado: "Vigilador General",
    url_cv: "",
    credencial_vigente: "Sí",
    notas: "Todo en regla. Experiencia en control de acceso a hipermercados en zona oeste. Buena presencia."
  },
  {
    id_postulante: 11,
    fecha_registro: "2026-05-25T09:30:00.000Z",
    nombre_apellido: "Roberto Carlos Ayala",
    dni: "30.123.498",
    tel_contacto: "11 3456-9876",
    email: "ayala.roberto.seg@gmail.com",
    fecha_nacimiento: "1983-03-29",
    residencia: "San Justo (GBA Oeste)",
    exp_seg_privada: "Más de 3 años",
    curso_habilitante_vigente: "No",
    dispon_horaria: "Turno Nocturno",
    puesto_postulado: "Supervisor de Seguridad",
    url_cv: "https://ejemplo-cv.pdf",
    credencial_vigente: "No",
    notas: "10 años en el rubro, ex coordinador de ronderos. Requiere renovación del curso habilitante provincial."
  },
  {
    id_postulante: 12,
    fecha_registro: "2026-05-25T11:00:00.000Z",
    nombre_apellido: "Javier Omar Montes",
    dni: "35.092.184",
    tel_contacto: "11 4567-0987",
    email: "jmontes89@live.com",
    fecha_nacimiento: "1990-01-08",
    residencia: "Vicente López (GBA Norte)",
    exp_seg_privada: "1 a 3 años",
    curso_habilitante_vigente: "Sí",
    dispon_horaria: "Full-time / Rotativa",
    puesto_postulado: "Custodio Mercadería en Tránsito",
    url_cv: "",
    credencial_vigente: "Sí",
    notas: "Licencia de conducir profesional al día. Sin infracciones. Disponible de forma inmediata."
  },
  {
    id_postulante: 13,
    fecha_registro: "2026-05-26T15:20:00.000Z",
    nombre_apellido: "Gabriel Sosa",
    dni: "37.892.483",
    tel_contacto: "11 5678-0987",
    email: "gaby.sosa.vig@gmail.com",
    fecha_nacimiento: "1994-04-05",
    residencia: "Lanús (GBA Sur)",
    exp_seg_privada: "Menos de 1 año",
    curso_habilitante_vigente: "Sí",
    dispon_horaria: "Turno Nocturno",
    puesto_postulado: "Vigilador General",
    url_cv: "",
    credencial_vigente: "Sí",
    notas: "Habilitaciones al día. Buen perfil técnico, atento y responsable. Proactivo."
  },
  {
    id_postulante: 14,
    fecha_registro: "2026-05-26T17:10:00.000Z",
    nombre_apellido: "Hernán Martínez",
    dni: "32.887.334",
    tel_contacto: "11 6789-9876",
    email: "hmartinez.custodia@gmail.com",
    fecha_nacimiento: "1987-10-14",
    residencia: "San Martín (GBA Norte)",
    exp_seg_privada: "Más de 3 años",
    curso_habilitante_vigente: "Sí",
    dispon_horaria: "Full-time / Rotativa",
    puesto_postulado: "Custodio Personal",
    url_cv: "",
    credencial_vigente: "No",
    notas: "Ex gendarme retirado voluntariamente. Altamente capacitado en custodia VIP y manejo defensivo. Credencial en trámite."
  },
  {
    id_postulante: 15,
    fecha_registro: "2026-05-27T10:45:00.000Z",
    nombre_apellido: "Walter Ferreyra",
    dni: "36.472.918",
    tel_contacto: "11 7890-9876",
    email: "w.ferreyra@hotmail.com",
    fecha_nacimiento: "1991-12-12",
    residencia: "Avellaneda (GBA Sur)",
    exp_seg_privada: "1 a 3 años",
    curso_habilitante_vigente: "Sí",
    dispon_horaria: "Turno Diurno",
    puesto_postulado: "Vigilador General",
    url_cv: "https://ejemplo-cv.pdf",
    credencial_vigente: "Sí",
    notas: "Habilitación completa. Excelente historial, referencias verificadas del empleador anterior."
  }
];

// Connection Pool Holder
let dbPool = null;
let dbConnected = false;
let mode = 'Simulation'; // Default

// Dynamic load of mysql2
try {
  const mysql = require('mysql2/promise');
  console.log('Cargado módulo mysql2. Intentando conectar a la base de datos...');
  
  dbPool = mysql.createPool({
    host: dbConfig.host,
    port: dbConfig.port,
    user: dbConfig.user,
    password: dbConfig.password,
    database: dbConfig.database,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
  });

  // Verify connection & Auto-create Table on startup
  verifyAndSetupDatabase();
} catch (e) {
  if (e.code === 'MODULE_NOT_FOUND') {
    console.log('========================================================================');
    console.log('AVISO: Módulo "mysql2" no instalado.');
    console.log('La aplicación se está ejecutando en MODO SIMULACIÓN.');
    console.log('Para conectar a MySQL real, ejecuta en tu terminal: npm install mysql2');
    console.log('========================================================================');
  } else {
    console.error('Error al configurar el Pool de MySQL:', e.message);
  }
}

async function verifyAndSetupDatabase() {
  try {
    const conn = await dbPool.getConnection();
    console.log('Conexión con el servidor MySQL establecida con éxito.');
    
    // Create Table if not exists
    const createTableQuery = `
      CREATE TABLE IF NOT EXISTS postulantes (
        id_postulante INT AUTO_INCREMENT PRIMARY KEY,
        fecha_registro TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        nombre_apellido VARCHAR(250),
        dni VARCHAR(250),
        tel_contacto VARCHAR(250),
        email VARCHAR(250), 
        fecha_nacimiento DATE,
        residencia VARCHAR(250),
        exp_seg_privada VARCHAR(250),
        curso_habilitante_vigente VARCHAR(250),
        dispon_horaria VARCHAR(250),
        puesto_postulado VARCHAR(250),
        url_cv VARCHAR(250), 
        credencial_vigente VARCHAR(250),
        notas TEXT
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `;
    
    await conn.query(createTableQuery);
    console.log('Base de datos y Tabla "postulantes" validadas correctamente.');
    
    // Verify database count
    const [rows] = await conn.query('SELECT COUNT(*) as total FROM postulantes');
    console.log(`Tabla de postulantes activa. Registros encontrados: ${rows[0].total}`);
    
    // If table is completely empty, populate it with mock profiles so it's not blank on first run!
    if (rows[0].total === 0) {
      console.log('Inicializando tabla con postulantes de prueba...');
      for (const item of inMemoryDatabase) {
        await conn.query(`
          INSERT INTO postulantes (
            fecha_registro, nombre_apellido, dni, tel_contacto, email, fecha_nacimiento,
            residencia, exp_seg_privada, curso_habilitante_vigente, dispon_horaria,
            puesto_postulado, url_cv, credencial_vigente, notas
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
          new Date(item.fecha_registro), item.nombre_apellido, item.dni, item.tel_contacto, item.email, item.fecha_nacimiento,
          item.residencia, item.exp_seg_privada, item.curso_habilitante_vigente, item.dispon_horaria,
          item.puesto_postulado, item.url_cv, item.credencial_vigente, item.notas
        ]);
      }
      console.log('Postulantes de prueba insertados con éxito.');
    }
    
    conn.release();
    dbConnected = true;
    mode = 'MySQL';
  } catch (err) {
    console.error('========================================================================');
    console.error('ERROR DE CONEXIÓN A LA BASE DE DATOS:');
    console.error(err.message);
    console.error('La aplicación funcionará en MODO SIMULACIÓN (Almacenamiento temporal).');
    console.error('Verifique que su servidor MySQL esté encendido y los datos de db_config.js sean correctos.');
    console.error('========================================================================');
    dbConnected = false;
    mode = 'Simulation';
  }
}

// Body parser helper for POST/PUT requests
function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk.toString();
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (err) {
        reject(err);
      }
    });
  });
}

// Server Core Routing
const server = http.createServer(async (req, res) => {
  let urlPath = req.url.split('?')[0]; // Remove query params
  
  // ==========================================
  // API ROUTING SECTION
  // ==========================================
  
  // 1. GET /api/status -> Connection state
  if (urlPath === '/api/status' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ connected: dbConnected, mode: mode, database: dbConfig.database }));
    return;
  }
  
  // 2. GET /api/applicants -> Fetch rows
  if (urlPath === '/api/applicants' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    if (dbConnected) {
      try {
        const [rows] = await dbPool.query('SELECT * FROM postulantes ORDER BY fecha_registro DESC');
        res.end(JSON.stringify(rows));
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: true, message: err.message }));
      }
    } else {
      // Return server in-memory mock data
      res.end(JSON.stringify(inMemoryDatabase));
    }
    return;
  }
  
  // 3. POST /api/applicants -> Insert applicant
  if (urlPath === '/api/applicants' && req.method === 'POST') {
    try {
      const data = await readBody(req);
      
      if (dbConnected) {
        const query = `
          INSERT INTO postulantes (
            nombre_apellido, dni, tel_contacto, email, fecha_nacimiento,
            residencia, exp_seg_privada, curso_habilitante_vigente,
            dispon_horaria, puesto_postulado, url_cv, credencial_vigente, notas
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `;
        const params = [
          data.nombre_apellido, data.dni, data.tel_contacto, data.email, data.fecha_nacimiento,
          data.residencia, data.exp_seg_privada, data.curso_habilitante_vigente,
          data.dispon_horaria, data.puesto_postulado, data.url_cv, data.credencial_vigente, data.notas || ""
        ];
        
        const [result] = await dbPool.query(query, params);
        res.writeHead(201, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ success: true, id_postulante: result.insertId, data }));
      } else {
        // Add to in-memory array
        const newId = inMemoryDatabase.reduce((max, app) => Math.max(max, app.id_postulante), 0) + 1;
        const newApplicant = {
          id_postulante: newId,
          fecha_registro: new Date().toISOString(),
          ...data
        };
        inMemoryDatabase.push(newApplicant);
        res.writeHead(201, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ success: true, id_postulante: newId, data: newApplicant }));
      }
    } catch (err) {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: true, message: 'Invalid payload: ' + err.message }));
    }
    return;
  }
  
  // 4. PUT /api/applicants/:id/notes -> Update notes
  if (urlPath.startsWith('/api/applicants/') && urlPath.endsWith('/notes') && req.method === 'PUT') {
    const parts = urlPath.split('/');
    const id = parseInt(parts[3]);
    
    if (isNaN(id)) {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: true, message: 'ID de postulante inválido' }));
      return;
    }
    
    try {
      const data = await readBody(req);
      const notes = data.notas || "";
      
      if (dbConnected) {
        await dbPool.query('UPDATE postulantes SET notas = ? WHERE id_postulante = ?', [notes, id]);
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ success: true }));
      } else {
        const index = inMemoryDatabase.findIndex(app => app.id_postulante === id);
        if (index !== -1) {
          inMemoryDatabase[index].notas = notes;
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ success: true }));
        } else {
          res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ error: true, message: 'Postulante no encontrado' }));
        }
      }
    } catch (err) {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: true, message: 'Fallo al actualizar notas: ' + err.message }));
    }
    return;
  }

  // ==========================================
  // STATIC FILES SERVING SECTION
  // ==========================================
  
  // Resolve filepath
  let filePath = path.join(__dirname, urlPath === '/' ? 'index.html' : urlPath);
  
  // Prevent directory traversal
  if (!filePath.startsWith(__dirname)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Acceso denegado');
    return;
  }
  
  const ext = path.extname(filePath);
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  
  fs.readFile(filePath, (error, content) => {
    if (error) {
      if (error.code === 'ENOENT') {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('404 Archivo no encontrado');
      } else {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end(`Error del servidor: ${error.code}`);
      }
    } else {
      res.writeHead(200, { 'Content-Type': contentType });
      res.end(content, 'utf-8');
    }
  });
});

server.listen(PORT, () => {
  console.log(`Servidor ejecutándose en http://localhost:${PORT}/`);
});
