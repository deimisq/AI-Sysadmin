# Windows 0.11

- El panel de actualizaciones deja de mostrar el aviso de repositorio privado y el formulario para guardar un token GitHub, dado que las versiones del proyecto son públicas.

- Limpieza de pantallas de prueba y rutas antiguas no alcanzables desde las entradas del cliente. Se conservan las vistas actuales de ayuda y administración, el backend empresarial y la web independiente. El dashboard abre conexiones mediante el gestor de pestañas vigente. Se retiran esquemas generados huérfanos y el script de migración V2 ya completada.

- Cierre de pestañas de conexión con el botón central del ratón, sin activar primero las pestañas inactivas. La terminal SSH copia el texto seleccionado y pega el portapapeles con clic derecho mediante xterm, respetando el modo de pegado del servidor. Los fallos de acceso al portapapeles se notifican y los eventos se retiran al cerrar la terminal.
- La terminal SSH avisa cuando la sesión termina o se pierde la conexión (evento `PTY_CLOSED` desde la app nativa) y ofrece **Reconectar**. Los textos de error de la terminal, del panel de IA y de los ajustes de IA local están traducidos, y los confirmar de Administración y del cambio de espacio usan el diálogo de la app en lugar de `window.confirm`. La terminal admite alturas menores (200 px) y el texto de 9–10 px pasa a 11 px.
- La terminal SSH queda enfocada al abrir o activar su pestaña. El menú contextual de cada pestaña permite reiniciar o reconectar su sesión, limpiar la terminal SSH y cerrar esa pestaña; en RDP se ofrecen las acciones aplicables a la sesión.

- Unificación del español neutro en ayuda integrada, interfaz, mensajes de Windows, instalador y documentación. Catálogos de traducción sincronizados y pauta permanente de redacción; el acompañante recibe la indicación explícita de evitar voseo y regionalismos.

- Ayuda integrada reorganizada en 13 guías por tareas, con contenido completo en español e inglés, búsqueda sin distinción de tildes, estados sin resultados y guías relacionadas. Se corrigen instrucciones heredadas y se documentan los límites reales de SSH/RDP, proveedores y modelos, permisos, contexto, limpieza del chat, respaldos, preferencias y actualizaciones. Se distinguen funciones locales de las que requieren backend empresarial.

- Corrección del bloqueo en «Preparándose para instalar»: se sustituye el escaneo masivo de Restart Manager por un cierre normal acotado a procesos de la propia instalación. Si una instancia no termina en 20 segundos, se informa el error antes de modificar archivos, sin forzar su salida. Se excluyen del escaneo también las ejecuciones iniciadas por clientes antiguos con `/CLOSEAPPLICATIONS`.

- Instalación en una ruta fija `AI Sysadmin Agent/AiSysadmin.exe`, sustituyendo los archivos en cada actualización y retirando carpetas legacy `versions` y assets antiguos. La migración inicial requiere ejecutar el nuevo instalador con la app cerrada porque el actualizador anterior espera directorios por versión. Las actualizaciones siguientes se preparan con la app abierta y reemplazan archivos solo después de aprobar el reinicio; el auxiliar verifica de nuevo el instalador y no reinicia Windows.

- El instalador actualiza los accesos anclados a la barra de tareas que apuntan a versiones anteriores de esa misma instalación. Evita reabrir una versión antigua tras actualizar, que puede no incluir la persistencia de ventana, carpetas y paneles. No crea anclajes ni cambia accesos de otras instalaciones.

- Persistencia de presentación: tamaño normal y estado maximizado de la ventana principal, visibilidad del explorador, acompañante IA y panel inferior, y expansión de carpetas, subcarpetas y grupos por usuario/espacio de trabajo. La búsqueda no altera la expansión guardada. No se restauran sesiones remotas ni se guardan credenciales en estas preferencias.

