CREATE TABLE "Preset" (
 "id" SERIAL PRIMARY KEY,
 "name" VARCHAR(80) NOT NULL,
 "axis" TEXT NOT NULL CHECK ("axis" IN ('axial','coronal','sagittal')),
 "index" INTEGER NOT NULL CHECK ("index" BETWEEN 0 AND 32)
);
