# Mercado Breda y OpenMU local

Última actualización: 27 de noviembre de 2026.

## Estado actual

- Web local: CMSMuBreda en C:\Users\Neo\CMSMuBreda; Vite 5174 y API CMS 3001.
- OpenMU/Admin Panel de Docker: 127.0.0.1:8081. PostgreSQL local: 127.0.0.1:5433, base openmu.
- Estado comprobado en GET /api/market/status: HTTP 200, enabled=true, connected=true, previewOnly=false.
- Clave dedicada CMSMuBreda local market 2: Website Status, Website Vault, Website Market Vault y Website Login. Su valor permanece solo en el .env local; no se copia a Git ni a esta guía.
- Se eliminó la línea duplicada antigua de MARKET_OPENMU_WEBSITE_API_KEY y se reinició solo el proceso API CMS en el puerto 3001. No se contactó ni modificó ningún VPS.
- Se corrigió el login para validarlo mediante POST /api/website/login de OpenMU; el CMS ya no compara hashes de contraseñas desde PostgreSQL.
- El vault de testgm carga 32 objetos. El traslado de Venom Mist Armor +15 devolvió HTTP 404 y no movió el item. La causa es el estado de cuenta: testgm tiene State=2, que OpenMU define como GameMaster. La transferencia solo acepta cuentas Normal. El usuario confirmó que estaba desconectada y el item figura como transferible, no bound y no quest.
- No se relajó la restricción de GameMaster, no se transfirió el item y no se modificó código del GameServer ni del cliente.

## Arquitectura y rutas

Flujo: navegador web o app móvil → sesión CMS → API del CMS → Website API de OpenMU. La clave OpenMU solo se usa en el backend CMS. PostgreSQL CMS guarda publicaciones y bloqueos; no mueve directamente los objetos del inventario de OpenMU.

- Login de juego: CMS valida la cuenta con OpenMU POST /api/website/login. CMS conserva su sesión, no la contraseña del juego.
- Estado: CMS GET /api/market/status → OpenMU GET /api/website/status.
- Inventario: CMS GET /api/market/inventory → OpenMU GET /api/website/accounts/{loginName}/vault.
- Transferencia: CMS POST /api/market/inventory/transfer con sesión, Idempotency-Key y JSON { gameItemId: UUID, destination: site|game } → OpenMU POST /api/website/accounts/{loginName}/market-vault/transfer.
- Listados: CMS GET /api/market/listings; mutaciones CMS POST /api/market/listings y DELETE /api/market/listings/:id.
- Mis publicaciones, ofertas, saldo e historial: GET /api/market/me, /offers, /wallet y /history. Compra, ofertas, saldo, depósito, retiro e historial se habilitan al instalar la liquidación en OpenMU y conceder el permiso Market Settlement a la clave local.

### Archivos y símbolos del CMS

- server/config/features.js: carga dotenv antes de leer los flags.
- server/config/index.js: MARKET_OPENMU_WEBSITE_API_URL, MARKET_OPENMU_WEBSITE_API_KEY, timeout y configuración del backend OpenMU.
- server/adapters/mu/openmu.js: accounts.authenticate llama a /api/website/login.
- server/adapters/mu/index.js y server/services/authService.js: exponen y usan la autenticación OpenMU, sin consultar hashes de contraseña.
- server/routes/market.js: rutas y validaciones del mercado.
- server/controllers/marketController.js: delega solicitudes al servicio.
- server/services/marketService.js: comprueba capacidades e Idempotency-Key.
- server/adapters/market/openmu.js: getStatus, getInventory, transferInventoryItem, publishListing y cancelListing; transforma el DTO y serializa operaciones con bloqueo advisory de PostgreSQL por UUID.
- server/validators/market.js: valida UUID y destino site/game.
- src/services/api.js: fetchMarketInventory y transferMarketInventory; no incluye claves OpenMU.
- src/pages/MarketPage.jsx: modal Baúles, VaultGrid y transferSelectedItem.

### Archivos y símbolos de OpenMU

Rama local observada: codex/item-metadata.

- src/Web/AdminPanel.Operations/Auth/WebsitePermissions.cs: website_status, website_vault, website_market_vault y website_login.
- src/Web/AdminPanel/Services/ApiKeyManagementService.cs: permisos seleccionables para una clave Website/WebManager.
- src/Web/AdminPanel/API/WebsiteController.cs: GET status/vault, POST login y POST market-vault/transfer.
- src/Web/AdminPanel.Operations/Website/WebsiteOperations.cs: VaultAsync, LoginAsync y TransferVaultItemAsync.
- src/Web/AdminPanel.Operations/Website/WebsiteVaultItem.cs y DTOs vecinos: UUID persistente, grupo/número, slot, dimensiones, opciones y flags.
- src/DataModel/Entities/Account.cs: enum AccountState; valor 0 Normal y valor 2 GameMaster.

## Permisos y secretos

En OpenMU Admin Panel /api-keys, la clave del CMS local necesita únicamente Website Status, Website Vault, Website Market Vault y Website Login. No darle privilegios generales de administración, cambio de contraseñas o movimiento de monedas. OpenMU muestra el secreto solo al crear la clave.

El .env de C:\Users\Neo\CMSMuBreda debe contener una sola entrada MARKET_OPENMU_WEBSITE_API_KEY. También requiere MARKET_OPENMU_WEBSITE_API_URL apuntando al OpenMU local y ENABLE_PLAYER_MARKET=true. No copiar valores secretos a VITE_*, Expo, documentación, capturas ni Git. Reiniciar el backend después de modificar el .env; refrescar Vite no recarga las variables del backend.

