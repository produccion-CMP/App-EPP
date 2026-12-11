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

## Roles
| Permiso | Admin | Supervisor HyS | Controlador | Lector |
|---|:-:|:-:|:-:|:-:|
| Ver personas y registros | ✓ | ✓ | ✓ | ✓ |
| Cargar controles (hasta 7 días atrás, propios) | ✓ | ✓ | ✓ | |
| Editar o eliminar cualquier control | ✓ | ✓ | | |
| Registrar entregas de EPP | ✓ | ✓ | | |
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
