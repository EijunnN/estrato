# Estrato · Model Studio

Ejecuta `bun run studio` y abre [el estudio local](http://127.0.0.1:3014/studio). El servidor independiente solo escucha en la interfaz local. Puedes cambiar el puerto con `STUDIO_PORT`. También se incluye `/studio` al arrancar con `bun run dev`. Usa siempre el mismo navegador, dirección y puerto para recuperar las notas e imágenes.

![Visor de la estación de bombeo Mk.3](model-studio.webp)

## Revisar un modelo

1. Busca por nombre o identificador. Los objetos de inventario se muestran por separado de sus versiones a escala real.
2. Arrastra para girar, usa la rueda para acercarte y el botón derecho para desplazar. Activa el operador como escala. Fija hasta tres modelos y selecciona otro para compararlos.
3. Pulsa **Fijar antes**. Guarda una captura con sus ajustes de cámara, modelos, iluminación y opciones. Hay una captura anterior por entrada.
4. Suelta o pega una imagen de referencia. Puedes superponerla y mover el divisor. Escribe qué debería cambiar y elige el estado de revisión.
5. Usa **Copiar solicitud de remodelación** para enviar el texto y la vista. **Exportar revisión con imágenes** descarga un JSON que incluye las notas, la referencia, la captura actual y la anterior si existe. El enlace solo contiene los ajustes de visualización.
6. Tras regenerar el GLB, pulsa **Recargar modelos** y luego **Ver A/B**. El lado izquierdo muestra el antes guardado y el derecho el modelo actual. Para comparar bien las piezas móviles, utiliza la vista apagada. Repite el ciclo o marca el modelo como aprobado.

## Interpretar los datos

Las pantallas de máquinas simulan estados de inspección. Los ambientes son configuraciones de luz y fondo. El modo de instancias mide el renderizado estático y no incluye la simulación de la colonia. El peso en MiB corresponde al archivo completo. Los KiB de geometría son una estimación de los atributos e índices del modelo. Los FPS y las llamadas de dibujo corresponden a la escena visible.

El estudio no modifica las fuentes de Blender ni sustituye los archivos del juego. Las imágenes se guardan en IndexedDB y las notas en el almacenamiento local. Exporta la revisión antes de borrar los datos del navegador.
