# Intermediario del historial de BSC (Cloudflare Worker)

La app no puede consultar el historial de BNB Chain sin una clave. Este Worker guarda la clave
de NodeReal (MegaNode, plan gratuito) como secreto `NODEREAL_KEY` en Cloudflare y solo reenvía
consultas de transferencias de una dirección desde la web de la app.

Instalación (una vez, desde el panel de Cloudflare):
1. Workers y Pages → Crear → Crear Worker → nombre `rtw-bsc` → Implementar.
2. Editar código → borrar todo → pegar `worker.js` → Implementar.
3. Configuración → Variables y secretos → Añadir → Secreto → `NODEREAL_KEY` = clave de NodeReal → Implementar.
4. Abrir `https://rtw-bsc.<tu-subdominio>.workers.dev`: debe decir `"key":"configurada"`.
