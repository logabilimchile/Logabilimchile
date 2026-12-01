// ===== Prueba de las reglas de la nube (firestore.rules) en el emulador oficial de Firestore =====
// Herramienta de taller: NO se publica y NO toca la nube real. Necesita Java 21 y, en una carpeta aparte,
//   npm i firebase-tools @firebase/rules-unit-testing@4 firebase@11
// Se corre desde esa carpeta (con un firebase.json que apunte a firestore.rules) así:
//   npx firebase emulators:exec --only firestore --project demo-credibarrio "node <ruta>/pruebas/reglas.prueba.js"
// (30-nov-2026, auditoría casos 1, 2 y 6)
"use strict";
const fs = require("fs"), path = require("path");
const { initializeTestEnvironment, assertSucceeds, assertFails } = require("@firebase/rules-unit-testing");
const { doc, getDoc, setDoc, updateDoc, deleteDoc } = require("firebase/firestore");

let ok = 0, mal = 0;
async function espera(nombre, debe, promesa) {
  try { await (debe ? assertSucceeds(promesa) : assertFails(promesa)); ok++; console.log("  ✓ " + nombre); }
  catch (e) { mal++; console.log("  ✗ " + nombre + "\n      " + String(e.message || e).split("\n")[0]); }
}

(async () => {
  const env = await initializeTestEnvironment({ projectId: "demo-credibarrio",
    firestore: { rules: fs.readFileSync(path.join(__dirname, "..", "firestore.rules"), "utf8"), host: "127.0.0.1", port: 8080 } });
  const sembrar = () => env.withSecurityRulesDisabled(async (c) => {
    const db = c.firestore();
    await setDoc(doc(db, "negocios/RNEG111111"), { nombre: "Uno", clave: { sal: "a", huella: "h1" }, dueno: { rut: "1-9", correo: "uno@x.cl" },
      cuentasEquipo: [{ id: "TR000001", clave: { sal: "b", huella: "h2" } }], pedidos: [] });
    await setDoc(doc(db, "negocios/RNEG222222"), { nombre: "Dos", clave: { sal: "a", huella: "h1" }, dueno: { rut: "1-9" } });
    await setDoc(doc(db, "clientes/C100001"), { nombre: "Ana", correo: "ana@x.cl", negocios: ["RNEG111111"], cuenta: { clave: { sal: "c", huella: "h3" } }, fichas: {} });
    await setDoc(doc(db, "clientes/C100002"), { nombre: "Beto", correo: "", negocios: ["RNEG111111"], fichas: {} });
    await setDoc(doc(db, "equipo/M1"), { nombre: "Asistente", correo: "a@x.cl", rol: "asistente", activo: true, permisos: { clientes: true }, clave: { sal: "d", huella: "h4" }, turnos: [] });
    await setDoc(doc(db, "recuperaciones/abc"), { tipo: "cliente", cuentaId: "C100001", usada: false });
  });
  await sembrar();
  const anon = env.unauthenticatedContext().firestore();
  const dueno = env.authenticatedContext("dueno-19", { negocio: "RNEG111111", negocios: ["RNEG111111", "RNEG222222"], rol: "dueno" }).firestore();
  const trab = env.authenticatedContext("tr-TR000001", { negocio: "RNEG111111", rol: "trabajador", trabajador: "TR000001" }).firestore();
  const otroNeg = env.authenticatedContext("dueno-2", { negocio: "RNEG999999", negocios: ["RNEG999999"], rol: "dueno" }).firestore();
  const cli = env.authenticatedContext("cli-C100001", { cliente: "C100001" }).firestore();
  const admin = env.authenticatedContext("admin", { admin: true }).firestore();
  const sopC = env.authenticatedContext("eq-M1", { equipo: "M1", pc: true, pn: false, pb: false }).firestore();
  const nueva = { sal: "z", huella: "robada" };

  console.log("\n1. Negocios: nadie sin credencial toca la clave, el dueño ni los trabajadores");
  await espera("sin credencial: leer un negocio (como hasta ahora)", true, getDoc(doc(anon, "negocios/RNEG111111")));
  await espera("sin credencial: cambiar la clave", false, updateDoc(doc(anon, "negocios/RNEG111111"), { clave: nueva }));
  await espera("sin credencial: cambiar el correo del dueño (para robar la recuperación)", false, updateDoc(doc(anon, "negocios/RNEG111111"), { "dueno.correo": "ladron@x.cl" }));
  await espera("sin credencial: agregar un trabajador con clave propia", false, updateDoc(doc(anon, "negocios/RNEG111111"), { cuentasEquipo: [{ id: "TR666666", clave: nueva }] }));
  await espera("sin credencial: dejar un pedido (lo que hace un cliente)", true, updateDoc(doc(anon, "negocios/RNEG111111"), { pedidos: [{ id: "PK-1" }] }));
  await espera("sin credencial: registrar un negocio nuevo", true, setDoc(doc(anon, "negocios/RNEG333333"), { nombre: "Tres", clave: nueva, dueno: { rut: "2-7" } }));
  await espera("otro negocio no cambia esta clave", false, updateDoc(doc(otroNeg, "negocios/RNEG111111"), { clave: nueva }));
  await espera("el dueño cambia su clave", true, updateDoc(doc(dueno, "negocios/RNEG111111"), { clave: nueva }));
  await espera("el dueño cambia la clave de su otro negocio (misma cuenta)", true, updateDoc(doc(dueno, "negocios/RNEG222222"), { clave: nueva }));
  await espera("el dueño agrega un trabajador", true, updateDoc(doc(dueno, "negocios/RNEG111111"), { cuentasEquipo: [{ id: "TR000002", clave: nueva }] }));
  await espera("el trabajador cambia su clave de trabajador", true, updateDoc(doc(trab, "negocios/RNEG111111"), { cuentasEquipo: [{ id: "TR000002", clave: { sal: "y", huella: "n" } }] }));
  await espera("el trabajador no cambia la clave del dueño", false, updateDoc(doc(trab, "negocios/RNEG111111"), { clave: { sal: "q", huella: "q" } }));
  await espera("sin credencial: borrar un negocio", false, deleteDoc(doc(anon, "negocios/RNEG222222")));

  console.log("\n2. Clientes");
  await espera("sin credencial: cambiar la clave de un cliente", false, updateDoc(doc(anon, "clientes/C100001"), { "cuenta.clave": nueva }));
  await espera("sin credencial: cambiar su correo", false, updateDoc(doc(anon, "clientes/C100001"), { correo: "ladron@x.cl" }));
  await espera("sin credencial: anotar una compra en su ficha (caja sin sesión)", true, updateDoc(doc(anon, "clientes/C100001"), { "fichas.RNEG111111": { monto: 1 } }));
  await espera("un cliente sin cuenta la activa al registrarse", true, updateDoc(doc(anon, "clientes/C100002"), { cuenta: { clave: nueva }, correo: "beto@x.cl" }));
  await espera("el cliente cambia su propia clave", true, updateDoc(doc(cli, "clientes/C100001"), { "cuenta.clave": nueva }));
  await espera("su negocio corrige su correo", true, updateDoc(doc(dueno, "clientes/C100001"), { correo: "ana2@x.cl" }));
  await espera("otro negocio no puede cambiar su correo", false, updateDoc(doc(otroNeg, "clientes/C100001"), { correo: "x@x.cl" }));
  await espera("Soporte con permiso sobre clientes lo puede corregir", true, updateDoc(doc(sopC, "clientes/C100001"), { correo: "ana3@x.cl" }));
  await espera("Soporte sin permiso sobre negocios no toca la clave de un negocio", false, updateDoc(doc(sopC, "negocios/RNEG111111"), { clave: { sal: "w", huella: "w" } }));
  await espera("el administrador puede todo", true, updateDoc(doc(admin, "negocios/RNEG111111"), { "dueno.correo": "uno@x.cl" }));

  console.log("\n3. Colecciones solo del servidor y equipo de Soporte");
  await espera("nadie lee «recuperaciones» desde el navegador", false, getDoc(doc(anon, "recuperaciones/abc")));
  await espera("nadie crea un código de recuperación desde el navegador", false, setDoc(doc(anon, "recuperaciones/falso"), { tipo: "negocio", cuentaId: "RNEG111111" }));
  await espera("ni siquiera con credencial de dueño", false, setDoc(doc(dueno, "recuperaciones/falso"), { tipo: "negocio", cuentaId: "RNEG111111" }));
  await espera("«correos» cerrada", false, setDoc(doc(anon, "correos/x"), { a: 1 }));
  await espera("sin credencial: cambiar la clave de un miembro del equipo", false, updateDoc(doc(anon, "equipo/M1"), { clave: nueva }));
  await espera("sin credencial: crear un miembro del equipo", false, setDoc(doc(anon, "equipo/M9"), { correo: "yo@x.cl", permisos: { negocios: true } }));
  await espera("el miembro anota su turno", true, updateDoc(doc(sopC, "equipo/M1"), { turnos: [{ inicio: 1 }] }));
  await espera("el miembro no se da más permisos", false, updateDoc(doc(sopC, "equipo/M1"), { permisos: { clientes: true, negocios: true } }));
  await espera("el administrador crea miembros", true, setDoc(doc(admin, "equipo/M2"), { correo: "b@x.cl", clave: nueva }));

  console.log("\n4. El resto sigue como antes");
  await espera("chats abiertos", true, setDoc(doc(anon, "chats/c1"), { texto: "hola" }));
  await espera("ventas activas (QR de la caja) abiertas", true, setDoc(doc(anon, "ventas_activas/v1"), { a: 1 }));
  await espera("partes de negocios abiertas", true, setDoc(doc(anon, "negocios_partes/RNEG111111_inventario"), { l: [] }));
  await espera("una colección desconocida sigue cerrada", false, setDoc(doc(anon, "otra/x"), { a: 1 }));

  await env.cleanup();
  console.log("\n" + (mal ? "✗ " + mal + " fallas, " : "✓ ") + ok + " comprobaciones correctas.");
  process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
