This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Formulario de contacto

La landing v1c envía los mensajes por correo con [Resend](https://resend.com). Para que funcione hay que definir estas variables en `.env.local` (y en el hosting):

| Variable | Qué es |
| --- | --- |
| `RESEND_API_KEY` | Clave de la cuenta de Resend |
| `CONTACT_TO` | Casilla que recibe las consultas |
| `CONTACT_FROM` | Remitente, con un dominio verificado en Resend. Por ejemplo `Itera Software <web@iterasoftware.com>` |

Sin esas variables, en desarrollo el formulario funciona en modo de prueba (no envía nada) y en producción muestra un error con el correo de contacto.

## Panel

`/panel` es la parte privada de la web. Se entra con correo y contraseña ([Firebase](https://firebase.google.com) Authentication) y los datos se guardan en Firestore. Hoy tiene una sección, el tablero de tareas en `/panel/tablero`.

El proyecto de Firebase es [`iterasoftware`](https://console.firebase.google.com/project/iterasoftware/overview), con la base en San Pablo.

Variables para `.env.local` (y para el hosting). Se ven con `firebase apps:sdkconfig WEB` y no son secretas: lo que protege los datos son las reglas.

| Variable | Campo en Firebase |
| --- | --- |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | `apiKey` |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | `authDomain` |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | `projectId` |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | `appId` |

Quedan fijas al compilar: si cambian, hay que volver a publicar la web. Sin ellas, en desarrollo el panel funciona en modo de prueba (con datos de ejemplo, no guarda nada) y en producción avisa que no está configurado.

### Reglas de acceso

Están en `firestore.rules`. Cada vez que cambian hay que publicarlas:

```bash
firebase deploy --only firestore
```

### Dar o quitar acceso

No hay pantalla de registro. Para sumar a alguien, desde la consola de Firebase:

1. En Authentication > Usuarios, agregar el usuario con su correo y una contraseña, y copiar su UID.
2. En Firestore Database, crear en la colección `members` un documento cuyo ID sea ese UID, con el campo de texto `name` (el nombre que se ve en el panel).

Tener cuenta sin ese documento no alcanza para entrar. Para quitar el acceso se borra el documento.

### Agregar una sección

1. Sumarla en `src/lib/panel-sections.ts`.
2. Crear su página en `src/app/panel/`.
3. Habilitar sus datos en `firestore.rules` y publicar las reglas.
