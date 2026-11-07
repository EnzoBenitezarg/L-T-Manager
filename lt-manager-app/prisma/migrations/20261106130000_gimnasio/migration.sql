-- Fase 2: socios, membresías y clases (gimnasio)

-- Socio = Cliente con estado propio (no se duplica la entidad)
ALTER TABLE "Cliente" ADD COLUMN "estadoSocio" TEXT;
ALTER TABLE "Cliente" ADD COLUMN "fechaIngreso" TIMESTAMP(3);

-- Membresías por período
CREATE TABLE "Membresia" (
    "id" SERIAL NOT NULL,
    "negocioId" INTEGER NOT NULL,
    "clienteId" INTEGER NOT NULL,
    "servicioId" INTEGER,
    "periodo" TEXT NOT NULL,
    "inicio" TIMESTAMP(3) NOT NULL,
    "vence" TIMESTAMP(3) NOT NULL,
    "estado" TEXT NOT NULL DEFAULT 'ACTIVA',
    "pagoId" INTEGER,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Membresia_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Membresia_clienteId_periodo_key" ON "Membresia"("clienteId", "periodo");
CREATE INDEX "Membresia_negocioId_vence_idx" ON "Membresia"("negocioId", "vence");
CREATE INDEX "Membresia_negocioId_periodo_idx" ON "Membresia"("negocioId", "periodo");

ALTER TABLE "Membresia" ADD CONSTRAINT "Membresia_negocioId_fkey" FOREIGN KEY ("negocioId") REFERENCES "Negocio"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Membresia" ADD CONSTRAINT "Membresia_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "Cliente"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Membresia" ADD CONSTRAINT "Membresia_servicioId_fkey" FOREIGN KEY ("servicioId") REFERENCES "Servicio"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Clases (plantilla semanal)
CREATE TABLE "Clase" (
    "id" SERIAL NOT NULL,
    "negocioId" INTEGER NOT NULL,
    "nombre" TEXT NOT NULL,
    "diaSemana" INTEGER NOT NULL,
    "hora" TEXT NOT NULL,
    "duracion" INTEGER NOT NULL DEFAULT 60,
    "cupo" INTEGER NOT NULL DEFAULT 10,
    "profesionalId" INTEGER,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Clase_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Clase_negocioId_diaSemana_idx" ON "Clase"("negocioId", "diaSemana");

ALTER TABLE "Clase" ADD CONSTRAINT "Clase_negocioId_fkey" FOREIGN KEY ("negocioId") REFERENCES "Negocio"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Inscripciones a una clase en una fecha
CREATE TABLE "InscripcionClase" (
    "id" SERIAL NOT NULL,
    "claseId" INTEGER NOT NULL,
    "clienteId" INTEGER NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL,
    "estado" TEXT NOT NULL DEFAULT 'RESERVADA',
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InscripcionClase_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "InscripcionClase_claseId_clienteId_fecha_key" ON "InscripcionClase"("claseId", "clienteId", "fecha");
CREATE INDEX "InscripcionClase_claseId_fecha_idx" ON "InscripcionClase"("claseId", "fecha");

ALTER TABLE "InscripcionClase" ADD CONSTRAINT "InscripcionClase_claseId_fkey" FOREIGN KEY ("claseId") REFERENCES "Clase"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "InscripcionClase" ADD CONSTRAINT "InscripcionClase_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "Cliente"("id") ON DELETE CASCADE ON UPDATE CASCADE;