Para iniciar manualmente: en C:\Users\Neo\CMSMuBreda ejecutar npm run server para la API o npm run dev para Vite; npm run dev:all inicia ambos. Evitar iniciar una segunda instancia si los puertos ya están ocupados.

## Lectura y transferencia del vault

OpenMU reserva la cuenta durante lectura o movimiento para impedir que inicie sesión a la vez. Exige cuenta desconectada y sin offline leveling. Para transferir, exige cuenta activa Normal, item en el vault de origen, definición válida, item tradable, no bound, no quest y espacio suficiente. La operación preserva el mismo ID y opciones; un reintento de un movimiento ya completado no lo duplica. Un item con anuncio activo no puede volver al baúl de juego hasta cancelar el anuncio.

Diagnóstico de testgm:

- GET vault devuelve 32 items, todos en source=game y ninguno en source=site.
- Venom Mist Armor estaba en slot 42, grupo 8, número 30; isTradable=true, isBoundToCharacter=false e isQuestItem=false.
- Cuenta desconectada confirmada por el usuario.
- PostgreSQL local devuelve State=2 para testgm. En src/DataModel/Entities/Account.cs, valor 2 es GameMaster. TransferVaultItemAsync rechaza estados distintos de Normal y el controlador responde 404 cuando la cuenta no es elegible o el item no está en el origen. El objeto no se movió.
- La prueba siguiente debe usar una cuenta normal. No se relajó la protección de cuentas GM.

Mejoras de interfaz:
- La ventana Baúles explica que hace falta estar desconectado y sin offline leveling.
- El progreso y los errores se muestran dentro del modal, no detrás de él.
- Las flechas quedan deshabilitadas mientras espera la respuesta.
- El CMS traduce el 404 de OpenMU a un mensaje que indica que el objeto o la cuenta no son elegibles, incluyendo la restricción GameMaster.

## Imágenes de items

Antes, la web mostraba un icono genérico por categoría, no la imagen del objeto individual. Ahora src/pages/MarketPage.jsx usa group y number del DTO OpenMU para formar el preview plano de Dream Assets: https://dreamassets.fra1.cdn.digitaloceanspaces.com/items_seasons/6expand/{group}/{number}.webp. Ese patrón parte de la URL de item que el usuario aportó. Si falla, vuelve al icono de categoría local en public/assets/market-icons. Items sample sin group/number conservan esos iconos.

Este enfoque usa previews WebP públicos, no extrae archivos del cliente ni renderiza modelos 3D o efectos animados. Si se quiere evitar depender del CDN, se pueden generar previews locales a partir de assets del cliente y cambiar la base de imágenes.

## Publicaciones y monedas

Las publicaciones se guardan en breda_web.market_listing con snapshot de opciones, componentes de precio mixto, monedas permitidas para ofertas, estado e idempotencia. El item real permanece en el ItemStorage protegido del mercado. El bloqueo advisory por UUID serializa transferencia, publicación y retiro; no se permite devolver al juego un item publicado.

Monedas previstas: Zen, WCoinC/WC y joyas Bless, Soul, Chaos, Life y Creation. Compra/oferta/liquidación, saldo web, retiro e historial financiero requieren escrow transaccional en OpenMU: reservas, bloqueo, validación, expiración, idempotencia, entrega/rollback y ledger auditable. CMS nunca debe modificar directamente saldos o inventario de OpenMU.

Web y Market Breda Mobile consumen las mismas rutas CMS. La app conserva su sesión CMS en expo-secure-store y no contiene secretos OpenMU. Los cambios visuales de avisos e imágenes de esta corrección se aplicaron a la web; la app requiere su propia adaptación visual.

## Cambios de esta corrección

- src/pages/MarketPage.jsx: previews por grupo/número con respaldo local; progreso/error dentro del modal; guía offline; bloqueo de flechas durante la operación.
- src/pages/MarketPage.scss: estilo de mensajes del vault.
- server/adapters/market/openmu.js: extrae error/message/detail y explica HTTP 404 de cuenta/item no elegible.
- C:\Users\Neo\CMSMuBreda\.env: queda una sola clave activa con permiso Website Login; su valor no está en este archivo.
- Reiniciado el proceso Node local que atiende el puerto 3001. No se reiniciaron OpenMU/PostgreSQL Docker.

## Comprobaciones y pendientes

Comprobado: mercado local HTTP 200, conectado y sin modo preview; permiso Website Login; lectura de 32 items; respuesta 404 al intento de transferencia; ningún item movido; causa confirmada por State=2/GameMaster. No se verificó una transferencia completa usando una cuenta Normal.

1. Iniciar sesión con una cuenta de estado Normal, desconectada y sin offline leveling.
2. Transferir un item tradable game→site; confirmar que aparece una sola vez. Probar retorno site→game.
3. Si falla, copiar solo el mensaje del modal; nunca compartir contraseña ni clave API.
4. Revisar el CDN en varios grupos/números. Generar previews locales si faltan recursos.
5. Adaptar avisos e imágenes a la app.
6. Implementar y probar escrow en OpenMU antes de habilitar compra y ofertas.
7. Mantener los VPS fuera de pruebas hasta autorización de despliegue.

No se ejecutaron tests automatizados. npm run build terminó correctamente; Vite advirtió que el chunk JS principal supera 500 kB. No se modificó el cliente MU ni el servidor OpenMU.
## Ajustes de vista previa y diagnóstico (27/11/2026)

