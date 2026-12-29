# EPP CMP · Control de uso de EPP

Tablero y carga diaria del control de EPP de Planta CEVIL. Es una página estática para GitHub Pages con un Apps Script vinculado a la planilla **BD EPP**. Tiene el mismo formato que Taller CMP. Al abrirla se ve el **Resumen sin ingresar**, solo con datos agregados y sin nombres. El resto aparece según los permisos de cada usuario.

## Modelo de datos
Las hojas diarias (`22-oct-26`, …) se reemplazan por dos hojas únicas:

| Hoja | Una fila por | Uso |
|---|---|---|
| **Controles EPP** | persona × día × turno | Asistencia, % de cumplimiento, observaciones, quién controló, origen y marca «Revisar» |
| **Detalle EPP** | EPP controlado | Estado SI / NO / NO CORRESPONDE, motivo, fecha de entrega y quién entregó. Es la tabla ideal para Power BI |

- **BD**, **Grupos** y **Puestos** siguen siendo las maestras: altas, bajas, grupos y la matriz de EPP exigidos se editan ahí, y la app las lee en vivo.
- Lo que se le exige a cada persona es la unión de los EPP de su **grupo principal y su grupo secundario** según la hoja Grupos.
- **Asistencia**: Controlado / Otro turno / Ausente / Franco o licencia / No aplica. Solo «Controlado» cuenta para el cumplimiento.
- Las hojas ocultas `_Usuarios` y `_Auditoria` guardan los usuarios (claves con hash) y cada escritura.

## Migración del histórico (`migrarHistorico()`)
- Lee todas las hojas con nombre de fecha (`15-sept-26`, `22-oct-26`…). Es **idempotente**: si se ejecuta de nuevo, saltea las hojas ya migradas.
- Las filas con «OTRO TURNO» y sin ningún SI quedan como **Otro turno** (no controlado). Las filas sin ningún SI/NO quedan como **No aplica**.
- Las columnas combinadas se reparten según lo que exige el grupo de la persona: «GUANTES ANTICORTE/SOLDADOR» y «PROTECTOR FACIAL/AUDITIVO». Si el grupo no exige ninguno de los dos, se asigna a Guantes anticorte o a Protector auditivo, respectivamente.
- Se respeta lo registrado: un EPP marcado NO CORRESPONDE en la hoja queda así, aunque hoy la matriz lo exija.
- Los NO históricos no tienen motivo («Sin dato (histórico)») y no generan entregas pendientes.
- Las filas cuyo DNI no coincide con el nombre en BD quedan **marcadas para revisar**: AGUDO, ALBORNOZ y ANDRADA, 10 registros. Se corrigen en *Registros › Para revisar*, reasignando el registro a la persona correcta o confirmándolo.
- Las hojas diarias originales **no se modifican ni se borran**.

## Versión 7: gestión de personal

- Permiso nuevo **«personal.gestionar»**, incluido en los roles Administrador y Supervisor HyS. A otros usuarios se les puede dar desde Admin.
- **Personas › Nuevo operario**: DNI, apellido y nombre, sector y puesto.
  - El **grupo principal** se toma del puesto, según la hoja *Puestos*. El **grupo secundario** es opcional y no puede ser igual al principal.
  - Muestra en vivo los EPP obligatorios que resultan, con borde naranja los que suma el grupo secundario.
- **Editar datos** (desde el panel de la persona): nombre, sector, puesto, grupo secundario y estado **activo/inactivo**.
  - El DNI no se cambia, porque identifica a la persona en todo el historial.
  - Los inactivos no aparecen para controlar ni sortear; su historial se conserva.
  - En Personas, «Incluir inactivos» los muestra.
- Validaciones en el servidor:
  - DNI de 7 a 9 dígitos y que no esté repetido.
  - Nombre que no esté repetido con otro DNI.
  - Puesto y sector que existan en *Puestos*, y grupos que existan en *Grupos*.
- Se escribe en la hoja **BD**: una fila nueva al final con el formato y la validación de la fila 2. Si la columna *Grupo Principal* tiene una fórmula, se copia y no se pisa.
- Las altas y ediciones se guardan en segundo plano como el resto de las cargas y quedan en *_Auditoria*.
- **Actualizar**: reemplazá `Code.gs` y publicá una nueva versión; en el repo subí `vistas.js`, `datos.js`, `optimista.js`, `core.js`, `epp.css`, `index.html` y `sw.js`.
- Puestos y sectores nuevos se agregan en la hoja *Puestos*: aparecen en la app al recargar.

## Versión 4: stock importado, depósitos y carga fluida

### Actualizar desde la v3
1. En Apps Script, reemplazá `Code.gs` y agregá un archivo nuevo **`Importacion.gs`** con el contenido de `apps-script/Importacion.gs`.
2. Ejecutá **`configurar()`**, que suma las categorías nuevas a *Config EPP* y la columna *Depósito* a *Stock EPP*. Después ejecutá **`importarStockInicial()`** una sola vez; si se repite, no hace nada.
3. *Gestionar implementaciones › Editar › Nueva versión*.
4. Subí todos los archivos del zip al repo; es nuevo `optimista.js`.

