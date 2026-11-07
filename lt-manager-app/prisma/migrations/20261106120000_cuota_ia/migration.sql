-- Cuota mensual de consultas al asistente (Tarea 7)
ALTER TABLE "Usuario" ADD COLUMN "iaConsultasMes" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Usuario" ADD COLUMN "iaMes" TEXT;