### Ficha al pasar el mouse por un objeto

`src/pages/MarketPage.jsx`, componente `VaultGrid`: cada objeto del baúl muestra una tarjeta emergente al pasar el mouse o enfocar con teclado. Incluye imagen ampliada, nombre, personaje/clases habilitadas, nivel (+N), cualidades (excellent, ancient, skill y sockets), opciones y durabilidad cuando esos datos existen en la respuesta del servidor. El preview usa el WebP por `group/number` de Dream Assets, por lo que puede conservar el brillo/efecto ya visible en el mercado. La tarjeta agrega respaldo local si el CDN no encuentra una imagen. `src/pages/MarketPage.scss` contiene el estilo, la posición a izquierda/derecha según el baúl y la adaptación móvil.

La información no se inventa: depende de los campos que OpenMU entregue en el DTO del vault. Si el backend no incluye una opción, la web no puede reconstruirla desde la imagen plana.

### Error de traslado que aparecía como “Server temporarily unavailable”

En `server/adapters/market/openmu.js`, `request()` ahora convierte errores HTTP de OpenMU en `AppError`, conservando mensajes entendibles y sin filtrar trazas ni secretos. HTTP 404 indica que el objeto no está en el baúl de origen o que la cuenta/item no cumple las condiciones; el texto también explica que las cuentas Game Master no son elegibles. HTTP 403 apunta al permiso Website Market Vault. Fallas de conexión indican que OpenMU no respondió. Errores de PostgreSQL/locales se distinguen como problema del puente de mercado. La interfaz coloca el mensaje dentro del modal y mantiene el item en su baúl si el movimiento falla.

El `404` observado con `testgm` no se debe a que siga conectado: el usuario confirmó que estaba desconectado. OpenMU/PostgreSQL informa `State=2`, que `AccountState` define como `GameMaster`; `TransferVaultItemAsync` solo permite cuentas `Normal`. El item consultado era transferible y no bound ni quest. Por eso el movimiento se rechaza y no se debe desactivar esa salvaguarda para forzar la prueba. Hace falta repetir con una cuenta normal, desconectada y sin offline leveling.

### Estado aplicado

- `npm run build`: correcto (Vite advierte que el bundle JS principal excede 500 kB; no impide compilar).
- Reiniciado solo el backend CMS local en puerto 3001. No se reiniciaron OpenMU ni PostgreSQL Docker y no se tocaron VPS.
- `GET http://127.0.0.1:3001/api/market/status`: HTTP 200, conectado, `previewOnly=false`, capacidades de inventario y traslado habilitadas.
- No se repitió una transferencia de escritura para evitar alterar el baúl de prueba. Tampoco se verificó visualmente el hover en el navegador después del build; refrescar `http://localhost:5174/market` y pasar el mouse por un objeto para confirmarlo.

## Ficha de ítem estilo inventario

La ficha emergente del baúl muestra la imagen y el nombre con su nivel. Luego presenta defensa, durabilidad actual y máxima, requisitos y opciones en bloques separados. La durabilidad actual se redondea hacia arriba como en el juego. Las opciones disponibles del ítem se muestran por separado de la defensa. El bono de éxito con Jewel of Soul se lee de la configuración del plugin y se muestra en los ítems con Luck.

OpenMU agrega `maximumDurability`, `defense` y `requirements` al DTO de ambos baúles. `WebsiteOperations.ProjectVaultItems` usa `GetMaximumDurabilityOfOnePiece` y `GetRequirements`. `WebsiteItemDetails.GetArmorDefense` usa la defensa de la definición, el bono de nivel y los términos Excellent y Ancient del perfil activo. `server/adapters/market/openmu.js` conserva las opciones estructuradas y la presentación anterior para otros consumidores. Los campos ausentes en una API previa se omiten de la ficha.

La ficha se activa con mouse o foco de teclado. En la mitad inferior del baúl se abre hacia arriba. Se mantienen las imágenes WebP y los estilos propios de Breda. Este cambio requiere levantar la imagen actualizada de OpenMU y reiniciar la API local del CMS para ver todos los datos.
Las clases compatibles se conservan en la API. El baúl omite la lista en la casilla y en la ficha emergente para mantener el contenido dentro de la grilla.

## Double Blade de gonzal0 y lectura del baúl web

La Double Blade quedó en la casilla 0 del baúl web protegido de la cuenta. Se confirmó por grupo 0, número 13, y por el ID del depósito derivado de la cuenta. La API anterior devolvía ocho objetos del juego y no devolvía la espada, aunque su fila persistía en el depósito correcto.

`IPlayerContext.GetItemStorageAsync` carga el depósito independiente. El contexto EF usa el mismo cargador de grafos que la lectura de cuentas para recuperar ítems, definiciones y opciones. La lectura de ambos baúles y los traslados usan este método. La web confirma el traslado únicamente cuando el mismo ID aparece en el baúl de destino después de volver a consultar.

Los mensajes visibles de acceso y mercado usan MU Breda. Los identificadores internos de configuración mantienen su nombre técnico.

### Verificación local

Con la nueva imagen cargada, el adaptador del CMS devolvió el mismo ID original de Double Blade para gonzal0 en el baúl web, casilla 0. Conservaba durabilidad 43/43. La comprobación fue de lectura. Para Venom Mist Armor +15, la API devolvió defensa 123, durabilidad 85/133, nivel mínimo 380, fuerza 292 y agilidad 105.

## Daño y opciones en el orden del juego

