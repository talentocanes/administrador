# Talento Canes — App unificada, lista para Vercel

Este proyecto contiene la aplicación **completa y unificada**: Escuela
(Alumnos, Clientes, Actividades, Vacunas, Tienda) + Operaciones Diarias +
Staff, con un solo login (Supabase Auth) y un solo menú.

## ⚠️ Antes de desplegar

Debes haber corrido, **en este orden**, en el SQL Editor de tu proyecto
de Supabase:
1. `talento-canes-modulo-operaciones.sql`
2. `talento-canes-staff.sql`
3. `talento-canes-escuela.sql`

Y haber creado el bucket público `fotos-colaboradores` en Supabase
Storage (para las fotos de los colaboradores en Staff).

Si además quieres que el Administrador pueda crear cuentas con
correo/contraseña directamente desde la app (en vez de que cada persona
se registre sola), despliega también la Edge Function
`crear-usuario-edge-function.ts` (instrucciones dentro del archivo).

## Cómo subirlo a Vercel

1. Entra a **vercel.com/drop** con tu cuenta de Vercel.
2. Arrastra esta carpeta completa (`talento-canes-vercel`).
3. Ponle un nombre al proyecto y presiona **Deploy**.

## Notas

- Las credenciales de Supabase (URL y anon key) ya están dentro del
  código (`App.jsx`), apuntando a tu proyecto `hytiilqzldtwflqnvohe`.
- Ya no se usa almacenamiento local/localStorage para nada — todos los
  datos (Escuela, Operaciones, Staff) viven en tu base de datos real de
  Supabase, compartidos entre todo tu equipo desde cualquier dispositivo.