- Explorador de conexiones: el clic derecho en carpetas y conexiones abre su menú de opciones, y las conexiones se pueden arrastrar entre carpetas (o al área vacía para volver al grupo original) con la misma persistencia de carpetas locales del menú.
- Ayuda incorpora un acceso a GitHub Sponsors de @deimisq en el navegador predeterminado, con textos en español e inglés. Los aportes son voluntarios y no se solicitan datos de pago en la app.

- Distribución con inventario y avisos originales de dependencias npm, además de NuGet y .NET. El empaquetado rechaza dependencias de producción sin avisos revisados. Los ejemplos de campos de clave privada no contienen cabeceras PEM para evitar falsos positivos del escáner de los paquetes.

- Selección explícita de español e inglés en el instalador; la elección se guarda para la interfaz y los diálogos nativos. Catálogos compartidos para controles, permisos, copias, ajustes y mensajes con parámetros; no se traduce la salida del servidor ni el contenido del usuario.
- Actualización de dependencias de interfaz para corregir avisos conocidos. Revisión automática de secretos y dependencias en CI, además de las pruebas de distribución. La interfaz web independiente migra a Next.js 16/React 19 y requiere Node.js 22.
- El backend independiente sustituye python-jose por PyJWT y valida sujeto y caducidad obligatorios. Las sesiones antiguas sin esos campos deberán iniciar sesión nuevamente. El almacén y las credenciales locales de Windows no cambian.

- Mantenimiento de seguridad del repositorio: retirada de secretos históricos y configuraciones reales de entorno; no modifica credenciales guardadas en la app ni revoca claves de proveedores. Los clones antiguos requieren reemplazo tras la reescritura.

- Código original bajo Apache 2.0; distribución acompañada de LICENSE, NOTICE y avisos de terceros. Ayuda incorpora el acceso al sitio oficial de Sentra IT para apoyo voluntario, sin pagos integrados ni funciones condicionadas a donar. La publicación pública del repositorio sigue pendiente de sanear secretos históricos.

- Versiones cortas `0.11.N`, con `N` igual al número de ejecución del workflow Windows. Rama y commit se muestran por separado. La versión base de desarrollo es `0.11.0`.
- Versión visible en la barra inferior y sección Ayuda con información de producto, instalación, sistema, runtime, arquitectura, repositorio, commit y ubicación de datos.
- Comprobación de versiones al abrir y búsqueda manual en Ayuda. Las descargas e instalaciones requieren aprobaciones nativas independientes. El instalador se ejecuta desde la app, sin abrirlo manualmente.
- Verificación de tamaño y SHA256 contra el digest del asset publicado por GitHub. No se instalan versiones antiguas, prereleases de otras ramas ni archivos sin hash válido.
- Preparación de la instalación conservando datos. El reinicio aprobado cierra las sesiones SSH/RDP, reemplaza los archivos de la ruta fija y abre la nueva versión si la instalación finaliza correctamente.
- Antes de reemplazar archivos, el actualizador conserva una copia temporal de la instalación fuera de su ruta. Si la actualización no termina o la versión nueva no inicia, intenta restaurar y abrir la versión anterior; si no puede hacerlo, conserva la copia y muestra dónde recuperarla.
- El repositorio público no requiere token para consultar releases; la app conserva la opción de token DPAPI para entornos privados. No se reutiliza la API key de IA ni se incluye el token en backups.
- Solo las instalaciones registradas permiten actualizarse en la app. El modo portable y de desarrollo permite consultar información y versiones, pero no sustituye una instalación registrada.
- Cada consulta IA local muestra una vista previa del perfil, pregunta, evidencia, conversación y contexto terminal antes de enviarlos. El historial y el registro terminal se pueden excluir por separado; si el contexto cambia desde la revisión, el envío se bloquea.
- La vista previa del contexto IA muestra la sesión SSH y avisa localmente de posibles secretos (claves privadas, AWS, GitHub, Bearer, JWT, asignaciones `password=`/`token=`) con categoría, línea y valor enmascarado; es aproximada, no bloquea el envío y no es una garantía. Los ajustes de contexto muestran el almacenamiento usado por los diarios y la retención de 30 días.
- Los diarios terminales cerrados vencen tras 30 días; los activos o que no puedan verificarse como cerrados se conservan. Conversaciones y auditorías de tareas no se borran por esa política.
- El explorador de conexiones conserva favoritos y accesos recientes, e importa SSH config con vista previa. No ejecuta directivas ni abre conexiones; no copia claves privadas o contraseñas y excluye bloques que dependen de ProxyCommand/ProxyJump.
- SFTP permite lotes secuenciales de hasta 100 archivos. Usa archivos temporales y, por defecto, no reemplaza nada. Permite elegir Cancelar (predeterminado), Omitir o Sobrescribir para destinos existentes, e informa los omitidos. También transfiere carpetas de forma recursiva dentro del mismo límite de 100 archivos, rechazando enlaces simbólicos. Reanudación y reintento siguen pendientes.