### Stock importado (planilla STOCK ROPA-EPP GRUPO MP 2026)
- 274 artículos en 3 depósitos (CMP 145, PC 82, Campo 47) y 1.459 unidades. Cada ingreso queda en *Movimientos Stock* con la cuenta usada en Observaciones.
- **EPP-CMP**: Stock actual (sept.) + recibido sept. − pedidos sept.–nov.
- **Ropa CMP**: bloque de stock + recibido junio − entregado junio. No incluye el bloque TDA. La fila del talle 56 de junio estaba corrida una columna y se tomó corregida.
- **Calzado, botas y lluvia CMP**: último «Stock actual» − pedidos posteriores.
- **PC**: último «Stock actual» de EPP y calzado, y bloque de ropa + recibido junio.
- **Campo**: «Stock actual» o ingreso − consumos, + ingreso de junio, y las botas con el ingreso del 09/06.
- **9 artículos con cálculo negativo** se cargaron en 0 y quedan marcados **Revisar**: gafas transparentes AP 101 (−33), protector burbuja (−2) y 7 talles de ropa CMP. Corregilos con *Ajuste* una vez contados.
- Categorías nuevas para stock y asignación, sin obligación por grupo: Faja lumbar, Trabajo en altura, Guantes de vaqueta, Guantes químicos, Protección química, Equipo de lluvia, Botas, Ropa térmica y Otros. Los delantales de soldador van como *Delantal de descarne*, los vidrios como *Máscara para soldar* y los filtros y N95 como *Protección resp*. Se agregan otras desde *Vida útil y talles › Nueva categoría*.

### Carga fluida
- Toda escritura (controles, entregas, artículos, ingresos, ajustes, configuración, correcciones) se ve **al instante** y se guarda **en segundo plano**, en lotes de hasta 20 en un solo pedido al servidor y con un único bloqueo de la planilla.
- Se puede seguir cargando mientras se guarda. El indicador muestra *Guardando*, *Pendientes* o *Al día*.
- **Modo «Al final (manual)»**: los registros se acumulan y se envían juntos con «Guardar todo». Se elige tocando el indicador.
- Sin conexión se acumulan y salen al volver la señal. Los reenvíos no duplican, porque cada registro lleva un ID único.
- Si el servidor rechaza un registro (por ejemplo, por stock insuficiente), queda marcado con el motivo para reintentarlo o descartarlo, y la pantalla vuelve al dato real.

## Versión 3: control aleatorio, stock y entregas

### Actualizar desde la v2
1. Reemplazá `Code.gs` en Apps Script y ejecutá **`configurar()`** de nuevo. No borra nada: crea las hojas **Stock EPP**, **Movimientos Stock**, **Entregas EPP** y **Config EPP** y agrega las columnas *Obligatorio*, *Asignado* y *Observación* al final de **Detalle EPP**.
2. *Gestionar implementaciones › Editar › Nueva versión* (la URL no cambia).
3. En el repo: subí todos los archivos del zip y **borrá `control.js`**, que reemplaza `inspeccion.js`.

### Turnos
T1 de 22:00 del día anterior a 06:00 · T2 de 06:00 a 14:00 · T3 de 14:00 a 22:00. Un control de T1 a las 23:00 queda en la fecha del día siguiente. Los turnos viejos se leen así: Mañana como T2, Tarde como T3 y Noche como T1.

### Control (botón «Iniciar control»)
- Toma el turno y la fecha actuales; se pueden cambiar para cargar algo atrasado (hasta 7 días, sin límite para supervisores).
- **Búsqueda rápida** por apellido, nombre, DNI o puesto: Enter abre el primero.
- **Sorteo** de 1 a 5 personas activas, con filtro de sector. Da más peso a quien hace más tiempo no se controla. «No está · otro» lo reemplaza por otra persona sorteada.
- La ficha muestra los EPP obligatorios del grupo, con la última entrega y su vencimiento. Cada uno se marca Usa / No usa / N/A («no aplica hoy»).
- **Agregar elemento**: suma un EPP fuera de su grupo. Si se marca «asignado por cubrir puesto» pasa a ser **obligatorio** en ese control y exige observación; si no, queda como control informativo.
- **Entregas** dentro del control: elemento, artículo de stock (descuenta), talle, cantidad, fecha, vida útil y motivo. Al marcar «No usa» aparece el botón «Entregar».

### KPI (por control)
- **Cumplimiento** = EPP obligatorios usados ÷ EPP obligatorios controlados. No cuentan «No aplica hoy» ni los no obligatorios.
- **Controles sin faltas**: % de controles con todos los obligatorios.
- **Inspecciones**: cantidad de combinaciones fecha + turno con controles y promedio por semana. La evolución se grafica **por inspección**, no por día.
- **Cobertura de plantilla**: % de activos controlados al menos una vez en el período.
- **EPP a reponer** (vencidos + pendientes) y **stock bajo mínimo**.
- En el histórico migrado, «obligatorio» se calcula con la matriz Grupos según el grupo registrado en cada control.