OpenMU expone el rango físico, la velocidad de ataque y la indicación de una o dos manos en `weaponStats`. El cálculo usa los atributos base, los bonos de nivel y el perfil Excellent/Ancient activo. El daño se muestra antes del desgaste y los efectos de las opciones, que se enumeran por separado. `skillName` lleva el nombre de la habilidad del ítem si está desbloqueada.

La ficha muestra Luck, la opción adicional y luego Excellent. Los multiplicadores se convierten en incrementos sobre 1 y las probabilidades almacenadas como fracción se muestran como porcentajes. Las opciones que dependen del nivel conservan esa relación en el texto. La línea de Jewel of Soul usa `SoulLuckBonus` del baúl. El servidor toma ese valor de `SuccessRateBonusWithLuckPercentage` o del valor predeterminado del plugin cuando no hay configuración personalizada.

Verificado en Docker local con los ítems de gonzal0. Kris +15 devuelve daño 102–107 y velocidad 50. Bloodangel Sword devuelve daño 299–310, velocidad 40 y habilidad Cyclone. El bono de Soul llega como +25% y aparece antes del crítico +5%. Las opciones del Kris y Dragon Armor conservan el orden solicitado.

## Opciones compactas en el listado

Cada publicación muestra hasta dos filas de cinco etiquetas en mayúsculas, con un color por opción. MHP indica vida máxima y MMP indica maná máximo. El daño y la defensa adicionales de la opción normal aparecen en la ficha completa. El botón +N ocupa una de las diez posiciones cuando hay opciones fuera del resumen. Las dos líneas de Luck se resumen en una etiqueta. Los precios mixtos separan sus componentes para poder partirlos en varias líneas sin cubrir los botones. La ficha lee las opciones estructuradas cuando están guardadas en la publicación y convierte las etiquetas de las publicaciones anteriores cuando su formato permite reconocerlas.

## Liquidación, prueba local y catálogo

### Cómo se conectan las operaciones

La web y la app usan las rutas autenticadas `/api/market` del CMS. El CMS toma el nombre de cuenta de la sesión y llama a OpenMU mediante `POST /api/website/accounts/{loginName}/market/{operation}`. La autorización de OpenMU exige `website_market_settlement`. La API de disponibilidad comprueba tanto el permiso como la instalación de PostgreSQL antes de anunciar las capacidades.

- `GET /api/market/wallet` devuelve saldo por moneda y los personajes elegibles. `POST /wallet/deposit` mueve del juego a la billetera y `POST /wallet/withdraw` hace el recorrido inverso. WC corresponde a WCoinC de la cuenta. Zen corresponde al Zen del inventario del personaje elegido. Las joyas corresponden al Jewel Bank de ese personaje, con Bless, Soul, Chaos, Life y Creation diferenciadas.
- Una oferta reserva todos sus componentes al enviarse. Rechazarla, retirarla o cancelar su publicación devuelve el saldo. Una compra o aceptación valida el ítem, reserva las cuentas que intervienen en los baúles y guarda el cobro y el cambio de propietario del ítem en la misma transacción. Las ofertas pendientes de una publicación vendida también se reintegran.
- Depósitos, retiros y entrega de ítems requieren desconexión y ausencia de nivelación offline. El servidor verifica el estado de ambas cuentas en una compra o aceptación. Los recibos se guardan con la clave de idempotencia junto con cada operación de liquidación.
- El rol de conexión del CMS sigue sin acceso directo a los inventarios o saldos de PostgreSQL. El módulo de persistencia de OpenMU ejecuta dos funciones de liquidación con permisos acotados para el rol de juego `account`.

### Archivos, instalación y comprobación

- Servidor: `deploy/all-in-one/sql/market-settlement.sql` instala tablas de saldo, ofertas, eventos y recibos, junto con las funciones transaccionales y permisos. Se ejecuta una vez como administrador de PostgreSQL después de preparar `market_listing`. Es repetible. La instalación en los VPS requiere desplegar la versión nueva del servidor y autorizar Market Settlement solo en la clave del CMS correspondiente.
- CMS: `server/adapters/market/openmu.js` conecta disponibilidad y operaciones. `scripts/verify-local-market.mjs` ejecuta la prueba de integración contra el Docker local y el CMS del puerto 3001. Usa cuentas y objetos descartables, y borra esos datos al finalizar. Parte de las definiciones de personaje e ítem disponibles en la base de pruebas de Breda.
- Web: el catálogo en lista y cuadrícula muestra la ficha con mouse o foco de teclado. `shared/marketExcellentOptions.js` contiene el catálogo de opciones Excellent. Sus filtros operan sobre los atributos concretos antes de paginar y conservan la compatibilidad con publicaciones antiguas cuando guardaron el atributo.
- App: usa los mismos endpoints para billetera, ofertas, decisiones e historial. En un teléfono, `EXPO_PUBLIC_API_URL` debe apuntar a una dirección del CMS local accesible desde ese dispositivo.
- Comprobado localmente con dos cuentas descartables: login, ida y vuelta de Zen, WC y Bless, precio mixto, reserva, rechazo y retiro de oferta, aceptación, compra directa, cancelación con reintegro, entrega, historial y reintentos con la misma clave. Los filtros distinguieron publicaciones anteriores, Excellent estructurado y Harmony. La web compiló y la app pasó la comprobación de TypeScript. No se hizo una prueba en un teléfono.

Las publicaciones existentes que se crearon con ofertas deshabilitadas conservan esa preferencia. Para probar con una de ellas, retirarla y volver a publicarla marcando Aceptar ofertas.