Compatibilidad: las versiones anteriores sin actualizador requieren instalar manualmente una primera versión `0.11.N`; desde ella se habilita este flujo. No se cambian formatos del inventario ni copias cifradas. Los binarios siguen sin firma de código; SHA256 verifica correspondencia con GitHub, no reemplaza una firma del publicador.

Validación: pruebas sintéticas de versiones, descarga, hash, protección de tokens y rollback; pruebas de contexto IA y SSH config, lotes SFTP en laboratorio aislado y prueba de instalador con AppId y aplicación ficticios. El acceso a releases privados puede requerir configurar el token en el equipo de destino.

- Nueva política de actualizaciones: casilla **Descargar actualizaciones automáticamente** (desactivada por defecto) que descarga y verifica en segundo plano; **Instalar actualización** pide una sola confirmación y reinicia la app; una actualización descargada se aplica al cerrar la app normalmente, sin reabrirla ni al apagar o cerrar sesión Windows. Tras actualizar, la app informa una vez el resultado (instalada, restaurada o fallida) mediante un marcador local. Se elimina la aprobación intermedia de «preparar instalación» y de «reiniciar».

- SFTP: al sobrescribir un archivo remoto, el original se aparta y se restaura si falla el cambio de nombre. Antes se eliminaba primero y un fallo en ese momento podía perderlo.
- El actualizador retira instaladores descargados con más de un día que quedaron sin aplicar, para no acumular espacio.
- El backend independiente solo permite que un superadministrador asigne el rol `superadmin` al crear, editar o invitar usuarios, valida los roles y rechaza invitaciones anteriores con ese rol emitidas por otros administradores. Un administrador de organización ya no puede modificar ni eliminar a un superadministrador. Conviene revisar los usuarios con rol `superadmin` en despliegues existentes.
- Actualización de dependencias de desarrollo de las interfaces (`semver`, `minimatch`) para corregir avisos de `npm audit`.

- SSH: si cambia la huella de un servidor conocido, la app muestra la guardada y la nueva y permite reemplazarla tras confirmarla; antes la conexión fallaba sin explicación ni forma de resolverlo. **Configuración → General** lista las huellas aceptadas y permite eliminarlas.
- SSH: admite claves privadas con frase de contraseña y servidores con autenticación interactiva (MFA). Los datos se piden en una ventana de la app y no se guardan. La lectura de carpetas SFTP mantiene su conexión abierta para no pedir un código por carpeta; cada transferencia usa una conexión propia y puede volver a pedirlo.
- SSH: las conexiones envían una señal cada 30 segundos para evitar cortes por inactividad. Si se pierde la red, la pestaña reintenta hasta cinco veces, conservando el texto de la terminal, y no repite comandos. No reintenta si la sesión recuperada vuelve a caer antes de un minuto, si el servidor rechaza el acceso o si hace falta responder una pregunta.
- La pestaña SSH ahora también avisa cuando la terminal remota termina con `exit`.
- Búsqueda en la terminal con Ctrl+F (Ctrl+Mayús+F dentro de vim, less y programas similares), sin alterar el portapapeles.
- Dependabot agrupa las actualizaciones menores y sus ramas ya no publican versiones preliminares.
