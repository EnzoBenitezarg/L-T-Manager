-- Fase 5: notificaciones in-app

CREATE TABLE "Notificacion" (
    "id" SERIAL NOT NULL,
    "negocioId" INTEGER NOT NULL,
    "usuarioId" INTEGER,
    "tipo" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "cuerpo" TEXT,
    "leida" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notificacion_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Notificacion_negocioId_leida_createdAt_idx" ON "Notificacion"("negocioId", "leida", "createdAt");

ALTER TABLE "Notificacion" ADD CONSTRAINT "Notificacion_negocioId_fkey" FOREIGN KEY ("negocioId") REFERENCES "Negocio"("id") ON DELETE CASCADE ON UPDATE CASCADE;