El botón de publicación de Mis publicaciones y el acceso superior comparten `openPublish`. Se quitó la referencia al selector de baúl retirado. Ambos muestran los dos baúles y conservan la selección y las validaciones del flujo de publicación.

Los ítems publicados se excluyen de la vista del baúl web mientras el anuncio esté activo. El objeto conserva su ID y sigue en custodia hasta la venta o la cancelación. La web retira el ítem de su estado local al confirmar la publicación. El listado muestra los iconos de las cinco joyas y el filtro Luck reconoce también las opciones guardadas en publicaciones anteriores.

## Vigencia, tope y liquidación de publicaciones

- El baúl web usa la misma cuadrícula de 8 × 15 casillas que el baúl estándar. En la base local, las Wings of Soul (12:4), Heaven y Spirits miden 5 × 3. Entran cinco de ese tamaño, una por cada franja de tres filas. El tope es fijo en cinco publicaciones activas o en proceso por cuenta, con independencia del tamaño de cada objeto.
- Publicar oculta el objeto de los baúles que muestra el CMS, pero su UUID y sus casillas siguen en el depósito protegido de la misma cuenta. El traslado desde el juego y la entrega de compras consideran esos objetos al buscar espacio. Cancelar o vencer una publicación vuelve a mostrar el objeto en su posición original. Una venta mueve ese mismo UUID al baúl web del comprador.
- Cada publicación vence 72 horas después de su creación. Extender restablece el vencimiento a 72 horas desde el momento de la acción, sin sumar días al plazo anterior. Editar el precio conserva la fecha de vencimiento y las ofertas pendientes. Un lote vencido queda oculto del catálogo, reembolsa las ofertas pendientes y se anota en el historial. El dueño lo puede publicar de nuevo desde el baúl web.
- En un precio mixto, el impuesto se calcula por componente. Hasta 10 WC inclusive están exentos. Desde 11 WC se retiene el 20 % del importe completo, redondeado hacia abajo. Cada tipo de joya se evalúa por separado: hasta 2 exentas, de 3 a 7 se retiene 1, y desde 8 se retiene el 20 % redondeado hacia abajo. Zen está exento. El comprador paga el total acordado y la billetera del vendedor recibe el neto. La diferencia se retira de circulación y queda registrada en el historial de la venta. Los reembolsos devuelven toda la oferta reservada.
- La web muestra precio bruto, impuesto y neto por moneda en Sell y Edit price. My Listings muestra la fecha de vencimiento y los controles de precio, extensión y retiro. Los cambios confirmados de precio se reflejan en ambas vistas. Al comprar, la web y la app envían los componentes del precio que se mostraron. La operación se rechaza si el precio cambió. La interfaz de edición y extensión de esta etapa está en la web.

### API y base de datos

- `POST /api/market/listings/:listingId/price` recibe `{ priceComponents }`. `POST /api/market/listings/:listingId/extend` recibe un cuerpo vacío. Ambos requieren sesión e `Idempotency-Key`, validan titularidad y vigencia y devuelven la publicación actualizada. `GET /api/market/me` devuelve `listings` y `expiredListings`, cada una con `expiresAt`. Se muestran los últimos cinco vencimientos de las últimas 72 horas.
- `POST /api/market/listings/:listingId/buy` recibe `{ priceComponents }` para confirmar la cotización. Si el precio de un lote ya se editó, un cliente anterior que omita los componentes recibe un conflicto hasta que se actualice. Las ofertas aceptadas se liquidan con el precio de la oferta.
- La migración `server/deploy/all-in-one/sql/market-settlement.sql`, en el repositorio del servidor de juego, amplía la tabla con `expires_at` y `price_edited_at`. Para filas existentes, el vencimiento se calcula a partir de `created_at`. La inserción aplica el tope con un bloqueo por cuenta. Edición, vencimiento, reembolsos y ventas se serializan con el mismo bloqueo de liquidación. El CMS llama al barrido al iniciar, cada 60 segundos y al consultar las vistas que dependen del vencimiento. `market_maintain_listing` permite al rol PostgreSQL del CMS únicamente editar o extender; el pago sigue atravesando la API de MU Breda. Estos cambios SQL no requieren recompilar el GameServer.
- En el Docker local se respaldó PostgreSQL antes de la migración y se reinició el CMS del puerto 3001. La verificación con `node scripts/verify-local-market.mjs` cubrió el tope, las casillas reservadas, el vencimiento, la devolución de las ofertas, la extensión idempotente, la titularidad, el rechazo de un precio desactualizado y el impuesto sobre compra y oferta. La compilación de la web y la comprobación de tipos de la app pasaron. Los cambios se probaron localmente.

### App Android del mercado

La rama `codex/android-market` de MarketBredaMobile consume las mismas rutas del CMS. `src/marketApi.ts` agrega edición y extensión. `App.tsx` muestra vencimiento, lotes vencidos, acciones de Mis lotes, imágenes WebP y saldo neto en el historial de venta. `src/marketPrice.ts` calcula el desglose de la interfaz. La liquidación definitiva permanece en PostgreSQL. Después de editar, publicar o retirar, la app vuelve a consultar el catálogo y actualiza el baúl cuando corresponde.

Para probar con Expo Go en la misma red, se usó Metro en el puerto 8082 y el CMS local en el 3001. `EXPO_PUBLIC_API_URL` se guarda en `.env.local`. El APK de prueba usa `com.mubreda.market.local` para convivir con otras instalaciones y limita HTTP al host de pruebas. En producción, el destino es la API pública del CMS por HTTPS.

