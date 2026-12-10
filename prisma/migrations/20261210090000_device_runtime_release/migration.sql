-- Last version and platform each device reported (expendedora-viggo#1).
ALTER TABLE "modulo_device_runtimes" ADD COLUMN "release_version" TEXT NOT NULL DEFAULT '';
ALTER TABLE "modulo_device_runtimes" ADD COLUMN "release_platform" TEXT NOT NULL DEFAULT '';
