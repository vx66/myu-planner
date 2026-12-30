# Despliegue manual — Docker y Dokploy

Estos comandos son para que el propietario los ejecute. **No se ejecutó ningún despliegue.** El contenedor no se validó en este equipo porque Docker no está instalado.

## 1. Configuración

En una carpeta con el código y Docker/Compose instalados:

```powershell
Copy-Item .env.example .env
```

Edita `.env` fuera del repositorio versionado:

```dotenv
POSTGRES_USER=myu
POSTGRES_PASSWORD=REEMPLAZAR_POR_UN_SECRETO_LARGO
POSTGRES_DB=myu
DATABASE_URL=postgresql://myu:CONTRASENA_CODIFICADA_PARA_URL@db:5432/myu?schema=public
APP_URL=https://diario.tu-dominio.cl
SEED_USER1_USERNAME=moeriwuw
SEED_USER1_NAME=Myu
SEED_USER2_USERNAME=xergno
SEED_USER2_NAME=Xergno
```

`DATABASE_URL` debe usar **db** como hostname dentro de Compose. Si la contraseña contiene caracteres reservados, codifícala para URL. Para desarrollo fuera de Docker se usa `localhost` o el hostname real de PostgreSQL.

Las variables `SEED_USER1_PASSWORD` y `SEED_USER2_PASSWORD` se pasan solo al inicializador. No deben estar en el contenedor HTTP, en la imagen, en un commit ni en logs.

## 2. Construcción, migración e inicialización (PowerShell)

```powershell
docker compose config --quiet
docker compose build app migrate seed
docker compose up -d db
docker compose run --rm migrate

$env:SEED_USER1_PASSWORD = [System.Net.NetworkCredential]::new('', (Read-Host 'Contraseña inicial de Myu' -AsSecureString)).Password
$env:SEED_USER2_PASSWORD = [System.Net.NetworkCredential]::new('', (Read-Host 'Contraseña inicial de Xergno' -AsSecureString)).Password
docker compose --profile setup run --rm -e SEED_USER1_PASSWORD -e SEED_USER2_PASSWORD seed
Remove-Item Env:SEED_USER1_PASSWORD, Env:SEED_USER2_PASSWORD

docker compose up -d app
docker compose ps
docker compose logs --tail 50 app
```

En Bash, los prompts equivalentes son:

```bash
read -rsp 'Contraseña inicial de Myu: ' SEED_USER1_PASSWORD; export SEED_USER1_PASSWORD; echo
read -rsp 'Contraseña inicial de Xergno: ' SEED_USER2_PASSWORD; export SEED_USER2_PASSWORD; echo
docker compose --profile setup run --rm -e SEED_USER1_PASSWORD -e SEED_USER2_PASSWORD seed
unset SEED_USER1_PASSWORD SEED_USER2_PASSWORD
```

Para producción expón el sitio por HTTPS mediante tu reverse proxy. Compose publica el puerto 3000 solamente en loopback; PostgreSQL no tiene puerto público. En producción la cookie requiere HTTPS. No uses HTTP público para acceder ni cambies a cookies inseguras.

`APP_URL` debe coincidir exactamente con el origen que se abre en el navegador: protocolo, dominio y puerto. Una discrepancia causa el rechazo CSRF de las acciones. El proxy debe conservar la cabecera `Origin`. El rate limit se almacena en PostgreSQL y no confía en direcciones IP reenviadas.

## 3. Dokploy

### Archivo específico recomendado: `compose.dokploy.yaml`

Para una instalación nueva, selecciona **Compose Path `/compose.dokploy.yaml`**, rama `main`, tipo Docker Compose. Este archivo ejecuta `db → migrate → seed → app` automáticamente y expone el puerto 3000 únicamente a la red de contenedores. No utiliza las bases locales de `.local-data/`.

Configura en Environment de Dokploy:

```dotenv
POSTGRES_USER=myu
POSTGRES_DB=myu
POSTGRES_PASSWORD=REEMPLAZAR_POR_SECRETO_HEXADECIMAL
DATABASE_URL=postgresql://myu:MISMO_SECRETO_HEXADECIMAL@db:5432/myu?schema=public
APP_URL=https://diario.tu-dominio.cl
SEED_USER1_USERNAME=moeriwuw
SEED_USER1_NAME=Myu
SEED_USER1_PASSWORD=INTRODUCIR_CONTRASENA_INICIAL
SEED_USER2_USERNAME=xergno
SEED_USER2_NAME=Xergno
SEED_USER2_PASSWORD=INTRODUCIR_CONTRASENA_INICIAL
```

Las contraseñas de usuario deben tener al menos 12 caracteres y no superar 72 bytes. En PowerShell puedes generar la contraseña hexadecimal de PostgreSQL con `[Convert]::ToHexString([System.Security.Cryptography.RandomNumberGenerator]::GetBytes(32))`; pega el mismo valor en POSTGRES_PASSWORD y DATABASE_URL. No copies la URL de localhost ni su puerto 55432.