Se verificó el contrato del cliente Android con el CMS local usando dos cuentas descartables. La prueba verificó edición, compras con el precio confirmado, autorización, límites, vencimiento y reembolsos. Pasaron también TypeScript y los umbrales de impuestos en la app.

### Ajustes de la prueba en navegador y Expo Go

La web compara la clase seleccionada con cada clase habilitada para el objeto. El diálogo de publicación y edición muestra la regla del 20 % y el neto por moneda desde el comienzo. El control de contraofertas usa un interruptor que conserva los botones de moneda al activarlo.

Android usa los cinco PNG del mercado para agrupar las joyas en un renglón. Las opciones del servidor se formatean a porcentajes y muestran etiquetas breves en el catálogo. El filtro LUCK detecta la opción del ítem, incluso cuando el listado no trae la bandera de suerte. La clave `defense-rate` corresponde a `Defense Rate (PvM)` y se muestra como DSR. Se eliminó también un fragmento de texto de espacio que React Native intentaba dibujar fuera de un componente Text.

## Notificaciones y auditoría privada del mercado

- El GameServer registra `offer_received` para el destinatario de una oferta, `sold` para quien vende y `expired` para el dueño del lote vencido. Los eventos se guardan dentro de la transacción y sus identificadores permanecen estables. Solo el dueño puede consultar o marcar sus avisos. Una oferta recibida abre Ofertas, una venta abre Historial y un vencimiento abre Mis publicaciones.
- El CMS sirve `GET /api/market/notifications`, `POST /api/market/notifications/read` (identificador o `null` para marcar todo) y `PUT /api/market/notifications/device` (UUID de instalación y token FCM o `null` para desvincularlo). Todos requieren sesión. El feed no devuelve nombres de contrapartes ni identificadores de dispositivos. La web y Expo Go consultan cada 20 segundos con el cliente visible.
- El catálogo público omite identidad y UUID del objeto. La búsqueda pública consulta el nombre del ítem. Las ofertas devuelven importe, estado e indicador de dirección. El precio, los atributos del ítem y las operaciones sobre el lote siguen disponibles sin nombres de comprador o vendedor.
- En AdminCP, **Auditoría del mercado** indica comprador, vendedor, ítem, lote, precio bruto, impuesto y neto. Permite filtrar por cuenta, moneda, mínimo y período. El resumen agrupa por comprador y moneda incluso si el total proviene de varias compras menores. `GET /api/market/audit/sales` exige `requireAdmin` en el servidor. El registro identifica operaciones para investigar y no determina por sí solo el origen de una joya.
- El sonido parte de la caída real de una joya del cliente Breda, `SOUND_JEWEL01` / `client/src/bin/data/sound/egem.flac`. La web sirve un WAV mono de 0,80 s con un aumento medido de aproximadamente 6 dB, una caída gradual y una URL versionada para renovar la caché. Si llega otro aviso durante la reproducción, el sonido en curso termina. La web permite silenciarlo. Android conserva el WAV original de la app, usa `market-jewel-v1` como canal y respeta el volumen y los permisos del sistema.
- Para Android cerrado, registrá el paquete en Firebase, habilitá Cloud Messaging y compilá con `MARKET_GOOGLE_SERVICES_FILE` apuntando a su `google-services.json`. En el CMS configurá `MARKET_FCM_CREDENTIALS_FILE` con la ruta al JSON privado de la cuenta de servicio de Firebase. Ese archivo queda solo en el servidor, fuera de Git. El proceso de envío obtiene OAuth 2.0, toma trabajos con bloqueo en PostgreSQL y reintenta errores transitorios. La pantalla bloqueada muestra el tipo de acontecimiento. Los detalles del ítem se consultan tras recuperar la sesión.
- Se respaldó y actualizó PostgreSQL local con `server/deploy/all-in-one/sql/market-settlement.sql`, se verificaron los tres avisos, su estado de lectura, el aislamiento por cuenta, la cola de envío, el catálogo y ofertas anónimos, y la auditoría privada con cuentas descartables. Firebase sigue pendiente de credenciales y de una entrega real a un dispositivo.

APK local compilado y verificado: MarketBredaMobile/dist/MarketBreda-local-notificaciones.apk. Expo Go sirvió el bundle actualizado en el puerto 8083 con caché limpia. La entrega por Firebase queda pendiente.

### Filtros de armas y avisos en Android

La web usa las categorías canónicas de armas y envía el filtro al CMS antes de paginar. El adaptador reclasifica publicaciones existentes con los metadatos del objeto. El grupo 4 corresponde a arcos y ballestas, el grupo 6 a escudos y el grupo 5 a báculos, salvo los libros y cetros identificados por nombre. También se reconocen cetros en el grupo 2. Se verificaron las cinco categorías con el catálogo local y el filtro de arcos desde la página.

En Android, las confirmaciones y los errores de las acciones del mercado usan avisos con el tema de Breda. La confirmación de transferencia se ve en el flujo del baúl y los mensajes de compra u oferta también se muestran dentro de su ventana. Se verificaron los tipos de TypeScript y la compilación del bundle de Expo Go.

### Ofertas recibidas resueltas

El comando `offers` excluye las ofertas recibidas aceptadas o rechazadas antes de aplicar el límite. El vendedor ve en Historial una sola venta por oferta aceptada, identificada con `viaOffer` a partir de la auditoría existente. Los rechazos aparecen como `offer_declined`, con el precio y la fecha del rechazo guardado, sin identificar al comprador. Las operaciones anteriores quedan cubiertas por los mismos registros. Web y Android consumen el mismo historial. Para desplegar el cambio alcanza con aplicar `market-settlement.sql` y actualizar el CMS y la app.

