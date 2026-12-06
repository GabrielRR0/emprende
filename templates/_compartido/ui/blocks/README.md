# _compartido/ui/blocks

Bloques de sección con props simples (textos ya traducidos, enlaces ya validados). Cada sección de una plantilla traduce
su contenido a las props de un bloque y elige variante y tono; el aspecto final lo dan las variables `--tpl-*` del
`theme.css` de la plantilla. Una plantilla puede también escribir su propia sección con las primitivas de `_compartido/ui`.
Un bloque sin contenido no se pinta (una sección sin guardar no rompe la página).
