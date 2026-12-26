# Conecta con Energía · Registro de Clases

Aplicativo web para registrar clases particulares por alumno, calcular el cobro
y generar un reporte en imagen listo para enviar.

## Estructura

```
index.html        estructura de la app (llama a style.css y app.js)
style.css         todos los estilos
app.js            toda la lógica
manifest.json     para instalarla como app en el celular
img/iso.png       isotipo (logo del encabezado y del reporte)
img/logo.png      logo completo (pantalla de Ajustes)
img/icon-192.png  icono de la app
img/icon-512.png  icono de la app
```

## Probar en VS Code

Instala la extensión **Live Server** y dale clic derecho sobre `index.html` →
*Open with Live Server*. Abrirlo con doble clic (`file://`) también funciona,
pero algunos navegadores no guardan bien los datos en ese modo.

## Publicar en GitHub Pages

1. Crea un repositorio y sube todos estos archivos a la raíz, respetando la
   carpeta `img/`.
2. En el repositorio: **Settings → Pages**.
3. En *Source* elige **Deploy from a branch**, rama `main`, carpeta `/ (root)`.
4. En uno o dos minutos queda en `https://TUUSUARIO.github.io/TUREPO/`.
5. Abre esa dirección en el celular y usa *Agregar a pantalla de inicio*.

## Dónde se guardan los datos

En el navegador del propio dispositivo (localStorage). No se suben a GitHub ni
a ningún servidor. En **Ajustes** hay *Descargar respaldo (.json)* y
*Restaurar respaldo* para hacer copia o pasar los datos a otro equipo.

## Tarifas

Se configuran en **Ajustes**. Por defecto: hora virtual S/ 15, hora presencial
S/ 17.50 y S/ 5 de pasajes por clase presencial. Las fracciones de hora se
calculan proporcionalmente.