### Operaciones web y custodia del mercado

- Las compras y la aceptación de ofertas liquidan saldo web y entregan objetos en el baúl web. La reserva de sesión se usa en el camino offline para mover bienes del juego. La API admite `vault?webOnly=true` para publicar y `vault?allowWebOnly=true` para mostrar el baúl web si el del juego no se puede consultar.
- La transferencia entre baúles toma el mismo bloqueo transaccional de PostgreSQL que la liquidación. Comprueba dentro de ese bloqueo que el ítem que vuelve al juego no esté publicado. El INSERT de publicaciones comprueba el precio, la custodia del ítem y el tope antes de confirmar. El rol del CMS conserva SELECT e INSERT. La edición, extensión, cancelación y caducidad pasan por las funciones de liquidación autorizadas.
- La publicación requiere `priceComponents` con denominación para cada joya. Las versiones antiguas que solo envíen `price` y `currency` deben actualizarse. Para desplegar se aplica `deploy/all-in-one/sql/market-settlement.sql` antes de levantar el GameServer actualizado y luego se actualizan el CMS y la app.
- La app conserva la misma clave por método, ruta y contenido cuando el resultado de una operación es incierto, y comparte una solicitud cuando se toca el mismo botón mientras espera. La clave se guarda en memoria durante la sesión.

Se aplicó la migración con respaldo previo y se cargó la compilación del GameServer en Docker local. La prueba integral con cuentas descartables cubrió el baúl web independiente, la validación de precios, la liquidación, los permisos y el umbral de 10/11 WC. Los reintentos de Android se probaron con una respuesta de red simulada.

### Transferencias con el personaje conectado

El CMS reenvía `Idempotency-Key` también para mover objetos. `WebsiteOperations` consulta el mapa de sesiones del LoginServer y llama a `IGameServerAdministration.ApplyMarketTransferAsync` en el GameServer propietario, incluso en despliegues Dapr. Si la cuenta está fuera del juego, conserva la reserva para el camino offline. La nivelación offline sigue siendo una sesión aparte y debe terminar antes de mover bienes.

El GameServer serializa la operación con los paquetes y guardados de la sesión. Zen cambia en el inventario activo, WC en la cuenta activa y las joyas en el stat y el contador del Jewel Bank. Zen y joyas requieren elegir en la web el personaje que está jugando. El Jewel Bank coordina su operación con los movimientos manuales y automáticos. Puede quedar abierto durante un movimiento desde la web.

Mover un objeto consulta el baúl del juego bajo el mismo bloqueo que los paquetes del NPC. Si está abierto, el GameServer rechaza el movimiento. La consulta de baúles sigue mostrando el baúl web en ese caso. Cerrá el baúl en el juego y volvé a abrir la pantalla de Baúles para actualizarla.

La venta y la aceptación siguen liquidando exclusivamente en el baúl y en el saldo web. No adquieren una reserva de sesión. Las transferencias, en cambio, guardan los datos del personaje y el recibo en una sola transacción PostgreSQL. En un reintento se devuelve el recibo existente y no se repite el movimiento. Si se pierde la confirmación y PostgreSQL tampoco puede confirmar el recibo, el servidor descarta la sesión de juego sin guardar un estado de resultado incierto.

Para habilitarlo, respaldá y aplicá `deploy/all-in-one/sql/market-settlement.sql`. Cargá después el GameServer y el CMS actualizados. No hace falta recompilar el cliente de MU. La prueba local usa cuentas descartables. Con el cliente `LoginProbe` compilado, definí `MARKET_LOGIN_PROBE` con su DLL antes de ejecutar `node scripts/verify-local-market.mjs`. En el servidor local con control de versión activo, el probe requiere `LOGINPROBE_CLIENT_SERIAL`. `MARKET_TEST_VAULT_NPC=240` agrega la comprobación con el NPC del baúl abierto.

La prueba de Docker local pasó con personajes descartables conectados en los canales 0 y 1. Verificó depósitos y retiros de Zen, WC y Bless, saldos del personaje y de la web, reintentos simultáneos con la misma clave, reversión por saldo insuficiente y transferencias de ítems en ambos sentidos. Con el baúl del NPC abierto se rechazó el traslado y fue posible mover Zen. También se completó una compra con las dos cuentas conectadas. La compilación que quedó activa incluye los cambios recientes de la rama, incluido Hunting Log.

## Pendientes antes de publicar

El flujo de mercado y las transferencias con personajes conectados ya pasaron las pruebas en Docker local, incluida una compra entre los canales 0 y 1. El GameServer compiló con Hunting Log y los cambios recientes de la rama. También compiló Dapr, cuya ejecución distribuida queda por validar si se usa en el despliegue.

