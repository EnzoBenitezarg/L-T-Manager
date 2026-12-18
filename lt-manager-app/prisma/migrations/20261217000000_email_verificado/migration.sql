-- Verificación de email
ALTER TABLE "Usuario" ADD COLUMN "emailVerificadoEn" TIMESTAMP(3);

-- Las cuentas que ya existen quedan verificadas: no se deja a nadie afuera.
UPDATE "Usuario" SET "emailVerificadoEn" = "creadoEn";
