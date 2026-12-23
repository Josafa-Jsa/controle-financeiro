import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import http from "http";
import https from "https";
import net from "net";
import fs from "fs";

/**
 * Plugin de Ponte de Rede JSA (Dual HTTP & HTTPS):
 * Permite que o frontend e as rotas /api fiquem disponíveis simultaneamente em:
 * - Porta 5173 (Desktop / Vite padrão)
 * - Porta 2515 (Mobile LAN / 192.168.40.67)
 * - Porta 3000 (Acesso Externo WAN / 179.125.40.202) com suporte simultâneo a HTTP e HTTPS!
 */
function jsaNetworkBridgePlugin() {
  return {
    name: "jsa-network-bridge",
    configureServer(server) {
      // Middleware direto para download dos APKs mais atuais (BIG-PREVENÇÃO e JSA-STD)
      server.middlewares.use((req, res, next) => {
        try {
          const urlPath = decodeURIComponent((req.url || "").split("?")[0]).replace(/\\/g, "/");
          const isStdReq = /^\/(apk-std|instalar-apk-std)$/i.test(urlPath) || /\/jsa-std\.apk$/i.test(urlPath);
          const isBigReq = /^\/(apk|instalar-apk)$/i.test(urlPath) || /\/(big|bgi)-prevencao\.apk$/i.test(urlPath);
          if (isStdReq || isBigReq) {
            const apkPath = path.resolve(__dirname, isStdReq ? "./dist_apk/JSA-STD.apk" : "./dist_apk/BIG-PREVENCAO.apk");
            const prefix = isStdReq ? "JSA-STD" : "BIG-PREVENCAO";
            if (!fs.existsSync(apkPath)) {
              res.statusCode = 404;
              res.end(`Instalador ${prefix}.apk não encontrado.`);
              return;
            }
            let versao = "atual";
            try {
              const vJson = path.resolve(__dirname, isStdReq ? "./src/config/apkVersionStd.json" : "./src/config/apkVersion.json");
              if (fs.existsSync(vJson)) {
                versao = JSON.parse(fs.readFileSync(vJson, "utf8"))?.version || versao;
              }
            } catch {}
            const stat = fs.statSync(apkPath);
            res.setHeader("Content-Type", "application/vnd.android.package-archive");
            res.setHeader("Content-Disposition", `attachment; filename="${prefix}-${versao}.apk"`);
            res.setHeader("Content-Length", String(stat.size));
            res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
            fs.createReadStream(apkPath).pipe(res);
            return;
          }
        } catch {}
        next();
      });

      const sslDir = path.resolve(__dirname, "./server/ssl");
      const keyPath = path.join(sslDir, "key.pem");
      const certPath = path.join(sslDir, "cert.pem");

      let sslOptions = null;
      if (fs.existsSync(keyPath) && fs.existsSync(certPath)) {
        try {
          sslOptions = {
            key: fs.readFileSync(keyPath),
            cert: fs.readFileSync(certPath),
          };
        } catch (e) {
          console.warn("⚠️ [JSA Bridge] Não foi possível carregar os certificados SSL:", e.message);
        }
      }

      const createProxyHandler = (portLabel, proto = "http") => (req, res) => {
        const targetPort = server.httpServer?.address()?.port || 5173;

        req.on("error", () => {
          try { req.destroy(); } catch {}
        });
        res.on("error", () => {
          try { res.destroy(); } catch {}
        });

        const options = {
          hostname: "127.0.0.1",
          port: targetPort,
          path: req.url,
          method: req.method,
          headers: {
            ...req.headers,
            host: `127.0.0.1:${targetPort}`,
            "x-forwarded-for": req.socket?.remoteAddress,
            "x-forwarded-port": String(portLabel),
            "x-forwarded-proto": proto,
          },
        };

        const proxyReq = http.request(options, (proxyRes) => {
          proxyRes.on("error", () => {
            try { if (!res.destroyed) res.destroy(); } catch {}
          });
          if (!res.headersSent) {
            res.writeHead(proxyRes.statusCode || 200, proxyRes.headers);
          }
          proxyRes.pipe(res, { end: true });
        });

        proxyReq.on("error", (err) => {
          try {
            if (!res.headersSent && !res.destroyed) {
              server.middlewares(req, res);
            } else if (!res.destroyed) {
              res.end();
            }
          } catch (e) {
            try {
              if (!res.headersSent) {
                res.writeHead(502, { "Content-Type": "text/plain; charset=utf-8" });
              }
              res.end(`[JSA Bridge ${portLabel}] Aguardando servidor Vite: ${err.message}`);
            } catch {}
          }
        });

        req.on("aborted", () => {
          try { proxyReq.destroy(); } catch {}
        });

        req.pipe(proxyReq, { end: true });
      };

      const handleUpgrade = (req, socket, head) => {
        const targetPort = server.httpServer?.address()?.port || 5173;

        socket.on("error", () => {
          try { socket.destroy(); } catch {}
        });

        const proxySocketReq = http.request({
          hostname: "127.0.0.1",
          port: targetPort,
          path: req.url,
          method: req.method,
          headers: {
            ...req.headers,
            host: `127.0.0.1:${targetPort}`,
          },
        });

        proxySocketReq.on("upgrade", (proxyRes, proxySocket, proxyHead) => {
          proxySocket.on("error", () => {
            try { proxySocket.destroy(); } catch {}
            try { if (!socket.destroyed) socket.destroy(); } catch {}
          });
          socket.on("error", () => {
            try { if (!proxySocket.destroyed) proxySocket.destroy(); } catch {}
            try { socket.destroy(); } catch {}
          });
          socket.on("close", () => {
            try { if (!proxySocket.destroyed) proxySocket.destroy(); } catch {}
          });
          proxySocket.on("close", () => {
            try { if (!socket.destroyed) socket.destroy(); } catch {}
          });

          try {
            if (socket.destroyed) {
              proxySocket.destroy();
              return;
            }
            socket.write(
              `HTTP/1.1 101 Switching Protocols\r\n` +
              Object.entries(proxyRes.headers)
                .map(([k, v]) => `${k}: ${v}`)
                .join("\r\n") +
              `\r\n\r\n`
            );
            if (proxyHead && proxyHead.length) {
              socket.write(proxyHead);
            }
            proxySocket.pipe(socket);
            socket.pipe(proxySocket);
          } catch {
            try { socket.destroy(); } catch {}
            try { proxySocket.destroy(); } catch {}
          }
        });

        proxySocketReq.on("error", () => {
          try { if (!socket.destroyed) socket.destroy(); } catch {}
        });

        proxySocketReq.end();
      };

      // 1. Bridge Porta 2515 (Mobile HTTP)
      try {
        const bridge2515 = http.createServer(createProxyHandler(2515, "http"));
        bridge2515.on("upgrade", handleUpgrade);
        bridge2515.on("clientError", (err, socket) => {
          try { if (!socket.destroyed) socket.destroy(); } catch {}
        });
        bridge2515.on("error", (err) => {
          if (err.code !== "EADDRINUSE") {
            console.warn(`⚠️ [JSA Bridge 2515] Aviso na porta 2515:`, err.message);
          }
        });

        bridge2515.listen(2515, "0.0.0.0", () => {
          console.log(`  📱 [JSA Mobile] Porta 2515 ativa em: http://192.168.40.67:2515/`);
        });

        server.httpServer?.on("close", () => {
          try { bridge2515.close(); } catch (e) {}
        });
      } catch (e) {}

      // 2. Bridge Porta 3000 (Acesso Externo / 179.125.40.202 com Dual HTTP & HTTPS) - PAUSADO
      const HABILITAR_ACESSO_EXTERNO_3000 = false;

      if (HABILITAR_ACESSO_EXTERNO_3000) {
        try {
          const http3000 = http.createServer(createProxyHandler(3000, "http"));
          http3000.on("upgrade", handleUpgrade);

          let https3000 = null;
          if (sslOptions) {
            https3000 = https.createServer(sslOptions, createProxyHandler(3000, "https"));
            https3000.on("upgrade", handleUpgrade);
          }

          // Dispatcher TCP que identifica handshake TLS (HTTPS) ou texto plano (HTTP)
          const tcp3000 = net.createServer((socket) => {
            socket.once("data", (buffer) => {
              // Se primeiro byte for 0x16 (22), é um ClientHello TLS (HTTPS)
              if (buffer[0] === 22 && https3000) {
                socket.unshift(buffer);
                https3000.emit("connection", socket);
              } else {
                socket.unshift(buffer);
                http3000.emit("connection", socket);
              }
            });

            socket.on("error", () => {
              socket.destroy();
            });
          });

          tcp3000.on("error", (err) => {
            if (err.code === "EADDRINUSE") {
              console.warn(`⚠️ [JSA Bridge 3000] Porta 3000 já está em uso.`);
            } else {
              console.warn(`⚠️ [JSA Bridge 3000] Erro:`, err.message);
            }
          });

          tcp3000.listen(3000, "0.0.0.0", () => {
            console.log(`\n  🌐 [JSA Acesso Externo] Porta 3000 ativa (Dual HTTP & HTTPS):`);
            console.log(`     - HTTPS Oficial: https://179.125.40.202:3000/`);
            console.log(`     - HTTP Fallback: http://179.125.40.202:3000/`);
            console.log(`     - LAN:           http://192.168.40.67:3000/ e https://192.168.40.67:3000/`);
            console.log(`     - Local:         http://localhost:3000/ e https://localhost:3000/\n`);
          });

          server.httpServer?.on("close", () => {
            try { tcp3000.close(); } catch (e) {}
            try { http3000.close(); } catch (e) {}
            try { https3000?.close(); } catch (e) {}
          });
        } catch (e) {
          console.warn("⚠️ [JSA Bridge 3000] Falha ao iniciar:", e.message);
        }
      } else {
        console.log(`\n  ⏸️ [JSA Acesso Externo] Acesso externo na porta 3000 (179.125.40.202) está PAUSADO.\n`);
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), jsaNetworkBridgePlugin()],
  build: {
    emptyOutDir: true,
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    host: "0.0.0.0", // acessível via LAN (192.168.40.67), VPN (26.118.72.235) e localhost
    port: 5173,
    cors: true,
    allowedHosts: true, // Permite qualquer host/IP de VPN como 26.118.72.235
    watch: {
      usePolling: true,
      interval: 1000,
      ignored: [
        "**/node_modules/**",
        "**/dist/**",
        "**/.git/**",
        "**/server/data/**",
        "**/data/**",
      ],
    },
    proxy: {
      "/api": {
        target: "http://127.0.0.1:4000",
        changeOrigin: true,
        secure: false,
      },
    },
  },
});