- [ ] **Revisar, commitear y subir las ramas.** Revisar el diff de `codex/web-market-s6` en el CMS, `codex/android-market` en Android y `codex/item-metadata` en el servidor. Preparar commits del mercado con la guía, la migración SQL y las pruebas correspondientes. El servidor tiene trabajo de Bestiary, que debe conservarse al preparar los commits. Dejar fuera credenciales, archivos temporales y resultados de compilación.
- [ ] **Generar el APK actualizado y probarlo en un teléfono Android.** El APK local de `dist` es anterior a los últimos cambios. Instalar una compilación de las ramas revisadas y probar inicio de sesión, compra, oferta y movimientos entre baúles con el personaje conectado. Verificar que el baúl del NPC abierto bloquee el traslado y que se pueda completar al cerrarlo.
- [ ] **Configurar Firebase Cloud Messaging y verificar el push.** Registrar el paquete Android elegido y configurar `MARKET_GOOGLE_SERVICES_FILE` para el APK y `MARKET_FCM_CREDENTIALS_FILE` en el CMS. Guardar la credencial privada del servidor fuera de Git. Con el APK instalado y la app cerrada, generar avisos de oferta recibida, venta y vencimiento. Confirmar la entrega, el sonido y que al tocar cada aviso se abra Ofertas, Historial o Mis publicaciones, respectivamente. La cola ya se verificó en local. La entrega a un teléfono sigue pendiente.
- [ ] **Desplegar en los VPS tras validar lo anterior.** Respaldar PostgreSQL, aplicar `deploy/all-in-one/sql/market-settlement.sql` y actualizar el GameServer. Actualizar después el CMS y su configuración del mercado. Confirmar una operación completa con cuentas de prueba en el entorno online y verificar los saldos y el destino del ítem.

## Correcciones del 28/11/2026

### GameServer

- Commit incierto: si PostgreSQL no puede confirmar ni descartar una transferencia en vivo, `PlayerContext.CommitMarketTransferAsync` bloquea los guardados de la sesión y siempre deshace el cambio en memoria. `GameServerAdministration.ApplyMarketTransferAsync` desconecta al jugador dentro del mismo bloqueo de persistencia (reentrante, como el paquete de logout), así ningún paquete actúa sobre ese estado antes de la desconexión.
- Zen: el gate del Zen es un `lock` que solo cubre la lectura y escritura en memoria. Una transferencia web ya no frena la caída de Zen ni las compras del NPC mientras espera a PostgreSQL. Si la transferencia no se confirma, se revierte solo su delta (recortado a 0..int.MaxValue y registrado en el log si recorta).
- Jewel Bank: si el banco está ocupado por un movimiento web, el paquete del cliente recibe el estado con resultado `Bad` en lugar de quedar sin respuesta.
- Lectura del baúl con el personaje conectado: como máximo un guardado cada 10 s por sesión; dentro de ese intervalo la web lee el último estado guardado.
- `market-settlement.sql` crea el esquema `breda_web` y `market_listing` si no existen (sirve en una base nueva), y un trigger de INSERT fuerza `status='active'`, las fechas (vencimiento a 72 h) y valida `offer_currencies` ⊆ {zen, wcoinc, jewels}.
- Pendiente (A6): la liquidación en vivo usa el rol `account` de PostgreSQL del GameServer y el valor `live_game_session` como contexto. Para separar permisos haría falta un rol propio de PostgreSQL para el GameServer; no se cambió.

### Webshop por la API

La compra de la webshop ya no descuenta saldo con SQL desde el CMS. El CMS llama a `POST /api/website/accounts/{loginName}/cash-shop/charges` con `{ coin, amount }` (`WCoinC`, `WCoinP`, `GoblinPoints`) e `Idempotency-Key`. OpenMU devuelve un recibo existente si la clave ya se usó; si no, exige la cuenta desconectada y sin offline leveling, la reserva en el LoginServer y ejecuta `breda_web.cash_shop_charge`, que descuenta solo si alcanza el saldo y guarda el recibo en `market_request`. La clave de la API necesita el permiso nuevo `website_cash_shop_charge` (en /api-keys: *Charge the signed-in account's cash shop coins for website shop purchases (offline only)*). Sin `MARKET_OPENMU_WEBSITE_API_URL`/`KEY` la compra responde 503.

### CMS

- `withItemLock` usa un pool de PostgreSQL propio (`MARKET_LOCK_POOL_MAX`, 4 por defecto).
- `scripts/verify-local-market.mjs` solo corre con `MARKET_VERIFY_LOCAL=1` y el CMS en localhost/127.0.0.1.
- Mercado: botón **Descargar app Android** (`VITE_MARKET_APK_URL` o `/downloads/MarketBreda.apk`). El APK no va en Git (`public/downloads/*.apk`).
- Header: el link Mercado tiene un brillo dorado y la etiqueta NUEVO; `prefers-reduced-motion` lo deja estático. El header del CMS oculta el menú en pantallas de tablet y teléfono, así que ahí no se ve.
- Actualizaciones OTA de la app: `GET /api/market-app/updates/manifest` (protocolo Expo Updates 0/1) y `GET /api/market-app/updates/assets`. Lee `server/data/app-updates/<runtime>/<updateId>/` (o `MARKET_APP_UPDATES_DIR`). Sin firma de código por ahora; los pasos para activarla están en `server/routes/marketApp.js`.

### App

- `MARKET_APP_VARIANT=production` (por defecto) compila `com.mubreda.market` 1.0.0 (versionCode 1), solo HTTPS y con updates desde `https://api.mubreda.net`. `MARKET_APP_VARIANT=local` compila `com.mubreda.market.local` con HTTP solo al host de `EXPO_PUBLIC_API_URL` y sin updates.
- `build-apk-produccion.ps1` firma el release con el keystore `C:\Users\Neo\MarketBreda-keystore\market-breda-release.jks` y copia el APK a `public\downloads` del CMS. El keystore necesita backup.
- `publicar-update-app.ps1` arma una actualización OTA y muestra los `scp` al VPS.