En Domains añade el dominio de `APP_URL`, servicio **app**, puerto **3000**, ruta `/`, HTTPS y certificado Let's Encrypt. Configura el registro DNS A hacia la IP del servidor. Dokploy añadirá la red del proxy al servicio al guardar el dominio; compruébalo en Preview Compose antes de desplegar. No es necesario publicar un puerto del host.

Pulsa Deploy. Comprueba los logs: `migrate` y `seed` deben terminar con código 0 y `app` quedar saludable. Después del primer arranque elimina de Environment los valores de SEED_USER1_PASSWORD y SEED_USER2_PASSWORD y vuelve a desplegar para retirar los secretos temporales de los contenedores de inicialización. El seed no cambia contraseñas de cuentas existentes.

La base de datos queda en el volumen PostgreSQL del proyecto. Cambiar POSTGRES_PASSWORD posteriormente no cambia la contraseña del usuario en un volumen ya inicializado; conserva el secreto o coordina una rotación real en PostgreSQL. Subir el código a GitHub no transfiere los datos de tu instalación local.

### Alternativa: archivo Compose general con inicialización manual

1. Crea un proyecto Compose apuntando al repositorio y al archivo `compose.yaml`.
2. Carga las variables anteriores como secretos del proyecto. Para el servicio `seed`, Dokploy debe suministrar un archivo `.env` no versionado o un override con `environment`; el archivo Compose de referencia usa `env_file: .env` para ese servicio opcional.
3. Construye y ejecuta `migrate`. Comprueba que termina correctamente.
4. Ejecuta una sola vez `seed` con las contraseñas iniciales como variables temporales; elimínalas después.
5. Configura el dominio HTTPS para el servicio **app**, puerto interno **3000**, y conecta el servicio a la red del proxy que administra Dokploy. No asignes dominio a `db`, `migrate` ni `seed`.
6. Arranca `app`, comprueba `/api/health` y entra con cada cuenta. Cambia las contraseñas desde el perfil.

La red `web` debe conectarse a la red real del proxy mediante el editor/override de Dokploy. Para un proxy que está en otro contenedor, no dependas de `127.0.0.1:3000`; usa la red Docker compartida y el puerto interno. La configuración exacta de red depende de tu instalación de Dokploy.

## 4. Actualizaciones

Primero crea y verifica un backup. Después:

```powershell
git pull --ff-only
docker compose build app migrate
docker compose run --rm migrate
docker compose up -d app
docker compose ps
```

No es necesario repetir el seed. No elimines el volumen `postgres_data`. Una reversión del código solo es segura si su esquema es compatible con las migraciones ya aplicadas.

## 5. Backup

Estos pasos crean el dump dentro del contenedor y luego lo copian, evitando corromper binarios por redirección de PowerShell:

```powershell
New-Item -ItemType Directory -Force backups | Out-Null
docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc -f /tmp/myu-backup.dump'
docker compose cp db:/tmp/myu-backup.dump ./backups/myu-backup.dump
docker compose exec -T db sh -c 'pg_restore --list /tmp/myu-backup.dump > /dev/null'
```

Conserva copias fechadas fuera del servidor y con acceso restringido. El dump contiene datos personales, hashes, sesiones y enlaces privados. Almacénalo en un volumen o repositorio de backup con cifrado y permisos adecuados. Programa backups en el servidor; la aplicación no instala tareas programadas por sí misma.

## 6. Restauración

**La restauración reemplaza datos.** Valida el backup en una base nueva antes de usarlo sobre una instalación existente. Para restaurar deliberadamente en la base de esta instalación:

```powershell
docker compose stop app
docker compose cp ./backups/myu-backup.dump db:/tmp/myu-restore.dump
docker compose exec -T db sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists --no-owner --exit-on-error /tmp/myu-restore.dump'
docker compose run --rm migrate
docker compose up -d app
```

Revisa los logs, el health check, el acceso de las dos cuentas y varios registros privados/compartidos. Después de restaurar, invalida las sesiones si el backup salió del entorno controlado.

## 7. Restablecimiento administrativo en Docker

```powershell
$env:RESET_USERNAME = Read-Host 'Usuario'
$env:RESET_PASSWORD = [System.Net.NetworkCredential]::new('', (Read-Host 'Nueva contraseña' -AsSecureString)).Password
docker compose --profile setup run --rm -e RESET_USERNAME -e RESET_PASSWORD seed npm run db:reset-password
Remove-Item Env:RESET_USERNAME, Env:RESET_PASSWORD
```

No pases contraseñas directamente como argumentos. No publiques `.env`, backups ni salidas de `docker compose config` con secretos interpolados.