### Stock y entregas
- **Artículo** = EPP + marca + modelo + talle, con características, mínimo y observaciones. Al crearlo se eligen varios talles a la vez, con cantidad inicial opcional.
- **Ingreso**: cantidad por talle, proveedor, remito y observaciones. **Ajuste** con motivo obligatorio.
- El stock se calcula con los movimientos (ingresos − entregas ± ajustes) y se copia en la columna *Stock actual*. No se puede entregar más de lo que hay.
- **Vida útil y talles** por EPP (hoja Config EPP): la vida útil se propone en cada entrega y define el próximo recambio. Los valores iniciales son de referencia y conviene ajustarlos a criterio de HyS y del fabricante.
- **Reponer**: vencidos o por vencer (aviso 30 días antes) y pendientes de entrega, con botón «Entregar».

## Roles
| Permiso | Admin | Supervisor HyS | Controlador | Lector |
|---|:-:|:-:|:-:|:-:|
| Ver personas y registros | ✓ | ✓ | ✓ | ✓ |
| Cargar controles (hasta 7 días atrás, propios) | ✓ | ✓ | ✓ | |
| Editar o eliminar cualquier control | ✓ | ✓ | | |
| Registrar entregas de EPP | ✓ | ✓ | | |
| Gestionar stock (artículos, ingresos, ajustes, vida útil) | ✓ | ✓ | | |
| Corregir registros para revisar | ✓ | ✓ | | |
| Exportar | ✓ | ✓ | ✓ | |
| Informes PDF y correo | ✓ | opcional | | |
| Usuarios | ✓ | | | |

## Funciones
- **Control**: lista de personas activas por sector con el avance del turno. Cada ficha trae los EPP exigidos con Usa / No usa / N/C. Si no lo usa, se elige el motivo (No lo usa, Roto o dañado, Sin stock, No entregado, Talle inadecuado, Otro). Hay un botón «Todo OK» y «Guardar y siguiente». Funciona **sin conexión**: guarda en cola y envía al volver la señal, y el servidor descarta duplicados.
- **Resumen**: cumplimiento, personas con EPP completo, cobertura del control, incumplimientos, EPP a entregar y reincidentes. Gráficos por día o semana, por grupo, por EPP y por sector, motivos y la matriz grupo × EPP. Los filtros son grupo, período, sector, puesto, EPP, turno y controlador.
- **Reincidencias**: personas con faltas en al menos 3 de sus últimos 5 controles. Se ajusta en `config.js`.
- **Entregas**: lista de compra por EPP y pendientes por persona. Al registrar la entrega, el pendiente sale de la lista.
- **Exportar**: CSV para Excel en cinco formatos: detalle, controles, formato planilla, resumen por persona y pendientes de entrega.
- **Informe**: PDF (imprimir) o correo, solo a las direcciones de la propiedad `DESTINATARIOS`.

## Puesta en marcha
1. En **BD EPP**: *Extensiones › Apps Script*, archivo nuevo `Code.gs` con `apps-script/Code.gs`. Si ya existe una función `onEdit` en ese proyecto, uní ambas, porque no puede haber dos con el mismo nombre.
2. Confirmá la zona horaria `America/Argentina/Buenos_Aires` en *Configuración del proyecto*.
3. Ejecutá `configurar()`. En el registro de ejecución aparece el usuario `admin` con su **clave temporal**.
4. Ejecutá `migrarHistorico()` y revisá el resumen del registro.
5. *Implementar › Nueva implementación › Aplicación web*: *Ejecutar como: yo*, *Acceso: cualquier usuario*. Pegá la URL `/exec` en `config.js` (`API_URL`).
6. Subí la carpeta (sin `apps-script/` si no querés publicar el código del servidor) a un repo con GitHub Pages, por ejemplo `produccion-CMP/EPP-CMP`.
7. Ingresá como `admin`, cambiá la clave y creá los usuarios desde **Admin**.
8. Para el correo, cargá `DESTINATARIOS` en *Propiedades del script*, separados por coma.

Al actualizar el script, usá *Gestionar implementaciones › Editar › Nueva versión* para conservar la URL. `cerrarTodasLasSesiones()` invalida todas las sesiones abiertas.

## Seguridad
- Las claves se guardan con sal y HMAC-SHA256 iterado. La sesión es un token firmado de 12 h que se invalida al cambiar la clave, el rol o al desactivar al usuario. Hay bloqueo de 15 min tras 5 intentos fallidos.
- Todo se valida en el servidor: permisos, fechas, EPP, motivos y la persona en BD. Sin sesión, el servidor **no envía nombres ni DNI**.
- Los usuarios no necesitan acceso a la planilla, porque el script escribe con los permisos del dueño.
- En el CSV se neutralizan las celdas que empiezan con `= + - @`, para evitar inyección de fórmulas en Excel.
