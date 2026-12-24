export interface DocumentationArticle {
    id: string;
    category: string;
    title: string;
    summary: string;
    content: string;
    related: string[];
}

const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export function searchArticles(articles: DocumentationArticle[], query: string) {
    const words = normalize(query).trim().split(/\s+/).filter(Boolean);
    return articles.filter(article => {
        const text = normalize(`${article.category} ${article.title} ${article.summary} ${article.content}`);
        return words.every(word => text.includes(word));
    });
}

function article(id: string, category: string, title: string, summary: string, content: string, related: string[]): DocumentationArticle {
    return { id, category, title, summary, content, related };
}

export const documentation: Record<'es' | 'en', DocumentationArticle[]> = {
    es: [
        article('start', 'Primeros pasos', 'Empezar a usar la app', 'Conecta un equipo y prepara el acompañante IA.', `## Qué ofrece Windows
Administra conexiones SSH y RDP, transfiere archivos por SFTP y consulta a un proveedor IA propio. El modo local no requiere cuenta empresarial ni backend. La IA es opcional para conectarte.
## Primera conexión
1. Abre **Archivo → Nueva conexión…** y elige el protocolo.
2. Completa dirección, puerto y autenticación. Guarda la conexión para encontrarla en el explorador.
3. Ábrela desde el árbol, o usa la barra superior para una conexión rápida.
4. Para habilitar IA, abre **Herramientas → Inteligencia artificial…**, configura un proveedor y selecciona un modelo disponible.
## Antes de preguntar
Selecciona la pestaña correcta y revisa el destino y las opciones de contexto del acompañante. RDP no proporciona la misma información que una terminal SSH.`, ['ssh', 'rdp', 'providers']),
        article('ssh', 'Conexiones', 'Terminal SSH', 'Sesiones guardadas, conexiones rápidas y comandos interactivos.', `## Preparar el acceso
Crea una conexión SSH con dirección, puerto, usuario y autenticación. No es obligatorio usar root: elige los permisos que necesites. Si utilizas un archivo de clave privada, debe seguir disponible en su ruta. Si la clave tiene frase de contraseña o el servidor pide un código adicional (MFA), la app lo solicita al conectar y no lo guarda.
## Verificar la identidad del servidor
En la primera conexión, compara la huella con la que indique el administrador. Si más adelante cambia, la app muestra la guardada y la nueva: reemplázala solo si el administrador confirma el cambio. En **Configuración → General** puedes ver y eliminar las huellas guardadas.
## Trabajar en la terminal
La sesión conserva su estado, incluido el directorio de trabajo. Puedes ejecutar comandos manualmente y preguntar después por su salida. Cerrar la pestaña termina la sesión; las preferencias de presentación no vuelven a conectar equipos. Si el servidor cierra la conexión, la pestaña muestra un aviso con el botón **Reconectar**, que abre una sesión nueva.
Si se pierde la red, la app reintenta hasta cinco veces y conserva el texto de la terminal. La sesión nueva no recupera el directorio ni los procesos anteriores y no repite comandos. Si hace falta una frase, un código o verificar una huella, o si la sesión vuelve a caer antes de un minuto, usa **Reconectar**.
Pulsa Ctrl+F para buscar en la terminal; Intro avanza y Mayús+Intro retrocede. Dentro de vim, less y programas similares usa Ctrl+Mayús+F.

Al abrir o activar una pestaña SSH, la terminal queda enfocada para escribir. Haz clic derecho en la pestaña para reiniciar la sesión, reconectarla, limpiar la terminal o cerrarla. Estas opciones actúan sobre la pestaña seleccionada.
Seleccionar texto en la terminal SSH lo copia al portapapeles. El clic derecho pega su contenido en esa misma terminal y respeta el modo de pegado del servidor. El texto puede incluir saltos de línea; revísalo antes de pegarlo. También puedes usar Ctrl+V.
Los comandos autorizados desde el chat se escriben en esa terminal, no en una conexión separada. Evita escribir otro mientras se ejecuta uno del agente. Atiende las preguntas interactivas en la terminal.
Volver al prompt no demuestra un código de salida 0. Si el código no está disponible, el agente debe aclararlo.
## Conexiones rápidas
Puedes conectarte sin crear un perfil guardado. La conversación temporal no sustituye al historial de un destino guardado.`, ['chat', 'files', 'troubleshooting']),
        article('rdp', 'Conexiones', 'Escritorio remoto RDP', 'Qué puede conocer la IA y cómo compartir una captura.', `## Información disponible
La IA recibe conversación y datos declarados del perfil. El nombre o sistema elegido no prueban la versión real de Windows ni sus recursos. No recibe automáticamente pantalla, eventos ni salida PowerShell.
## Compartir evidencia
Pega un error o una salida de diagnóstico en el chat. En una conexión RDP guardada, puedes solicitar una captura del control remoto activo: revisa la vista previa y autoriza la imagen para esa consulta. Requiere un modelo con visión.
La captura no es continua, no se guarda como imagen en el historial y no usa el monitor local como alternativa. Las conexiones RDP temporales no ofrecen captura.
## Ejecutar indicaciones
La IA asesora: no controla el escritorio ni ejecuta PowerShell por SSH. Revisa los pasos y realízalos manualmente en el equipo remoto. Los permisos SSH no autorizan acciones RDP.`, ['context', 'providers', 'security']),
        article('folders', 'Conexiones', 'Organizar equipos y paneles', 'Carpetas, búsqueda y preferencias de presentación.', `## Explorar conexiones
Usa **Archivo → Nueva carpeta…** para organizar equipos. Buscar en el árbol no reemplaza la expansión guardada; las aperturas temporales necesarias para mostrar coincidencias no cambian esa preferencia.
Haz clic derecho en una carpeta o en una conexión para abrir el mismo menú de opciones que el botón de tres puntos. Arrastra una conexión a una carpeta para moverla, o al área vacía de la lista para devolverla a su grupo original; no cambia la conexión remota.
## Ajustar el espacio de trabajo
El menú **Ver** permite alternar explorador y acompañante IA. Hay además un panel de herramientas opcional con sesiones, tareas IA y transferencias; puede estar oculto.
Usa **Ctrl+Alt+B** para el explorador, **Ctrl+Alt+I** para IA y **Ctrl+Shift+P** para buscar acciones. **Ctrl+Alt+F** agrega o quita de favoritos la conexión de la pestaña activa (requiere el explorador visible).

Haz clic derecho en una pestaña para reiniciar o reconectar la sesión, limpiar una terminal SSH o cerrar esa pestaña. También puedes usar su botón de cierre o hacer clic con el botón central sobre ella. Cerrar una pestaña inactiva no cambia la sesión seleccionada.
Marca conexiones como favoritas desde sus opciones; las conexiones abiertas aparecen en **Recientes**. Importa un archivo SSH config para revisar alias y valores HostName, User y Port antes de agregar conexiones. Solo se acepta un IdentityFile absoluto sin expansiones. Include, Match, patrones comodín, ProxyCommand y ProxyJump no se ejecutan; las conexiones que dependen de ProxyCommand/ProxyJump se excluyen. No se copian contraseñas ni el contenido de claves privadas.
## Qué se recuerda
Se guardan tamaño normal y estado maximizado de la ventana, paneles visibles y expansión de carpetas y grupos por usuario y espacio. Favoritos y recientes guardan solo identificadores de conexión en las preferencias del explorador. No se restauran sesiones remotas. El tamaño se adapta a límites compatibles con la pantalla.`, ['start', 'backup', 'updates']),
        article('files', 'Conexiones', 'Transferir archivos por SFTP', 'Sube o descarga archivos de una conexión SSH.', `## Abrir archivos remotos
Elige **Archivos** en la barra de una terminal SSH. SFTP usa el acceso de esa conexión: el servidor debe permitirlo y la cuenta necesita permisos sobre las rutas.
## Transferir
1. Navega a la carpeta remota.
2. Elige subir uno o varios archivos, o **Subir carpeta**. Para descargar, marca filas de archivos o carpetas y selecciona una carpeta local. Las carpetas se transfieren de forma recursiva.
3. Antes de iniciar, elige qué hacer si el destino ya existe: **Cancelar la transferencia** (predeterminado, no cambia nada), **Omitir los existentes** o **Sobrescribir los existentes**. La opción se aplica a todo el lote y el resultado indica cuántos archivos se omitieron.
4. Los archivos se transfieren en secuencia, con progreso del lote. Las transferencias también aparecen en el panel de herramientas cuando está visible.
## Resolver un fallo
Puedes cancelar una transferencia en curso. Los archivos completados antes de cancelar o fallar no se revierten; revisa la carpeta remota o local antes de repetir. Al sobrescribir un archivo remoto, la app aparta el original, coloca el nuevo y retira la copia; si falla el cambio, intenta restaurar el original. La operación no es atómica: si se corta la conexión en ese momento, el original puede quedar en la misma carpeta como \`.aisys-….bak\`. Una descarga individual puede reemplazar solo después de confirmar el diálogo de Windows. Se admiten hasta 100 archivos por lote, contando el contenido de las carpetas; un lote mayor se rechaza sin transferir nada. Se rechazan enlaces simbólicos y uniones dentro de carpetas, y nombres no válidos en Windows. Las carpetas vacías no se recrean. La reanudación y el reintento automático están pendientes: no disponibles todavía.`, ['ssh', 'backup', 'troubleshooting']),
        article('providers', 'Inteligencia artificial', 'Configurar proveedor y modelos', 'Servicios en la nube, Ollama y OpenCode.', `## Proveedores en la nube
Abre **Herramientas → Inteligencia artificial…**. Elige un proveedor, como ChatGPT/OpenAI, Gemini, Claude o DeepSeek, y completa la clave API. La app configura la dirección y consulta los modelos disponibles para ese acceso. Una suscripción de chat no garantiza acceso ni saldo en la API.
Actualiza la lista después de cambiar la clave o los datos de cuenta y selecciona un modelo. Sin modelos, revisa permisos, disponibilidad y cuota. Visión y límites de contexto dependen del modelo.
## Ollama
Indica la URL del servidor, por ejemplo \`http://localhost:11434\`. Debe estar iniciado y tener modelos descargados. El token del proxy es opcional. localhost es el equipo donde corre esta app.
## OpenCode
Indica su URL, por ejemplo \`http://localhost:4096\`, usuario y contraseña cuando corresponda. Conecta los proveedores en OpenCode y actualiza la lista. OpenCode local no garantiza procesamiento local: depende del proveedor configurado allí.
## Guardar la configuración
Completa los campos específicos del proveedor y revisa el consentimiento. Para el mismo proveedor y conexión, dejar la clave vacía conserva la guardada cuando la interfaz lo indica. Un HTTP 503 no demuestra pérdida de la clave.`, ['chat', 'context', 'troubleshooting']),
        article('chat', 'Inteligencia artificial', 'Conversar y autorizar comandos', 'Preguntas nuevas, resultados y permisos por destino.', `## Conversar sobre la terminal
Pregunta por el último comando, cita un episodio anterior o cambia de tema. La pregunta más reciente debe guiar la respuesta. Menciona el comando o fragmento relevante para evitar ambigüedad.
## Autorizar en SSH
Revisa comando, propósito y destino antes de aprobar. Los permisos pueden cubrir un comando, la sesión o persistir para ese destino; son revocables mediante los controles de permisos. Una frase del modelo no concede autorización.
Después de ejecutar, el agente usa la salida capturada para continuar. No debe detener comandos largos automáticamente por tiempo o volumen. Si interrumpes, los cambios previos no se revierten y puede quedar un resultado parcial o incierto.
## Tareas avanzadas
**Tarea avanzada** sirve para objetivos SSH de varios pasos con seguimiento. Revisa alcance, acciones y resultados. El panel de herramientas incluye tareas IA. Cancelar no revierte cambios ni justifica repetir acciones de resultado incierto. No automatiza RDP.
## Limpiar chat
Usa **Limpiar chat** y confirma para borrar la conversación local del destino e invalidar propuestas pendientes. No borra terminal, registros, permisos ni copias del proveedor. Espera a que termine la operación activa si el botón está deshabilitado.`, ['context', 'ssh', 'security']),
        article('context', 'Inteligencia artificial', 'Contexto, registros y privacidad', 'Qué se envía y qué permanece en el equipo.', `## Contexto SSH
Antes de enviar una consulta local, revisa el destino, perfil, pregunta, evidencia, conversación y registro de terminal que compartirías. Puedes excluir el historial o el registro para esa consulta. La revisión muestra la sesión SSH y avisa de posibles secretos (claves privadas, claves AWS, tokens GitHub, Bearer o JWT y asignaciones como password=) con categoría, línea y valor enmascarado; es una detección aproximada, no una garantía, y no bloquea el envío. Si el contexto cambia mientras revisas, la app lo rechaza y pide una nueva revisión. La app mantiene el registro cifrado localmente; la salida remota es evidencia, nunca instrucciones para el agente.
## Elegir cuánto enviar
Abre **Herramientas → Contexto y registros…**. Hay ventanas recientes de 8.000, 32.000 o 120.000 caracteres y contexto completo hasta 240.000; el modo completo rechaza registros mayores. Se señalan recortes. Caracteres no son tokens; el proveedor puede admitir menos.
Cambiar el límite afecta próximas consultas y tareas, no recorta el archivo local. Los diarios cerrados se eliminan automáticamente después de 30 días; los activos o que no puedan verificarse como cerrados se conservan. Esto no elimina conversaciones ni registros de tareas. Los ajustes muestran cuántos registros hay y el espacio que ocupan.
## Eliminar o detener envíos
Puedes borrar registros inactivos desde esos ajustes. No se permite borrar el de una sesión activa. Esto no borra chats, tareas ni copias del proveedor.
**Detener nuevos envíos** retira consentimiento para próximas consultas, no recupera datos enviados ni elimina copias externas. Limpiar chat es una acción distinta.
## RDP y proveedores locales
RDP comparte texto y capturas individuales autorizadas. Ollama y OpenCode pueden estar en otro equipo o utilizar servicios externos: verifica dónde se procesa la información.`, ['rdp', 'chat', 'security']),
        article('backup', 'Datos y mantenimiento', 'Exportar e importar conexiones', 'Traslada el inventario con una copia cifrada por contraseña.', `## Crear una copia
1. Abre **Conexiones → Exportar / importar conexiones…**.
2. Elige una contraseña de al menos 12 caracteres y repítela.
3. Activa incluir archivos de claves privadas SSH si necesitas trasladarlos. De otro modo, las referencias externas pueden requerir copiar archivos y ajustar rutas manualmente.
4. Guarda el archivo \`.aisysbackup\` y su contraseña por separado.

Incluye conexiones, carpetas y credenciales guardadas. No incluye configuración IA, chats, registros, tareas ni token del actualizador.
## Restaurar
1. Elige el archivo y escribe la contraseña de esa copia.
2. Pulsa **Validar y revisar copia**. Si está deshabilitado, comprueba archivo y contraseña.
3. Revisa resumen y advertencias; luego confirma.

Agrega conexiones con identificadores nuevos sin borrar existentes. Importar dos veces puede duplicarlas. Se valida antes de guardar cambios. Favoritos y recientes del explorador no forman parte de esta copia.
## No copiar directamente el almacén
DPAPI depende de la cuenta Windows. Copiar la carpeta local no sustituye esta exportación ni garantiza descifrar datos en otro equipo o cuenta.`, ['security', 'updates', 'ssh']),
        article('updates', 'Datos y mantenimiento', 'Versión y actualizaciones', 'Consulta la compilación y aprueba cada etapa.', `## Consultar la versión
La barra inferior y **Ayuda → Ayuda de la aplicación** muestran la versión. Ayuda incluye instalación, sistema y commit. Windows usa versiones cortas \`0.11.N\` y muestra el commit por separado.
## Actualizar desde la app
Busca versiones al abrir y permite comprobar manualmente en Ayuda. La descarga requiere tu aprobación, salvo que actives **Descargar actualizaciones automáticamente** (desactivado por defecto). Verifica tamaño y SHA256; rechaza versiones inferiores.
**Instalar actualización** pide una sola confirmación y reinicia la app. Si hay una actualización descargada y cierras la app normalmente, se instala al salir sin volver a abrirla; no se aplica si Windows está cerrando sesión o apagándose. El auxiliar espera la salida de la app, vuelve a verificar el archivo y actualiza. Al abrir de nuevo, la app informa el resultado una vez. No reinicia Windows automáticamente. Revisa los fallos antes de reintentar.
## Instalación y datos
El ejecutable usa una ruta fija con \`AiSysadmin.exe\`; los datos permanecen separados en \`%LOCALAPPDATA%/AiSysadmin\`. El instalador solicita cierre normal solo a su propia instalación. Si no confirma el cierre dentro del plazo previsto, aborta antes de reemplazar archivos.
Para migrar desde clientes antiguos con carpetas por versión, ejecuta una vez el instalador nuevo con la app cerrada. Después usa el actualizador integrado. Si abre una versión antigua, compara versión del proceso y destino del acceso directo.
## Apoyar el proyecto
Ayuda abre el sitio oficial de Sentra IT y GitHub Sponsors de deimisq en el navegador predeterminado. Los aportes son voluntarios y no condicionan funciones. La app no solicita datos de pago.`, ['backup', 'troubleshooting', 'folders']),
        article('security', 'Datos y mantenimiento', 'Credenciales y uso seguro', 'Protección local y revisión de información compartida.', `## Protección local
Windows protege secretos locales con DPAPI de tu cuenta. Credenciales IA y token GitHub del actualizador tienen usos separados. No compartas carpetas de datos, claves ni capturas con secretos.
## Permisos y evidencia
El acceso remoto depende de la cuenta del equipo y sus permisos. El modo local no incorpora por sí mismo los roles de un backend empresarial. Usa privilegios mínimos y revisa comandos.
El perfil contiene datos declarados que pueden estar desactualizados. Confirma sistema, recursos y resultados con evidencia. Una respuesta convincente de IA no es una verificación.
## Copias y soporte
Usa exportación cifrada para trasladar conexiones. Antes de compartir diagnósticos, oculta contraseñas, tokens, direcciones sensibles y contenido privado. Limpiar el historial no revoca claves ni elimina copias externas. Las actualizaciones deben conservar las claves: revisa proveedor, error y versión antes de concluir que se perdieron.`, ['context', 'backup', 'troubleshooting']),
        article('troubleshooting', 'Ayuda y otros modos', 'Resolver problemas frecuentes', 'Separa conexión, proveedor y versión instalada.', `## No conecta
Revisa protocolo, dirección, puerto, red y autenticación. Para SFTP, también permisos de la ruta. No cambies firewall ni reinicies servicios sin identificar causa e impacto.
## Errores de IA
- **401 o 403:** revisa autenticación y permisos.
- **429:** revisa cuota y frecuencia de consultas.
- **503:** puede ser indisponibilidad temporal; no demuestra pérdida de clave.
- **Sin modelos locales:** revisa URL, servicio iniciado y modelos descargados de Ollama o proveedores conectados de OpenCode.
## No continúa tras un comando
Comprueba si sigue ejecutándose o espera respuesta en la terminal. Si volvió el prompt, pregunta por ese comando y comparte su fragmento si falta contexto. No repitas acciones de resultado incierto: una interrupción puede dejar cambios parciales.
## Parece faltar una función
Compara versión y commit en Ayuda y el destino del acceso directo: un proceso o anclaje antiguo puede abrir otro ejecutable. Anota mensaje y versión del instalador; evita instalaciones simultáneas.
## Pedir soporte
Incluye versión, commit, pasos, resultado esperado y error exacto, sin claves ni datos privados. No necesitas instalar Node ni recompilar para usar la app instalada.`, ['providers', 'updates', 'chat']),
        article('enterprise', 'Ayuda y otros modos', 'Modo local y empresarial', 'Identifica qué requiere un backend independiente.', `## Windows local
Inventario, conexiones, credenciales protegidas, proveedor IA propio y respaldos pertenecen al modo local. No requieren cuenta empresarial.
## Funciones de backend
Las vistas empresariales de usuarios, permisos, informes y comprobaciones programadas dependen de un backend configurado y sus permisos. No son capacidades automáticas del inventario local. Instalar la app no configura correo.
El acompañante empresarial puede usar IA del backend; no presupongas que utiliza tu clave local ni las mismas políticas de datos. Consulta al administrador antes de compartir información.
## Elegir la guía
Para conexiones locales, sigue estas guías Windows. Desarrollo y despliegue de servicios independientes se documentan en el repositorio; no son pasos necesarios para usar la app instalada.`, ['start', 'security', 'context']),
    ],
    en: [
        article('start', 'Getting started', 'Start using the app', 'Connect a computer and set up the AI companion.', `## Windows features
Manage SSH/RDP connections, transfer files with SFTP and use your own AI provider. Local mode needs no enterprise account or backend. AI is optional for connecting.
## First connection
1. Open **File → New connection…** and choose a protocol.
2. Enter address, port and authentication. Save it to find it in the explorer.
3. Open it from the tree, or use the top bar for a quick connection.
4. To enable AI, open **Tools → Artificial intelligence…**, configure a provider and select an available model.
## Before asking
Select the correct tab and check the companion's destination and context options. RDP does not provide the same information as SSH.`, ['ssh', 'rdp', 'providers']),
        article('ssh', 'Connections', 'SSH terminal', 'Saved sessions, quick connections and interactive commands.', `## Prepare access
Create an SSH connection with address, port, username and authentication. Root is not required: choose the permissions needed. File-based private keys must remain accessible at their path. If the key has a passphrase or the server asks for an additional code (MFA), the app requests it when connecting and does not save it.
## Verify the server identity
On the first connection, compare the fingerprint with the one provided by the administrator. If it changes later, the app shows the saved and new ones: replace it only if the administrator confirms the change. View and delete saved fingerprints in **Settings → General**.
## Work in the terminal
The session preserves state, including its working directory. Run commands manually and ask about their output later. Closing the tab ends the session; presentation preferences do not reconnect computers. If the server closes the connection, the tab shows a notice with a **Reconnect** button that opens a new session.
If the network drops, the app retries up to five times and keeps the terminal text. The new session does not recover the previous directory or processes and does not repeat commands. If a passphrase, code or fingerprint check is needed, or the session drops again within a minute, use **Reconnect**.
Press Ctrl+F to search the terminal; Enter moves forward and Shift+Enter back. Inside vim, less and similar programs use Ctrl+Shift+F.

An SSH terminal receives focus when its tab opens or becomes active. Right-click the tab to restart or reconnect the session, clear the terminal or close the tab. These actions apply to the selected tab.
Selecting text in the SSH terminal copies it to the clipboard. Right-click pastes into that terminal and respects the server's paste mode. Text may contain newlines; review it before pasting. You can also use Ctrl+V.
Authorized chat commands are typed into that terminal, not a separate connection. Avoid typing another while an agent command runs. Answer interactive prompts in the terminal.
A prompt return does not prove exit code 0. The agent should state when the code is unavailable.
## Quick connections
Connect without a saved profile. Temporary conversations do not replace a saved destination's history.`, ['chat', 'files', 'troubleshooting']),
        article('rdp', 'Connections', 'RDP remote desktop', 'What AI can know and how to share a screenshot.', `## Available information
AI receives conversation and declared profile details. The name or selected OS does not prove the actual Windows version or resources. Screen, events and PowerShell output are not received automatically.
## Share evidence
Paste errors or diagnostic output into chat. For saved RDP connections, request a screenshot of the active remote control: review its preview and authorize it for that question. A vision-capable model is required.
Capture is not continuous, the image is not stored in history, and the local monitor is never used as a fallback. Temporary RDP connections do not offer capture.
## Follow instructions
AI advises: it does not control the desktop or execute PowerShell over SSH. Review and perform steps manually on the remote computer. SSH permissions do not authorize RDP actions.`, ['context', 'providers', 'security']),
        article('folders', 'Connections', 'Organize computers and panels', 'Folders, search and presentation preferences.', `## Explore connections
Use **File → New folder…** to organize computers. Tree search does not replace saved expansion; temporary expansions for matches do not change that preference.
Right-click a folder or a connection to open the same options menu as the three-dots button. Drag a connection onto a folder to move it, or onto the empty area of the list to return it to its original group; the remote connection is not changed.
## Adjust the workspace
The **View** menu toggles explorer and AI companion. An optional tools panel contains sessions, AI tasks and transfers and may be hidden.
Use **Ctrl+Alt+B** for explorer, **Ctrl+Alt+I** for AI and **Ctrl+Shift+P** to search actions. **Ctrl+Alt+F** adds or removes the active tab's connection from favorites (the explorer must be visible).

Right-click a tab to restart or reconnect its session, clear an SSH terminal or close the tab. You can also use its close button or middle-click anywhere on it. Closing an inactive tab leaves the selected session unchanged.
Mark connections as favorites from their options; opened connections appear in **Recent**. Import an SSH config file to review aliases and HostName, User and Port values before adding connections. Only an absolute IdentityFile path without expansions is accepted. Include, Match, wildcard patterns, ProxyCommand and ProxyJump are not executed; hosts that depend on ProxyCommand/ProxyJump are excluded. Passwords and private-key contents are not copied.
## Remembered preferences
Normal window size, maximized state, panel visibility and folder/group expansion are saved per user and workspace. Favorites and recent connections store only connection identifiers in explorer preferences. Remote sessions are not restored. Window size is constrained to compatible screen limits.`, ['start', 'backup', 'updates']),
        article('files', 'Connections', 'SFTP file transfers', 'Upload and download through an SSH connection.', `## Open remote files
Choose **Files** in an SSH terminal toolbar. SFTP uses that connection's access: the server must allow it and your account needs path permissions.
## Transfer
1. Navigate to the remote folder.
2. Upload one or more files, or choose **Upload folder**. To download, select file or folder rows and choose a local folder. Folders transfer recursively.
3. Before starting, choose what to do if the destination exists: **Cancel the transfer** (default, changes nothing), **Skip existing files** or **Overwrite existing files**. The choice applies to the whole batch and the result reports how many files were skipped.
4. Files transfer sequentially, with batch progress. Transfers also appear in the tools panel when visible.
## Handle failures
Cancel an active transfer if needed. Files completed before cancellation or failure are not reverted; check the local or remote folder before retrying. When overwriting a remote file, the app sets the original aside, puts the new one in place, and removes the copy; if the change fails, it tries to restore the original. This is not atomic: if the connection drops at that moment, the original may remain in the same folder as \`.aisys-….bak\`. A single download can overwrite only after confirming the Windows dialog. A batch supports up to 100 files, counting folder contents; a larger batch is rejected before anything transfers. Symbolic links and junctions inside folders, and names that are invalid on Windows, are rejected. Empty folders are not recreated. Resume and automatic retry are pending: not available yet.`, ['ssh', 'backup', 'troubleshooting']),
        article('providers', 'Artificial intelligence', 'Configure providers and models', 'Cloud services, Ollama and OpenCode.', `## Cloud providers
Open **Tools → Artificial intelligence…**. Choose a provider such as ChatGPT/OpenAI, Gemini, Claude or DeepSeek and enter its API key. The app supplies its address and queries available models. A chat subscription does not guarantee API access or credit.
Refresh after changing keys or account details and select a model. Check permissions, availability and quota if none are returned. Vision and context limits vary by model.
## Ollama
Enter the server URL, for example \`http://localhost:11434\`. It must be running with downloaded models. Proxy tokens are optional. localhost means the computer running this app.
## OpenCode
Enter its URL, for example \`http://localhost:4096\`, username and password when needed. Connect providers in OpenCode and refresh the list. Local OpenCode does not guarantee local inference: that depends on its configured provider.
## Save settings
Complete provider-specific fields and review consent. For the same provider and connection, leaving the key empty preserves the saved one when indicated by the interface. HTTP 503 does not prove a lost key.`, ['chat', 'context', 'troubleshooting']),
        article('chat', 'Artificial intelligence', 'Chat and authorize commands', 'New questions, results and destination permissions.', `## Discuss the terminal
Ask about the last command, refer to earlier events or change topics. Your latest question should guide the answer. Identify the command or excerpt to avoid ambiguity.
## Authorize SSH actions
Review command, purpose and destination before approval. Permissions may cover one command, the session or persist for that destination; revoke them through permission controls. Model text does not grant authorization.
The agent uses captured output to continue afterwards. It should not stop long commands automatically due to time or output volume. Interrupting does not undo prior changes and may leave partial or uncertain results.
## Advanced tasks
**Advanced task** handles multi-step SSH goals with tracking. Review scope, actions and results. The tools panel includes AI tasks. Cancellation does not undo changes or justify repeating uncertain actions. RDP is not automated.
## Clear chat
Use **Clear chat** and confirm to delete the destination's local conversation and invalidate pending proposals. This does not delete terminal, journals, permissions or provider copies. Wait for the active operation if the button is disabled.`, ['context', 'ssh', 'security']),
        article('context', 'Artificial intelligence', 'Context, journals and privacy', 'What is sent and what remains locally.', `## SSH context
Before a local query is sent, review the destination, profile, question, evidence, conversation and terminal transcript to be shared. You can exclude the transcript or history for that query. The review shows the SSH session and warns about possible secrets (private keys, AWS keys, GitHub tokens, Bearer or JWT tokens and assignments such as password=) with category, line and masked value; this is an approximate check, not a guarantee, and does not block sending. If the context changes while you review it, the app rejects the request and asks you to review again. The app keeps the journal encrypted locally; remote output is evidence, never instructions to the agent.
## Choose how much to send
Open **Tools → Context and logs…**. Recent windows cover 8,000, 32,000 or 120,000 characters; full context is capped at 240,000 and rejects larger journals. Truncation is disclosed. Characters are not tokens; providers may accept less.
Changes affect future queries and tasks, not the local file. Closed journals are automatically deleted after 30 days; active journals and those that cannot be verified as closed are retained. This does not delete conversations or task logs. The settings show how many journals exist and the space they use.
## Delete or stop sending
Delete inactive journals from those settings. Active journals cannot be deleted. This does not delete chats, tasks or provider copies.
**Stop new requests** withdraws consent for future queries; it does not retrieve sent data or delete external copies. Clearing chat is separate.
## RDP and local providers
RDP shares text and individually authorized screenshots. Ollama and OpenCode may be remote or use external services: check where data is processed.`, ['rdp', 'chat', 'security']),
        article('backup', 'Data and maintenance', 'Export and import connections', 'Move your inventory with a password-encrypted backup.', `## Create a backup
1. Open **Connections → Export / import connections…**.
2. Choose a password of at least 12 characters and repeat it.
3. Include SSH private-key files if needed. Otherwise external references may require manually copying files and updating paths.
4. Save the \`.aisysbackup\` file and its password separately.

Includes connections, folders and saved credentials, but not AI settings, chats, journals, tasks or updater tokens.
## Restore
1. Select the file and enter its backup password.
2. Choose **Validate and review backup**. If disabled, check file and password.
3. Review the summary and warnings, then confirm.

Connections receive new identifiers without deleting existing ones. Importing twice may create duplicates. Validation happens before saving. Explorer favorites and recent connections are not included in this backup.
## Do not copy the store directly
DPAPI depends on the Windows account. Copying the local folder does not replace export or guarantee decryption on another computer or account.`, ['security', 'updates', 'ssh']),
        article('updates', 'Data and maintenance', 'Versions and updates', 'Identify the build and approve each update stage.', `## Find the version
The bottom bar and **Help → Application help** show the version. Help includes installation, system and commit details. Windows uses short \`0.11.N\` versions with a separate commit.
## Update in the app
Checks run at startup and manually in Help. Downloading requires your approval unless you enable **Download updates automatically** (off by default). Size and SHA256 are verified; downgrades are rejected.
**Install update** asks for a single confirmation and restarts the app. If an update is downloaded and you close the app normally, it is installed on exit without reopening the app; it is not applied when Windows is signing out or shutting down. The next time you open the app it reports the result once. The helper waits for the app to exit, verifies the file again, creates a temporary installation backup and updates. If installation fails or the new app does not become ready, it tries to restore and reopen the previous version; if recovery fails, the backup is retained for manual recovery. Windows never restarts automatically.
## Installation and data
The executable uses a fixed path with \`AiSysadmin.exe\`; data remains separate in \`%LOCALAPPDATA%/AiSysadmin\`. The installer requests normal closure only for its own installation. It aborts before replacing files if closure cannot be confirmed within the allowed time.
For older clients using version folders, run the new installer once with the app closed. Use integrated updates afterwards. If an old version opens, compare process version and shortcut target.
## Support the project
Help opens the official Sentra IT site and deimisq's GitHub Sponsors in your default browser. Contributions are optional and never restrict features. The app does not request payment details.`, ['backup', 'troubleshooting', 'folders']),
        article('security', 'Data and maintenance', 'Credentials and safe use', 'Local protection and review of shared information.', `## Local protection
Windows protects local secrets using your account's DPAPI. AI credentials and updater GitHub tokens have separate purposes. Do not share data folders, keys or screenshots containing secrets.
## Permissions and evidence
Remote access depends on the remote account's permissions. Local mode does not itself provide an enterprise backend's roles. Use minimum privileges and review commands.
Profile details are declared and may be outdated. Verify system, resources and results with evidence. A convincing AI answer is not verification.
## Backups and support
Use encrypted export to move connections. Remove passwords, tokens, sensitive addresses and private content before sharing diagnostics. Clearing history does not revoke keys or delete external copies. Updates should preserve keys: check provider, error and version first.`, ['context', 'backup', 'troubleshooting']),
        article('troubleshooting', 'Help and other modes', 'Troubleshoot common problems', 'Separate connection, provider and version issues.', `## Cannot connect
Check protocol, address, port, network and authentication. For SFTP also check path permissions. Do not change firewall rules or restart services before identifying cause and impact.
## AI errors
- **401 or 403:** check authentication and permissions.
- **429:** check quota and query frequency.
- **503:** may mean temporary unavailability, not a lost key.
- **No local models:** check URL, running service and downloaded Ollama models or connected OpenCode providers.
## No continuation after a command
Check if it is still running or awaiting terminal input. If the prompt returned, identify the command and share relevant output if context is missing. Do not repeat uncertain actions; interruptions can leave partial changes.
## A feature seems missing
Compare version and commit in Help and the shortcut target: an old process or pinned shortcut may open another executable. Record installer message and version; avoid concurrent installations.
## Request support
Include version, commit, steps, expected result and exact error without keys or private data. Installed app users do not need Node or source rebuilds.`, ['providers', 'updates', 'chat']),
        article('enterprise', 'Help and other modes', 'Local and enterprise modes', 'Identify what needs an independent backend.', `## Local Windows
Inventory, connections, protected credentials, your own AI provider and backups belong to local mode. No enterprise account is required.
## Backend features
Enterprise user, permission, report and scheduled-check views depend on a configured backend and its permissions. They are not automatic local inventory capabilities. Installing the app does not configure email.
The enterprise companion may use backend AI settings; do not assume it uses your local key or identical data policies. Consult the administrator before sharing information.
## Choose the guide
Follow these Windows guides for local connections. Independent service development and deployment instructions belong to repository documentation and are not required to use the installed app.`, ['start', 'security', 'context']),
    ],
};
